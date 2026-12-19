import { Bandeira, Categoria, FormaPagamento, Maquina, Operador, Transacao } from "@/types/transacao";

export const LABEL_OPERADOR: Record<Operador, string> = {
  NEI: "Gilnei",
  ZE: "Augusto",
  ESTABELECIMENTO: "Estabelecimento",
};

export const LABEL_CATEGORIA: Record<Categoria, string> = {
  entrada: "Entrada",
  saida: "Saída",
  poupanca: "Poupança",
  retirada_poupanca: "Retirada da poupança",
  transferencia: "Transferência",
};

export const LABEL_PAGAMENTO: Record<FormaPagamento, string> = {
  credito: "Crédito",
  debito: "Débito",
  pix: "Pix",
  dinheiro: "Dinheiro",
};

/** Retiradas e transferências só mudam o dinheiro de lugar, sem cartão envolvido. */
export const LABEL_PAGAMENTO_SEM_CARTAO = { pix: LABEL_PAGAMENTO.pix, dinheiro: LABEL_PAGAMENTO.dinheiro };

export const LABEL_MAQUINA: Record<Maquina, string> = { tom: "Ton", sumup: "SumUp" };

export const LABEL_BANDEIRA: Record<Bandeira, string> = {
  visa: "Visa",
  mastercard: "Mastercard",
  elo: "Elo",
  amex: "American Express",
  outra: "Outra",
};

export function formatarMoeda(v: number) {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/** Ex.: "Gilnei" ou, nas transferências, "Gilnei → Estabelecimento". */
export function contas(t: Transacao): string {
  const origem = LABEL_OPERADOR[t.operador];
  return t.operador_destino ? `${origem} → ${LABEL_OPERADOR[t.operador_destino]}` : origem;
}

/** Ex.: "3x · Visa". Vazio para pix e dinheiro. */
export function detalhesCartao(t: Transacao): string {
  const partes: string[] = [];
  if (t.forma_pagamento === "credito" && t.parcelas) partes.push(t.parcelas === 1 ? "À vista" : `${t.parcelas}x`);
  if (t.bandeira) partes.push(LABEL_BANDEIRA[t.bandeira]);
  return partes.join(" · ");
}
