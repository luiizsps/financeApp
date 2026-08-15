import { getDb } from "./db";
import { FormaPagamento, Categoria } from "@/types/transacao";

export function mesAtual(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function primeiroDiaDoMes(mesAno: string, offsetMeses: number = 0): string {
  const [ano, mes] = mesAno.split("-").map(Number);
  const d = new Date(ano, mes - 1 + offsetMeses, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

export interface TotalPorFormaPagamento {
  forma_pagamento: FormaPagamento;
  total: number;
}

export async function buscarTotalPorFormaPagamento(categoria: Categoria, mes: string): Promise<TotalPorFormaPagamento[]> {
  const db = await getDb();
  return db.select<TotalPorFormaPagamento[]>(
    `SELECT forma_pagamento, SUM(valor_final) as total
     FROM transacoes
     WHERE categoria = ? AND strftime('%Y-%m', data) = ?
     GROUP BY forma_pagamento`,
    [categoria, mes]
  );
}

export interface SaldoPorOperador {
  operador: string;
  entradas: number;
  saidas: number;
  saldo: number;
}

export async function buscarSaldoPorOperador(mes: string): Promise<SaldoPorOperador[]> {
  const db = await getDb();
  const linhas = await db.select<{ operador: string; entradas: number; saidas: number }[]>(
    `SELECT operador,
       SUM(CASE WHEN categoria = 'entrada' THEN valor_final ELSE 0 END) as entradas,
       SUM(CASE WHEN categoria = 'saida' THEN valor_final ELSE 0 END) as saidas
     FROM transacoes
     WHERE strftime('%Y-%m', data) = ?
     GROUP BY operador`,
    [mes]
  );
  const OPERADORES = ["NEI", "ZE"];
  return OPERADORES.map((op) => {
    const encontrado = linhas.find((l) => l.operador === op);
    const entradas = encontrado?.entradas || 0;
    const saidas = encontrado?.saidas || 0;
    return { operador: op, entradas, saidas, saldo: entradas - saidas };
  });
}

export interface EvolucaoMensal {
  mes: string;
  vendas: number;
  despesas: number;
  lucro: number;
}

export async function buscarEvolucaoMensal(mesReferencia: string, meses: number = 6): Promise<EvolucaoMensal[]> {
  const db = await getDb();
  const desde = primeiroDiaDoMes(mesReferencia, -(meses - 1));
  const ate = primeiroDiaDoMes(mesReferencia, 1);
  const linhas = await db.select<{ mes: string; vendas: number; despesas: number }[]>(
    `SELECT strftime('%Y-%m', data) as mes,
       SUM(CASE WHEN categoria = 'entrada' THEN valor_final ELSE 0 END) as vendas,
       SUM(CASE WHEN categoria = 'saida' THEN valor_final ELSE 0 END) as despesas
     FROM transacoes
     WHERE data >= ? AND data < ?
     GROUP BY mes
     ORDER BY mes ASC`,
    [desde, ate]
  );
  return linhas.map((l) => ({ ...l, lucro: l.vendas - l.despesas }));
}

export interface ResumoMensal {
  vendas: number;
  despesas: number;
  saldo: number;
}

export async function buscarResumoMensal(mes: string): Promise<ResumoMensal> {
  const db = await getDb();
  const linhas = await db.select<{ categoria: Categoria; total: number }[]>(
    `SELECT categoria, SUM(valor_final) as total
     FROM transacoes
     WHERE strftime('%Y-%m', data) = ?
     GROUP BY categoria`,
    [mes]
  );
  const vendas = linhas.find((l) => l.categoria === "entrada")?.total || 0;
  const despesas = linhas.find((l) => l.categoria === "saida")?.total || 0;
  return { vendas, despesas, saldo: vendas - despesas };
}