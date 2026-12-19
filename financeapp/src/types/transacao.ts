/** ESTABELECIMENTO: movimento do próprio negócio, sem ligação com um funcionário. */
export type Operador = "NEI" | "ZE" | "ESTABELECIMENTO";
export type Categoria = "entrada" | "saida" | "poupanca" | "retirada_poupanca" | "transferencia";
export type FormaPagamento = "credito" | "debito" | "pix" | "dinheiro";
export type Bandeira = "visa" | "mastercard" | "elo" | "amex" | "outra";

export type Maquina = "tom" | "sumup";

export interface NovaTransacao {
  /** Nas transferências, a conta de origem. */
  operador: Operador;
  /** Só nas transferências: a conta que recebe. */
  operador_destino?: Operador;
  categoria: Categoria;
  descricao?: string;
  valor_transferido: number;
  forma_pagamento: FormaPagamento;
  /** Só em vendas e poupança no cartão. */
  maquina?: Maquina;
  bandeira?: Bandeira;
  parcelas?: number;
  data: string;
}

export interface Transacao extends NovaTransacao {
  id: number;
  uuid: string;
  taxa_percentual: number;
  valor_final: number;
  criado_em: string;
  atualizado_em: string;
}

export interface TaxaPagamento {
  forma_pagamento: FormaPagamento;
  taxa_percentual: number;
}