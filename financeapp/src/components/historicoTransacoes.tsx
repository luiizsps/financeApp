import { useMemo, useState } from "react";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Pencil, PiggyBank, Plus, Search, Trash2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { NovaTransacaoDialog } from "@/components/novaTransacaoDialog";

import { useConsulta } from "@/lib/consulta";
import { formatarExibicao, hoje, mesAtual, parseISOLocal, Periodo, periodoDoMes, somarDias, somarMeses } from "@/lib/datas";
import { excluirTransacao, listarTransacoes } from "@/lib/db";
import { contas, detalhesCartao, formatarMoeda, LABEL_CATEGORIA, LABEL_MAQUINA, LABEL_OPERADOR, LABEL_PAGAMENTO } from "@/lib/rotulos";
import { Categoria, Transacao } from "@/types/transacao";

const TODOS = "todos";
const POR_PAGINA = 100;

const ESTILO_CATEGORIA: Record<Categoria, { Icone: typeof Plus; icone: string; valor: string; sinal: string }> = {
  entrada: { Icone: ArrowDownLeft, icone: "bg-green-100 text-green-700", valor: "text-green-700", sinal: "+" },
  saida: { Icone: ArrowUpRight, icone: "bg-red-100 text-red-700", valor: "text-red-700", sinal: "−" },
  poupanca: { Icone: PiggyBank, icone: "bg-blue-100 text-blue-700", valor: "text-blue-700", sinal: "+" },
  retirada_poupanca: { Icone: PiggyBank, icone: "bg-amber-100 text-amber-700", valor: "text-amber-700", sinal: "−" },
  transferencia: { Icone: ArrowLeftRight, icone: "bg-violet-100 text-violet-700", valor: "text-violet-700", sinal: "" },
};

const PERIODOS = {
  [TODOS]: "Todo o período",
  hoje: "Hoje",
  semana: "Últimos 7 dias",
  mes: "Este mês",
  mesPassado: "Mês passado",
};

function intervalo(periodo: string): Periodo | null {
  switch (periodo) {
    case "hoje": return { inicio: hoje(), fim: hoje() };
    case "semana": return { inicio: somarDias(hoje(), -6), fim: hoje() };
    case "mes": return periodoDoMes(mesAtual());
    case "mesPassado": return periodoDoMes(somarMeses(mesAtual(), -1));
    default: return null;
  }
}

const FILTROS_INICIAIS = { busca: "", periodo: TODOS, categoria: TODOS, operador: TODOS, pagamento: TODOS, maquina: TODOS };

/** Minúsculas e sem acentos, para que "credito" encontre "Crédito". */
function normalizar(texto: string) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function textoPesquisavel(t: Transacao) {
  return normalizar(
    [
      contas(t), LABEL_CATEGORIA[t.categoria], LABEL_PAGAMENTO[t.forma_pagamento],
      t.maquina ? LABEL_MAQUINA[t.maquina] : "",
      detalhesCartao(t), t.descricao ?? "", formatarExibicao(t.data), formatarMoeda(t.valor_final),
    ].join(" ")
  ).replace(/\u00a0/g, " ");
}

function tituloDoDia(data: string) {
  if (data === hoje()) return "Hoje";
  if (data === somarDias(hoje(), -1)) return "Ontem";
  const texto = parseISOLocal(data).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return texto[0].toUpperCase() + texto.slice(1);
}

function somar(transacoes: Transacao[], categoria: Categoria) {
  return transacoes.reduce((total, t) => (t.categoria === categoria ? total + t.valor_final : total), 0);
}

function FiltroSelect({ rotulo, opcoes, valor, onChange }: {
  rotulo: string;
  opcoes: Record<string, string>;
  valor: string;
  onChange: (valor: string) => void;
}) {
  return (
    <Select items={opcoes} value={valor} onValueChange={(v) => onChange(v ?? TODOS)}>
      <SelectTrigger aria-label={rotulo} className={`bg-white ${valor !== TODOS ? "border-neutral-900" : ""}`}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="start" className="w-auto">
        {Object.entries(opcoes).map(([v, texto]) => (
          <SelectItem key={v} value={v}>{texto}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function LinhaTransacao({ t, onEditar, onExcluir }: { t: Transacao; onEditar: () => void; onExcluir: () => void }) {
  const { Icone, icone, valor, sinal } = ESTILO_CATEGORIA[t.categoria];
  const cartao = detalhesCartao(t);

  return (
    <li className="group flex items-center gap-4 px-4 py-3 transition-colors hover:bg-neutral-50">
      <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${icone}`}>
        <Icone className="size-4" />
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-neutral-900" title={t.descricao || undefined}>
          {t.descricao || LABEL_CATEGORIA[t.categoria]}
        </p>
        <p className="truncate text-xs text-neutral-500">
          {t.descricao ? `${LABEL_CATEGORIA[t.categoria]} · ` : ""}{contas(t)}
        </p>
      </div>

      <div className="w-40 shrink-0">
        <p className="text-sm text-neutral-700">
          {LABEL_PAGAMENTO[t.forma_pagamento]}{t.maquina && ` · ${LABEL_MAQUINA[t.maquina]}`}
        </p>
        {cartao && <p className="truncate text-xs text-neutral-500">{cartao}</p>}
      </div>

      <div className="w-44 shrink-0 text-right tabular-nums">
        <p className={`text-sm font-semibold ${valor}`}>{sinal} {formatarMoeda(t.valor_final)}</p>
        {t.taxa_percentual > 0 && (
          <p className="text-xs text-neutral-500">
            {formatarMoeda(t.valor_transferido)} − {t.taxa_percentual.toLocaleString("pt-BR")}%
          </p>
        )}
      </div>

      <div className="flex shrink-0 gap-1 text-neutral-400 transition-colors group-focus-within:text-neutral-700 group-hover:text-neutral-700">
        <Button variant="ghost" size="icon" onClick={onEditar} aria-label="Editar" title="Editar">
          <Pencil />
        </Button>
        <Button variant="ghost" size="icon" className="hover:bg-red-50 hover:text-red-600" onClick={onExcluir} aria-label="Excluir" title="Excluir">
          <Trash2 />
        </Button>
      </div>
    </li>
  );
}

function ExcluirDialog({ transacao, onFechar }: { transacao: Transacao | null; onFechar: () => void }) {
  const [excluindo, setExcluindo] = useState(false);
  const [erro, setErro] = useState(false);

  function fechar() {
    setErro(false);
    onFechar();
  }

  async function confirmar() {
    if (!transacao) return;
    setExcluindo(true);
    setErro(false);
    try {
      await excluirTransacao(transacao.id);
      fechar();
    } catch (e) {
      console.error("Erro ao excluir transação:", e);
      setErro(true);
    } finally {
      setExcluindo(false);
    }
  }

  return (
    <Dialog open={!!transacao} onOpenChange={(aberto) => !aberto && fechar()}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Excluir transação?</DialogTitle>
          <DialogDescription>
            {transacao &&
              `${transacao.descricao || LABEL_CATEGORIA[transacao.categoria]}, ${formatarMoeda(transacao.valor_final)}, em ${formatarExibicao(transacao.data)}. Esta ação não pode ser desfeita.`}
          </DialogDescription>
        </DialogHeader>
        {erro && <p className="text-sm text-red-600">Não foi possível excluir. Tente novamente.</p>}
        <DialogFooter>
          <Button variant="outline" onClick={fechar}>Cancelar</Button>
          <Button variant="destructive" onClick={confirmar} disabled={excluindo}>
            {excluindo ? "Excluindo..." : "Excluir"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function HistoricoTransacoes() {
  const { dados: transacoes, erro } = useConsulta(listarTransacoes, []);
  const [filtros, setFiltros] = useState(FILTROS_INICIAIS);
  const [limite, setLimite] = useState(POR_PAGINA);
  const [formAberto, setFormAberto] = useState(false);
  const [editando, setEditando] = useState<Transacao | null>(null);
  const [excluindo, setExcluindo] = useState<Transacao | null>(null);

  const temFiltro = Object.entries(FILTROS_INICIAIS).some(([k, v]) => filtros[k as keyof typeof filtros] !== v);

  const filtradas = useMemo(() => {
    const termo = normalizar(filtros.busca.trim());
    const periodo = intervalo(filtros.periodo);
    return (transacoes ?? []).filter(
      (t) =>
        (!periodo || (t.data >= periodo.inicio && t.data <= periodo.fim)) &&
        (filtros.categoria === TODOS || t.categoria === filtros.categoria) &&
        (filtros.operador === TODOS || t.operador === filtros.operador || t.operador_destino === filtros.operador) &&
        (filtros.pagamento === TODOS || t.forma_pagamento === filtros.pagamento) &&
        (filtros.maquina === TODOS || t.maquina === filtros.maquina) &&
        (!termo || textoPesquisavel(t).includes(termo))
    );
  }, [transacoes, filtros]);

  // A lista já vem ordenada por data, então cada grupo é um trecho contíguo.
  const grupos = useMemo(() => {
    const resultado: { data: string; itens: Transacao[] }[] = [];
    for (const t of filtradas.slice(0, limite)) {
      const ultimo = resultado[resultado.length - 1];
      if (ultimo?.data === t.data) ultimo.itens.push(t);
      else resultado.push({ data: t.data, itens: [t] });
    }
    return resultado;
  }, [filtradas, limite]);

  const entradas = somar(filtradas, "entrada");
  const saidas = somar(filtradas, "saida");
  const poupanca = somar(filtradas, "poupanca") - somar(filtradas, "retirada_poupanca");
  // Entre todas as contas as transferências se anulam; para uma só, mudam o saldo dela.
  const transferencias = filtradas.reduce((total, t) => {
    if (t.categoria !== "transferencia" || filtros.operador === TODOS) return total;
    return t.operador_destino === filtros.operador ? total + t.valor_final : total - t.valor_final;
  }, 0);
  const saldo = entradas - saidas + transferencias;
  const resumo = [
    { titulo: "Entradas", valor: entradas, cor: "text-green-700" },
    { titulo: "Saídas", valor: saidas, cor: "text-red-700" },
    { titulo: transferencias ? "Saldo (com transferências)" : "Saldo", valor: saldo, cor: saldo < 0 ? "text-red-700" : "text-neutral-900" },
    { titulo: "Poupança", valor: poupanca, cor: poupanca < 0 ? "text-red-700" : "text-blue-700" },
  ];

  function filtrar(mudanca: Partial<typeof FILTROS_INICIAIS>) {
    setFiltros((f) => ({ ...f, ...mudanca }));
    setLimite(POR_PAGINA);
  }

  function abrirForm(t: Transacao | null) {
    setEditando(t);
    setFormAberto(true);
  }

  return (
    <main className="mx-auto max-w-6xl px-6 py-8">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-neutral-900">Transações</h1>
          <p className="text-sm text-neutral-500">
            {transacoes ? `${filtradas.length} ${filtradas.length === 1 ? "transação" : "transações"}` : "\u00a0"}
          </p>
        </div>
        <Button size="lg" className="px-4" onClick={() => abrirForm(null)}>
          <Plus /> Nova transação
        </Button>
      </div>

      <dl className="mb-4 grid grid-cols-4 divide-x rounded-xl border bg-white">
        {resumo.map(({ titulo, valor, cor }) => (
          <div key={titulo} className="min-w-0 px-4 py-3">
            <dt className="text-xs text-neutral-500">{titulo}</dt>
            <dd className={`truncate text-lg font-semibold tabular-nums ${cor}`}>{transacoes ? formatarMoeda(valor) : "..."}</dd>
          </div>
        ))}
      </dl>

      <div className="mb-6 flex flex-wrap items-center gap-2">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-neutral-400" />
          <Input
            value={filtros.busca}
            onChange={(e) => filtrar({ busca: e.target.value })}
            placeholder="Buscar por descrição, data, valor..."
            aria-label="Buscar transações"
            className="bg-white pl-8"
          />
        </div>
        <FiltroSelect rotulo="Período" opcoes={PERIODOS} valor={filtros.periodo} onChange={(periodo) => filtrar({ periodo })} />
        <FiltroSelect rotulo="Categoria" opcoes={{ [TODOS]: "Categorias", ...LABEL_CATEGORIA }} valor={filtros.categoria} onChange={(categoria) => filtrar({ categoria })} />
        <FiltroSelect rotulo="Operador" opcoes={{ [TODOS]: "Operadores", ...LABEL_OPERADOR }} valor={filtros.operador} onChange={(operador) => filtrar({ operador })} />
        <FiltroSelect rotulo="Pagamento" opcoes={{ [TODOS]: "Pagamentos", ...LABEL_PAGAMENTO }} valor={filtros.pagamento} onChange={(pagamento) => filtrar({ pagamento })} />
        <FiltroSelect rotulo="Máquina" opcoes={{ [TODOS]: "Máquinas", ...LABEL_MAQUINA }} valor={filtros.maquina} onChange={(maquina) => filtrar({ maquina })} />
        {temFiltro && (
          <Button variant="ghost" onClick={() => filtrar(FILTROS_INICIAIS)}>
            <X /> Limpar
          </Button>
        )}
      </div>

      {!transacoes && (
        <p className={`py-16 text-center text-sm ${erro ? "text-red-600" : "text-neutral-500"}`}>
          {erro ? "Não foi possível carregar as transações." : "Carregando..."}
        </p>
      )}

      {transacoes && filtradas.length === 0 && (
        <div className="rounded-xl border border-dashed bg-white py-16 text-center">
          <p className="font-medium text-neutral-900">
            {temFiltro ? "Nenhuma transação encontrada" : "Nenhuma transação registrada"}
          </p>
          <p className="mt-1 text-sm text-neutral-500">
            {temFiltro ? "Tente mudar a busca ou os filtros." : "Use o botão “Nova transação” para começar."}
          </p>
        </div>
      )}

      <div className="space-y-6">
        {grupos.map(({ data, itens }) => (
          <section key={data}>
            <h2 className="mb-2 px-1 text-sm font-medium text-neutral-600">{tituloDoDia(data)}</h2>
            <ul className="divide-y overflow-hidden rounded-xl border bg-white">
              {itens.map((t) => (
                <LinhaTransacao key={t.id} t={t} onEditar={() => abrirForm(t)} onExcluir={() => setExcluindo(t)} />
              ))}
            </ul>
          </section>
        ))}
      </div>

      {filtradas.length > limite && (
        <div className="mt-6 text-center">
          <Button variant="outline" onClick={() => setLimite((l) => l + POR_PAGINA)}>
            Mostrar mais ({filtradas.length - limite} restantes)
          </Button>
        </div>
      )}

      <NovaTransacaoDialog open={formAberto} onOpenChange={setFormAberto} transacaoEditando={editando} />
      <ExcluirDialog transacao={excluindo} onFechar={() => setExcluindo(null)} />
    </main>
  );
}
