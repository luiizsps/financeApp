import Database from "@tauri-apps/plugin-sql";
import { NovaTransacao, Transacao, FormaPagamento, Bandeira, Maquina } from "@/types/transacao";
import { notificarMudanca } from "@/lib/consulta";

let conexao: Promise<Database> | null = null;

/** Guarda a promessa, e não o resultado, para que consultas simultâneas não abram o banco duas vezes. */
export function getDb(): Promise<Database> {
  conexao ??= Database.load("sqlite:financeiro.db").catch((e) => {
    conexao = null;
    throw e;
  });
  return conexao;
}

function grupoBandeira(bandeira?: Bandeira): string {
  if (!bandeira) return "geral";
  return bandeira === "elo" || bandeira === "amex" || bandeira === "outra" ? "elo_amex" : "visa_master";
}

/** Saídas no cartão não passam pelas nossas máquinas. */
export function usaMaquina(formaPagamento: string, categoria: string): boolean {
  return (formaPagamento === "credito" || formaPagamento === "debito") && categoria !== "saida";
}

export async function buscarTaxaPercentual(
  formaPagamento: FormaPagamento,
  parcelas: number = 1,
  bandeira?: Bandeira,
  maquina?: Maquina
): Promise<number> {
  const db = await getDb();
  const grupo = grupoBandeira(bandeira);
  const resultado = await db.select<{ taxa_percentual: number }[]>(
    "SELECT taxa_percentual FROM taxas_pagamento WHERE forma_pagamento = ? AND parcelas = ? AND grupo_bandeira = ? AND maquina = ?",
    [formaPagamento, parcelas, grupo, maquina ?? "nenhuma"]
  );
  if (resultado.length === 0) {
    throw new Error(`Taxa não configurada para ${formaPagamento} ${parcelas}x (${grupo}, máquina: ${maquina ?? "nenhuma"})`);
  }
  return resultado[0].taxa_percentual;
}

const AGORA = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";

function maquinaUsada(t: NovaTransacao): Maquina | null {
  return usaMaquina(t.forma_pagamento, t.categoria) ? t.maquina ?? null : null;
}

function destino(t: NovaTransacao) {
  return t.categoria === "transferencia" ? t.operador_destino ?? null : null;
}

function parcelasEfetivas(t: NovaTransacao): number {
  return t.forma_pagamento === "credito" ? (t.parcelas || 1) : 1;
}

/** A taxa da maquininha só é descontada do que recebemos; uma saída vale o total pago. */
async function calcularValores(t: NovaTransacao, parcelas: number) {
  const taxaPercentual = t.categoria === "saida" ? 0 : await buscarTaxaPercentual(t.forma_pagamento, parcelas, t.bandeira, t.maquina);
  const valorFinal = t.valor_transferido - (t.valor_transferido * taxaPercentual) / 100;
  return { taxaPercentual, valorFinal: Math.round(valorFinal * 100) / 100 };
}

export async function criarTransacao(t: NovaTransacao) {
  const db = await getDb();
  const parcelas = parcelasEfetivas(t);
  const { taxaPercentual, valorFinal } = await calcularValores(t, parcelas);

  await db.execute(
    `INSERT INTO transacoes
      (operador, categoria, descricao, valor_transferido, forma_pagamento, bandeira, parcelas, taxa_percentual, valor_final, data, maquina, operador_destino, uuid, atualizado_em)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, lower(hex(randomblob(16))), ${AGORA})`,
    [t.operador, t.categoria, t.descricao?.trim() || null, t.valor_transferido, t.forma_pagamento,
     t.bandeira || null, t.forma_pagamento === "credito" ? parcelas : null,
     taxaPercentual, valorFinal, t.data, maquinaUsada(t), destino(t)]
  );
  notificarMudanca();
}

export async function atualizarTransacao(id: number, t: NovaTransacao) {
  const db = await getDb();
  const parcelas = parcelasEfetivas(t);
  const { taxaPercentual, valorFinal } = await calcularValores(t, parcelas);

  // O max() garante que a edição vença a versão anterior mesmo com o relógio atrasado.
  await db.execute(
    `UPDATE transacoes SET operador = ?, categoria = ?, descricao = ?, valor_transferido = ?,
      forma_pagamento = ?, bandeira = ?, parcelas = ?, taxa_percentual = ?, valor_final = ?, data = ?, maquina = ?, operador_destino = ?,
      atualizado_em = max(${AGORA}, strftime('%Y-%m-%dT%H:%M:%fZ', atualizado_em, '+0.002 seconds')) WHERE id = ?`,
    [t.operador, t.categoria, t.descricao?.trim() || null, t.valor_transferido, t.forma_pagamento,
     t.bandeira || null, t.forma_pagamento === "credito" ? parcelas : null,
     taxaPercentual, valorFinal, t.data, maquinaUsada(t), destino(t), id]
  );
  notificarMudanca();
}

export async function excluirTransacao(id: number) {
  const db = await getDb();
  await db.execute("DELETE FROM transacoes WHERE id = ?", [id]);
  notificarMudanca();
}

export async function listarTransacoes(): Promise<Transacao[]> {
  const db = await getDb();
  return db.select<Transacao[]>("SELECT * FROM transacoes ORDER BY data DESC, id DESC");
}