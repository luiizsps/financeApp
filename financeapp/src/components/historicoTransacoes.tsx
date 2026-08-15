import { useEffect, useMemo, useState } from "react";
import { Plus, Search, Pencil, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { NovaTransacaoDialog } from "@/components/novaTransacaoDialog";

import { excluirTransacao, listarTransacoes } from "@/lib/db";
import { Categoria, Transacao } from "@/types/transacao";

const LABEL_CATEGORIA: Record<Categoria, string> = {
  entrada: "Entrada",
  saida: "Saída",
  poupanca: "Poupança",
};

const COR_CATEGORIA: Record<Categoria, string> = {
  entrada: "bg-green-50 text-green-800 border-green-200",
  saida: "bg-red-50 text-red-800 border-red-200",
  poupanca: "bg-blue-50 text-blue-800 border-blue-200",
};

const LABEL_OPERADOR: Record<string, string> = {
  NEI: "Nei",
  ZE: "Zé",
};

const LABEL_PAGAMENTO: Record<string, string> = {
  credito: "Crédito",
  debito: "Débito",
  pix: "Pix",
  dinheiro: "Dinheiro",
};

const LABEL_BANDEIRA: Record<string, string> = {
  visa: "Visa",
  mastercard: "Mastercard",
  elo: "Elo",
  amex: "Amex",
  outra: "Outra",
};

function formatarMoeda(v: number) {
  return v.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatarData(d: string | Date | null | undefined): string {
  if (!d) {
    return "";
  }

  // Caso o banco retorne um objeto Date
  if (d instanceof Date) {
    if (Number.isNaN(d.getTime())) {
      return "";
    }

    return d.toLocaleDateString("pt-BR");
  }

  // Garantir que temos uma string
  const data = String(d).trim();

  if (!data) {
    return "";
  }

  // Formato YYYY-MM-DD
  const match = data.match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (match) {
    const [, ano, mes, dia] = match;
    return `${dia}/${mes}/${ano}`;
  }

  // Caso já esteja em outro formato, mantém o valor original
  return data;
}

function detalhesPagamento(t: Transacao): string {
  const base = LABEL_PAGAMENTO[t.forma_pagamento] ?? "";

  if (t.forma_pagamento === "credito" && t.parcelas) {
    const parcelas =
      t.parcelas === 1 ? "à vista" : `${t.parcelas}x`;

    const bandeira = t.bandeira
      ? LABEL_BANDEIRA[t.bandeira] ?? t.bandeira
      : "";

    return `${base} ${parcelas}${bandeira ? ` · ${bandeira}` : ""}`;
  }

  if (t.forma_pagamento === "debito" && t.bandeira) {
    const bandeira =
      LABEL_BANDEIRA[t.bandeira] ?? t.bandeira;

    return `${base} · ${bandeira}`;
  }

  return base;
}

export function HistoricoTransacoes() {
  const [transacoes, setTransacoes] = useState<Transacao[]>([]);
  const [busca, setBusca] = useState("");
  const [buscaFocada, setBuscaFocada] = useState(false);
  const [dialogAberto, setDialogAberto] = useState(false);
  const [transacaoEditando, setTransacaoEditando] =
    useState<Transacao | null>(null);
  const [carregando, setCarregando] = useState(true);

  async function carregar() {
    setCarregando(true);

    try {
      const dados = await listarTransacoes();
      setTransacoes(dados);
    } catch (error) {
      console.error("Erro ao carregar transações:", error);
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  const filtradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();

    // Sem pesquisa: retorna todas
    if (!termo) {
      return transacoes;
    }

    return transacoes.filter((t) => {
      const textoPesquisa = [
        LABEL_OPERADOR[t.operador] ?? t.operador,
        LABEL_CATEGORIA[t.categoria] ?? t.categoria,
        detalhesPagamento(t),
        t.descricao ?? "",
        formatarData(t.data),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return textoPesquisa.includes(termo);
    });
  }, [transacoes, busca]);

  function handleNovo() {
    setTransacaoEditando(null);
    setDialogAberto(true);
  }

  function handleEditar(t: Transacao) {
    setTransacaoEditando(t);
    setDialogAberto(true);
  }

  async function handleExcluir(t: Transacao) {
    const confirmar = window.confirm(
      `Excluir a transação de ${formatarMoeda(t.valor_final)} em ${formatarData(t.data)}?`
    );

    if (!confirmar) {
      return;
    }

    try {
      await excluirTransacao(t.id);
      await carregar();
    } catch (error) {
      console.error("Erro ao excluir transação:", error);
    }
  }

  return (
    <main className="max-w-3xl mx-auto px-6 py-8">
      {/* Cabeçalho */}
      <div className="flex items-center justify-between gap-4 mb-6">
        <h2 className="text-xl font-medium">
          Histórico de transações
        </h2>

        <Button onClick={handleNovo} className="gap-2">
          <Plus className="h-4 w-4" />
          Adicionar nova transação
        </Button>
      </div>

      {/* Barra de pesquisa */}
      <div className="relative mb-6">
        {!buscaFocada && (
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 pointer-events-none"
          />
        )}

        <Input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          onFocus={() => setBuscaFocada(true)}
          onBlur={() => setBuscaFocada(false)}
          placeholder="Buscar por operador, categoria, pagamento, descrição ou data (ex: 19/06/2025)..."
          className={buscaFocada ? "" : "pl-9"}
        />
      </div>

      {/* Lista */}
      <div className="space-y-2">
        {carregando && (
          <p className="text-sm text-neutral-500">
            Carregando...
          </p>
        )}

        {!carregando && filtradas.length === 0 && (
          <p className="text-sm text-neutral-500 py-8 text-center">
            Nenhuma transação encontrada.
          </p>
        )}

        {!carregando &&
          filtradas.map((t) => (
            <div
              key={t.id}
              className="flex items-center justify-between gap-4 rounded-lg border border-neutral-200 px-4 py-3 hover:border-neutral-300 transition-colors"
            >
              {/* Informações */}
              <div className="flex items-center gap-3 min-w-0">
                <Badge
                  variant="outline"
                  className={
                    COR_CATEGORIA[t.categoria] ??
                    "bg-neutral-50 text-neutral-800 border-neutral-200"
                  }
                >
                  {LABEL_CATEGORIA[t.categoria] ?? t.categoria}
                </Badge>

                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">
                    {LABEL_OPERADOR[t.operador] ?? t.operador}
                    {" · "}
                    {detalhesPagamento(t)}

                    {t.descricao
                      ? ` · ${t.descricao}`
                      : ""}
                  </p>

                  <p className="text-xs text-neutral-500">
                    {formatarData(t.data)}
                  </p>
                </div>
              </div>

              {/* Valor e ações */}
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-sm font-medium">
                  {formatarMoeda(t.valor_final)}
                </span>

                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleEditar(t)}
                >
                  <Pencil className="h-4 w-4" />
                </Button>

                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleExcluir(t)}
                >
                  <Trash2 className="h-4 w-4 text-red-500" />
                </Button>
              </div>
            </div>
          ))}
      </div>

      {/* Dialog */}
      <NovaTransacaoDialog
        open={dialogAberto}
        onOpenChange={setDialogAberto}
        transacaoEditando={transacaoEditando}
        onSalvo={carregar}
      />
    </main>
  );
}