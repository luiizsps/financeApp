import { invoke } from "@tauri-apps/api/core";
import { getDb, usaMaquina } from "@/lib/db";
import { notificarMudanca } from "@/lib/consulta";
import { diasNoPeriodo, hoje, mesAtual, Periodo, somarMeses } from "@/lib/datas";
import { LABEL_BANDEIRA, LABEL_CATEGORIA, LABEL_MAQUINA, LABEL_OPERADOR, LABEL_PAGAMENTO } from "@/lib/rotulos";
import { Transacao } from "@/types/transacao";

/** Dois meses cheios consecutivos têm no máximo 62 dias (jul + ago). */
export const MAX_DIAS_EXPORTACAO = 62;

const FORMATO = "financeapp";
/**
 * 2: inclui a máquina de cartão. 3: inclui retiradas da poupança. 4: inclui transferências.
 * Versões antigas do app recusam arquivos mais novos em vez de perder dados.
 */
const VERSAO = 4;

type TransacaoExportada = Omit<Transacao, "id">;

interface Exclusao {
  uuid: string;
  excluido_em: string;
}

interface ArquivoExportado {
  formato: typeof FORMATO;
  versao: number;
  periodo: Periodo;
  transacoes: TransacaoExportada[];
  excluidas: Exclusao[];
}

const COLUNAS = [
  "uuid", "operador", "operador_destino", "categoria", "descricao", "valor_transferido", "forma_pagamento", "maquina", "bandeira",
  "parcelas", "taxa_percentual", "valor_final", "data", "criado_em", "atualizado_em",
] as const satisfies readonly (keyof TransacaoExportada)[];

export function erroDoPeriodo(periodo: Periodo): string | null {
  const dias = diasNoPeriodo(periodo);
  if (dias < 1) return "A data final deve ser igual ou posterior à inicial.";
  if (dias > MAX_DIAS_EXPORTACAO) return `O período pode ter no máximo ${MAX_DIAS_EXPORTACAO} dias (selecionados: ${dias}).`;
  return null;
}

export async function contarTransacoes({ inicio, fim }: Periodo): Promise<number> {
  const db = await getDb();
  const [linha] = await db.select<{ total: number }[]>(
    "SELECT COUNT(*) as total FROM transacoes WHERE data BETWEEN ? AND ?",
    [inicio, fim]
  );
  return linha.total;
}

/** Retorna o caminho do arquivo salvo, ou `null` se o usuário cancelar. */
export async function exportarPeriodo(periodo: Periodo): Promise<string | null> {
  const erro = erroDoPeriodo(periodo);
  if (erro) throw new Error(erro);

  const db = await getDb();
  const transacoes = await db.select<TransacaoExportada[]>(
    `SELECT ${COLUNAS.join(", ")} FROM transacoes WHERE data BETWEEN ? AND ? ORDER BY data, id`,
    [periodo.inicio, periodo.fim]
  );
  // As exclusões vão todas: são minúsculas, e a data que a transação tinha no outro dispositivo é desconhecida.
  const excluidas = await db.select<Exclusao[]>("SELECT uuid, excluido_em FROM transacoes_excluidas");

  const arquivo: ArquivoExportado = { formato: FORMATO, versao: VERSAO, periodo, transacoes, excluidas };
  return invoke<string | null>("exportar_arquivo", {
    nomeSugerido: `financeapp_${periodo.inicio}_a_${periodo.fim}.json`,
    conteudo: JSON.stringify(arquivo),
  });
}

const ehTexto = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const ehNumero = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const ehInstante = (v: unknown) => ehTexto(v) && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v);
const ehChave = (v: unknown, rotulos: object) => ehTexto(v) && Object.keys(rotulos).includes(v);

function transacaoValida(t: Partial<Record<keyof TransacaoExportada, unknown>> | null): boolean {
  return (
    !!t &&
    ehTexto(t.uuid) &&
    ehChave(t.operador, LABEL_OPERADOR) &&
    ehChave(t.categoria, LABEL_CATEGORIA) &&
    (t.categoria === "transferencia"
      ? ehChave(t.operador_destino, LABEL_OPERADOR) && t.operador_destino !== t.operador
      : t.operador_destino == null) &&
    ehChave(t.forma_pagamento, LABEL_PAGAMENTO) &&
    (usaMaquina(t.forma_pagamento as string, t.categoria as string) ? ehChave(t.maquina, LABEL_MAQUINA) : t.maquina == null) &&
    (t.bandeira == null || ehChave(t.bandeira, LABEL_BANDEIRA)) &&
    (t.parcelas == null || (Number.isInteger(t.parcelas) && (t.parcelas as number) >= 1 && (t.parcelas as number) <= 21)) &&
    (t.descricao == null || typeof t.descricao === "string") &&
    ehNumero(t.valor_transferido) && t.valor_transferido > 0 &&
    ehNumero(t.taxa_percentual) && t.taxa_percentual >= 0 &&
    ehNumero(t.valor_final) && t.valor_final > 0 &&
    ehTexto(t.data) && /^\d{4}-\d{2}-\d{2}$/.test(t.data) &&
    ehTexto(t.criado_em) &&
    ehInstante(t.atualizado_em)
  );
}

export function lerArquivo(conteudo: string): ArquivoExportado {
  let arquivo: Partial<ArquivoExportado> | null;
  try {
    arquivo = JSON.parse(conteudo);
  } catch {
    throw new Error("O arquivo está corrompido ou não é uma exportação do FinanceApp.");
  }
  if (arquivo?.formato !== FORMATO || !Array.isArray(arquivo.transacoes) || !Array.isArray(arquivo.excluidas)) {
    throw new Error("Este arquivo não é uma exportação do FinanceApp.");
  }
  if (!Number.isInteger(arquivo.versao) || arquivo.versao! < 1 || arquivo.versao! > VERSAO) {
    throw new Error("O arquivo foi gerado por outra versão do FinanceApp. Atualize o aplicativo nos dois dispositivos.");
  }
  const transacoes = arquivo.versao === 1 ? arquivo.transacoes.map(atualizarFormato) : arquivo.transacoes;
  if (!transacoes.every(transacaoValida) || !arquivo.excluidas.every((e) => e && ehTexto(e.uuid) && ehInstante(e.excluido_em))) {
    throw new Error("O arquivo contém dados inválidos. Nada foi importado.");
  }
  return { ...(arquivo as ArquivoExportado), transacoes };
}

/** Arquivos da versão 1 são de quando só existia a Ton e podem trazer saídas com a taxa descontada. */
function atualizarFormato(t: TransacaoExportada): TransacaoExportada {
  if (t?.categoria === "saida") return { ...t, taxa_percentual: 0, valor_final: t.valor_transferido };
  return t && usaMaquina(t.forma_pagamento, t.categoria) ? { ...t, maquina: "tom" } : t;
}

export interface ResultadoImportacao {
  novas: number;
  atualizadas: number;
  excluidas: number;
}

/**
 * Mescla o arquivo com o banco local: para cada transação vence a alteração mais recente.
 *
 * O plugin SQL usa um pool de conexões, então não há transação entre chamadas. Cada passo é um
 * único comando atômico e repetir a importação é seguro, mesmo após uma falha no meio do caminho.
 */
export async function mesclar({ transacoes, excluidas }: ArquivoExportado): Promise<ResultadoImportacao> {
  const db = await getDb();
  const contar = async () =>
    (await db.select<{ total: number }[]>("SELECT COUNT(*) as total FROM transacoes"))[0].total;

  try {
    const antes = await contar();
    const gravadas = await db.execute(
      `INSERT INTO transacoes (${COLUNAS.join(", ")})
       SELECT ${COLUNAS.map((c) => `json_extract(j.value, '$.${c}')`).join(", ")}
       FROM json_each(?) j
       WHERE NOT EXISTS (
         SELECT 1 FROM transacoes_excluidas e
         WHERE e.uuid = json_extract(j.value, '$.uuid')
           AND e.excluido_em >= json_extract(j.value, '$.atualizado_em')
       )
       ON CONFLICT(uuid) DO UPDATE SET
         ${COLUNAS.filter((c) => c !== "uuid").map((c) => `${c} = excluded.${c}`).join(", ")}
       WHERE excluded.atualizado_em > transacoes.atualizado_em`,
      [JSON.stringify(transacoes)]
    );
    const novas = (await contar()) - antes;

    await db.execute(
      `INSERT INTO transacoes_excluidas (uuid, excluido_em)
       SELECT json_extract(j.value, '$.uuid'), json_extract(j.value, '$.excluido_em')
       FROM json_each(?) j
       WHERE true
       ON CONFLICT(uuid) DO UPDATE SET excluido_em = max(excluido_em, excluded.excluido_em)`,
      [JSON.stringify(excluidas)]
    );
    const removidas = await db.execute(
      `DELETE FROM transacoes WHERE EXISTS (
         SELECT 1 FROM transacoes_excluidas e
         WHERE e.uuid = transacoes.uuid AND e.excluido_em >= transacoes.atualizado_em
       )`
    );
    // O que sobrou foi editado depois de excluído: a exclusão perdeu.
    await db.execute("DELETE FROM transacoes_excluidas WHERE uuid IN (SELECT uuid FROM transacoes)");

    return { novas, atualizadas: gravadas.rowsAffected - novas, excluidas: removidas.rowsAffected };
  } finally {
    notificarMudanca();
  }
}

/** Retorna `null` se o usuário cancelar a seleção do arquivo. */
export async function importarArquivo(): Promise<ResultadoImportacao | null> {
  const conteudo = await invoke<string | null>("importar_arquivo");
  return conteudo === null ? null : mesclar(lerArquivo(conteudo));
}

/** Sugestão inicial da janela: mês passado até hoje. */
export function periodoPadrao(): Periodo {
  return { inicio: `${somarMeses(mesAtual(), -1)}-01`, fim: hoje() };
}
