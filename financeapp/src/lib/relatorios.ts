import { getDb } from "./db";
import { Categoria, FormaPagamento, Operador } from "@/types/transacao";
import { Periodo, periodoDoMes, somarDias, somarMeses } from "@/lib/datas";

export interface TotalPorFormaPagamento {
  forma_pagamento: FormaPagamento;
  total: number;
}

export async function buscarTotalPorFormaPagamento(categoria: Categoria, { inicio, fim }: Periodo): Promise<TotalPorFormaPagamento[]> {
  const db = await getDb();
  return db.select<TotalPorFormaPagamento[]>(
    `SELECT forma_pagamento, SUM(valor_final) as total
     FROM transacoes
     WHERE categoria = ? AND data BETWEEN ? AND ?
     GROUP BY forma_pagamento`,
    [categoria, inicio, fim]
  );
}

/** Tudo o que entrou menos o que saiu da poupança. `ignorarId` desconsidera a transação em edição. */
export async function buscarSaldoPoupanca(ignorarId?: number): Promise<number> {
  const db = await getDb();
  const [{ saldo }] = await db.select<{ saldo: number | null }[]>(
    `SELECT SUM(CASE categoria WHEN 'poupanca' THEN valor_final ELSE -valor_final END) as saldo
     FROM transacoes
     WHERE categoria IN ('poupanca', 'retirada_poupanca') AND id <> ?`,
    [ignorarId ?? 0]
  );
  return saldo ?? 0;
}

export interface SaldoPorOperador {
  operador: Operador;
  entradas: number;
  saidas: number;
  /** Recebidas menos enviadas. */
  transferencias: number;
  saldo: number;
}

export async function buscarSaldoPorOperador({ inicio, fim }: Periodo): Promise<SaldoPorOperador[]> {
  const db = await getDb();
  // Cada transferência conta duas vezes: negativa na origem e positiva no destino.
  const linhas = await db.select<Omit<SaldoPorOperador, "saldo">[]>(
    `SELECT operador,
       SUM(CASE WHEN categoria = 'entrada' THEN valor ELSE 0 END) as entradas,
       SUM(CASE WHEN categoria = 'saida' THEN valor ELSE 0 END) as saidas,
       SUM(CASE WHEN categoria = 'transferencia' THEN valor ELSE 0 END) as transferencias
     FROM (
       SELECT operador, categoria, CASE WHEN categoria = 'transferencia' THEN -valor_final ELSE valor_final END as valor
       FROM transacoes WHERE data BETWEEN ? AND ?
       UNION ALL
       SELECT operador_destino, categoria, valor_final
       FROM transacoes WHERE categoria = 'transferencia' AND data BETWEEN ? AND ?
     )
     GROUP BY operador`,
    [inicio, fim, inicio, fim]
  );
  const OPERADORES: Operador[] = ["NEI", "ZE", "ESTABELECIMENTO"];
  return OPERADORES.map((operador) => {
    const { entradas, saidas, transferencias } =
      linhas.find((l) => l.operador === operador) ?? { entradas: 0, saidas: 0, transferencias: 0 };
    return { operador, entradas, saidas, transferencias, saldo: entradas - saidas + transferencias };
  });
}

export interface PontoEvolucao {
  /** "YYYY-MM-DD" na evolução diária, "YYYY-MM" na mensal. */
  chave: string;
  vendas: number;
  despesas: number;
  lucro: number;
}

/** Soma vendas e despesas por chave, incluindo zeros para as chaves sem movimento. */
async function buscarEvolucao(chaves: string[], { inicio, fim }: Periodo): Promise<PontoEvolucao[]> {
  const db = await getDb();
  const linhas = await db.select<{ chave: string; vendas: number; despesas: number }[]>(
    `SELECT substr(data, 1, ?) as chave,
       SUM(CASE WHEN categoria = 'entrada' THEN valor_final ELSE 0 END) as vendas,
       SUM(CASE WHEN categoria = 'saida' THEN valor_final ELSE 0 END) as despesas
     FROM transacoes
     WHERE data BETWEEN ? AND ?
     GROUP BY chave`,
    [chaves[0].length, inicio, fim]
  );
  return chaves.map((chave) => {
    const linha = linhas.find((l) => l.chave === chave);
    const vendas = linha?.vendas || 0;
    const despesas = linha?.despesas || 0;
    return { chave, vendas, despesas, lucro: vendas - despesas };
  });
}

export function buscarEvolucaoDiaria(ate: string, dias: number): Promise<PontoEvolucao[]> {
  const chaves = Array.from({ length: dias }, (_, i) => somarDias(ate, i - dias + 1));
  return buscarEvolucao(chaves, { inicio: chaves[0], fim: ate });
}

export function buscarEvolucaoMensal(ate: string, meses: number): Promise<PontoEvolucao[]> {
  const chaves = Array.from({ length: meses }, (_, i) => somarMeses(ate, i - meses + 1));
  return buscarEvolucao(chaves, { inicio: periodoDoMes(chaves[0]).inicio, fim: periodoDoMes(ate).fim });
}

export interface Resumo {
  vendas: number;
  despesas: number;
  saldo: number;
}

export async function buscarResumo({ inicio, fim }: Periodo): Promise<Resumo> {
  const db = await getDb();
  const linhas = await db.select<{ categoria: Categoria; total: number }[]>(
    `SELECT categoria, SUM(valor_final) as total
     FROM transacoes
     WHERE data BETWEEN ? AND ?
     GROUP BY categoria`,
    [inicio, fim]
  );
  const vendas = linhas.find((l) => l.categoria === "entrada")?.total || 0;
  const despesas = linhas.find((l) => l.categoria === "saida")?.total || 0;
  return { vendas, despesas, saldo: vendas - despesas };
}
