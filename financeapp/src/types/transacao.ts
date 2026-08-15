export type Operador = "NEI" | "ZE";
export type Categoria = "entrada" | "saida" | "poupanca";
export type FormaPagamento = "credito" | "debito" | "pix" | "dinheiro";
export type Bandeira = "visa" | "mastercard" | "elo" | "amex" | "outra";

export interface NovaTransacao {
  operador: Operador;
  categoria: Categoria;
  descricao?: string;
  valor_transferido: number;
  forma_pagamento: FormaPagamento;
  bandeira?: Bandeira;
  parcelas?: number;
  data: string;
}

export interface Transacao extends NovaTransacao {
  id: number;
  taxa_percentual: number;
  valor_final: number;
  criado_em: string;
}

export interface TaxaPagamento {
  forma_pagamento: FormaPagamento;
  taxa_percentual: number;
}