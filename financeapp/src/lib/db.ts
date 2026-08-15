import Database from "@tauri-apps/plugin-sql";
import { NovaTransacao, Transacao, FormaPagamento, Bandeira } from "@/types/transacao";

let dbInstance: Database | null = null;

export async function getDb() {
  if (!dbInstance) {
    dbInstance = await Database.load("sqlite:financeiro.db");
  }
  return dbInstance;
}

function grupoBandeira(bandeira?: Bandeira): string {
  if (!bandeira) return "geral";
  return bandeira === "elo" || bandeira === "amex" || bandeira === "outra" ? "elo_amex" : "visa_master";
}

export async function buscarTaxaPercentual(
  formaPagamento: FormaPagamento,
  parcelas: number = 1,
  bandeira?: Bandeira
): Promise<number> {
  const db = await getDb();
  const grupo = grupoBandeira(bandeira);
  const resultado = await db.select<{ taxa_percentual: number }[]>(
    "SELECT taxa_percentual FROM taxas_pagamento WHERE forma_pagamento = ? AND parcelas = ? AND grupo_bandeira = ?",
    [formaPagamento, parcelas, grupo]
  );
  if (resultado.length === 0) {
    throw new Error(`Taxa não configurada para ${formaPagamento} ${parcelas}x (${grupo})`);
  }
  return resultado[0].taxa_percentual;
}

function parcelasEfetivas(t: NovaTransacao): number {
  return t.forma_pagamento === "credito" ? (t.parcelas || 1) : 1;
}

export async function criarTransacao(t: NovaTransacao) {
  const db = await getDb();
  const parcelas = parcelasEfetivas(t);
  const taxaPercentual = await buscarTaxaPercentual(t.forma_pagamento, parcelas, t.bandeira);
  const valorFinal = t.valor_transferido - (t.valor_transferido * taxaPercentual) / 100;

  await db.execute(
    `INSERT INTO transacoes
      (operador, categoria, descricao, valor_transferido, forma_pagamento, bandeira, parcelas, taxa_percentual, valor_final, data)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [t.operador, t.categoria, t.descricao?.trim() || null, t.valor_transferido, t.forma_pagamento,
     t.bandeira || null, t.forma_pagamento === "credito" ? parcelas : null,
     taxaPercentual, Math.round(valorFinal * 100) / 100, t.data]
  );
}

export async function atualizarTransacao(id: number, t: NovaTransacao) {
  const db = await getDb();
  const parcelas = parcelasEfetivas(t);
  const taxaPercentual = await buscarTaxaPercentual(t.forma_pagamento, parcelas, t.bandeira);
  const valorFinal = t.valor_transferido - (t.valor_transferido * taxaPercentual) / 100;

  await db.execute(
    `UPDATE transacoes SET operador = ?, categoria = ?, descricao = ?, valor_transferido = ?,
      forma_pagamento = ?, bandeira = ?, parcelas = ?, taxa_percentual = ?, valor_final = ?, data = ? WHERE id = ?`,
    [t.operador, t.categoria, t.descricao?.trim() || null, t.valor_transferido, t.forma_pagamento,
     t.bandeira || null, t.forma_pagamento === "credito" ? parcelas : null,
     taxaPercentual, Math.round(valorFinal * 100) / 100, t.data, id]
  );
}

export async function excluirTransacao(id: number) {
  const db = await getDb();
  await db.execute("DELETE FROM transacoes WHERE id = ?", [id]);
}

export async function listarTransacoes(): Promise<Transacao[]> {
  const db = await getDb();
  return db.select<Transacao[]>("SELECT * FROM transacoes ORDER BY data DESC, id DESC");
}