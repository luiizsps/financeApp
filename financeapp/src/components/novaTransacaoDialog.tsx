import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { criarTransacao, atualizarTransacao, buscarTaxaPercentual, usaMaquina } from "@/lib/db";
import { Bandeira, Categoria, FormaPagamento, Maquina, Operador, Transacao } from "@/types/transacao";
import { DatePicker } from "@/components/datePicker";
import { hoje } from "@/lib/datas";
import { useConsulta } from "@/lib/consulta";
import { buscarSaldoPoupanca } from "@/lib/relatorios";
import { formatarMoeda, LABEL_BANDEIRA, LABEL_CATEGORIA, LABEL_MAQUINA, LABEL_OPERADOR, LABEL_PAGAMENTO, LABEL_PAGAMENTO_SEM_CARTAO } from "@/lib/rotulos";

const ESTADO_INICIAL = {
  operador: "" as Operador | "",
  operador_destino: "" as Operador | "",
  categoria: "" as Categoria | "",
  descricao: "",
  valor_transferido: "",
  forma_pagamento: "" as FormaPagamento | "",
  maquina: "" as Maquina | "",
  bandeira: "" as Bandeira | "",
  parcelas: 1,
  data: hoje(),
};

function maxParcelas(bandeira: Bandeira | "", maquina: Maquina | ""): number {
  if (maquina === "sumup") return 12;
  return bandeira === "visa" || bandeira === "mastercard" ? 21 : 12;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transacaoEditando?: Transacao | null;
}

export function NovaTransacaoDialog({ open, onOpenChange, transacaoEditando }: Props) {
  const [form, setForm] = useState(ESTADO_INICIAL);
  const [taxaPercentual, setTaxaPercentual] = useState<number | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const editando = !!transacaoEditando;

  const precisaBandeira = form.forma_pagamento === "credito" || form.forma_pagamento === "debito";
  const precisaMaquina = usaMaquina(form.forma_pagamento, form.categoria);
  const ehRetirada = form.categoria === "retirada_poupanca";
  const ehTransferencia = form.categoria === "transferencia";
  const semCartao = ehRetirada || ehTransferencia;
  const opcoesPagamento: Record<string, string> = semCartao ? LABEL_PAGAMENTO_SEM_CARTAO : LABEL_PAGAMENTO;
  const { dados: saldoPoupanca } = useConsulta(() => buscarSaldoPoupanca(transacaoEditando?.id), [transacaoEditando?.id]);
  const ehCredito = form.forma_pagamento === "credito";

  useEffect(() => {
    if (!open) return;
    if (transacaoEditando) {
      setForm({
        operador: transacaoEditando.operador,
        operador_destino: transacaoEditando.operador_destino || "",
        categoria: transacaoEditando.categoria,
        descricao: transacaoEditando.descricao || "",
        valor_transferido: String(transacaoEditando.valor_transferido),
        forma_pagamento: transacaoEditando.forma_pagamento,
        maquina: transacaoEditando.maquina || "",
        bandeira: transacaoEditando.bandeira || "",
        parcelas: transacaoEditando.parcelas || 1,
        data: transacaoEditando.data,
      });
    } else {
      setForm({ ...ESTADO_INICIAL, data: hoje() });
    }
    setErro(null);
  }, [open, transacaoEditando]);

  useEffect(() => {
    if (!form.forma_pagamento) { setTaxaPercentual(null); return; }
    if ((precisaBandeira && !form.bandeira) || (precisaMaquina && !form.maquina)) { setTaxaPercentual(null); return; }
    let ativo = true;
    const parcelas = ehCredito ? form.parcelas : 1;
    buscarTaxaPercentual(form.forma_pagamento as FormaPagamento, parcelas, form.bandeira || undefined, form.maquina || undefined)
      .then((taxa) => ativo && setTaxaPercentual(taxa))
      .catch(() => ativo && setTaxaPercentual(null));
    return () => { ativo = false; };
  }, [form.categoria, form.forma_pagamento, form.maquina, form.bandeira, form.parcelas]);

  const valorTransferidoNum = parseFloat(form.valor_transferido) || 0;
  const taxaValor = taxaPercentual !== null ? (valorTransferidoNum * taxaPercentual) / 100 : 0;
  const valorFinal = valorTransferidoNum - taxaValor;

  const saldoDepois = (saldoPoupanca ?? 0) + (ehRetirada ? -valorFinal : valorFinal);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);

    if (!form.operador || !form.categoria || !form.forma_pagamento) {
      setErro("Preencha operador, categoria e forma de pagamento."); return;
    }
    if (ehTransferencia && !form.operador_destino) {
      setErro("Selecione a conta que recebe a transferência."); return;
    }
    if (precisaMaquina && !form.maquina) {
      setErro("Selecione a máquina de cartão."); return;
    }
    if (precisaBandeira && !form.bandeira) {
      setErro("Selecione a bandeira do cartão."); return;
    }
    if (valorTransferidoNum <= 0) { setErro("Valor transferido inválido."); return; }
    if (!form.data) { setErro("Informe a data da transação."); return; }

    const payload = {
      operador: form.operador as Operador,
      operador_destino: form.operador_destino || undefined,
      categoria: form.categoria as Categoria,
      descricao: form.descricao,
      valor_transferido: valorTransferidoNum,
      forma_pagamento: form.forma_pagamento as FormaPagamento,
      maquina: form.maquina || undefined,
      bandeira: (form.bandeira || undefined) as Bandeira | undefined,
      parcelas: ehCredito ? form.parcelas : undefined,
      data: form.data,
    };

    setSalvando(true);
    try {
      if (editando && transacaoEditando) await atualizarTransacao(transacaoEditando.id, payload);
      else await criarTransacao(payload);
      onOpenChange(false);
    } catch (err) {
      setErro("Erro ao salvar transação: " + String(err));
    } finally {
      setSalvando(false);
    }
  }

  function mudarCategoria(categoria: Categoria) {
    setForm((p) => {
      const cartao = p.forma_pagamento === "credito" || p.forma_pagamento === "debito";
      const operador_destino = categoria === "transferencia" ? p.operador_destino : "";
      if ((categoria === "retirada_poupanca" || categoria === "transferencia") && cartao) {
        return { ...p, categoria, operador_destino, forma_pagamento: "", maquina: "", bandeira: "", parcelas: 1 };
      }
      return { ...p, categoria, operador_destino, maquina: categoria === "saida" ? "" : p.maquina };
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg bg-white text-neutral-900">
        <DialogHeader>
          <DialogTitle>{editando ? "Editar transação" : "Nova transação"}</DialogTitle>
          <DialogDescription>
            {editando ? "Atualize os dados da transação." : "Preencha os dados para registrar uma nova transação."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid auto-cols-fr grid-flow-col gap-4">
            <div className="space-y-2">
              <Label>{ehTransferencia ? "De" : "Operador"}</Label>
              <Select items={LABEL_OPERADOR} value={form.operador || null} onValueChange={(v) => setForm((p) => ({ ...p, operador: v as Operador, operador_destino: p.operador_destino === v ? "" : p.operador_destino }))}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  {Object.entries(LABEL_OPERADOR).map(([valor, rotulo]) => (
                    <SelectItem key={valor} value={valor}>{rotulo}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {ehTransferencia && (
              <div className="space-y-2">
                <Label>Para</Label>
                <Select items={LABEL_OPERADOR} value={form.operador_destino || null} onValueChange={(v) => setForm((p) => ({ ...p, operador_destino: v as Operador }))}>
                  <SelectTrigger className="w-full"><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(LABEL_OPERADOR).map(([valor, rotulo]) => (
                      <SelectItem key={valor} value={valor} disabled={valor === form.operador}>{rotulo}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-2">
              <Label>Categoria</Label>
              <Select items={LABEL_CATEGORIA} value={form.categoria || null} onValueChange={(v) => mudarCategoria(v as Categoria)}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  {Object.entries(LABEL_CATEGORIA).map(([valor, rotulo]) => (
                    <SelectItem key={valor} value={valor}>{rotulo}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Data da transação</Label>
              <DatePicker value={form.data} onChange={(data) => setForm((p) => ({ ...p, data }))} />
            </div>
            <div className="space-y-2">
              <Label>Forma de pagamento</Label>
              <Select
                items={opcoesPagamento} value={form.forma_pagamento || null}
                onValueChange={(v) => setForm((p) => ({ ...p, forma_pagamento: v as FormaPagamento, maquina: "", bandeira: "", parcelas: 1 }))}
              >
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  {Object.entries(opcoesPagamento).map(([valor, rotulo]) => (
                    <SelectItem key={valor} value={valor}>{rotulo}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {precisaBandeira && (
            <div className="grid auto-cols-fr grid-flow-col gap-4">
              {precisaMaquina && (
                <div className="space-y-2">
                  <Label>Máquina</Label>
                  <Select items={LABEL_MAQUINA} value={form.maquina || null} onValueChange={(v) => {
                    const maquina = v as Maquina;
                    setForm((p) => ({ ...p, maquina, parcelas: Math.min(p.parcelas, maxParcelas(p.bandeira, maquina)) }));
                  }}>
                    <SelectTrigger className="w-full"><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(LABEL_MAQUINA).map(([valor, rotulo]) => (
                        <SelectItem key={valor} value={valor}>{rotulo}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="space-y-2">
                <Label>Bandeira do cartão</Label>
                <Select items={LABEL_BANDEIRA} value={form.bandeira || null} onValueChange={(v) => {
                  const bandeira = v as Bandeira;
                  setForm((p) => ({ ...p, bandeira, parcelas: Math.min(p.parcelas, maxParcelas(bandeira, p.maquina)) }));
                }}>
                  <SelectTrigger className="w-full"><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(LABEL_BANDEIRA).map(([valor, rotulo]) => (
                      <SelectItem key={valor} value={valor}>{rotulo}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {ehCredito && (
                <div className="space-y-2">
                  <Label>Parcelas</Label>
                  {/* A key recria o campo quando o limite muda; sem isso ele volta sozinho para "À vista" se a opção atual some. */}
                  <Select key={maxParcelas(form.bandeira, form.maquina)} value={String(form.parcelas)} onValueChange={(v) => setForm((p) => ({ ...p, parcelas: Number(v) }))}>
                    <SelectTrigger className="w-full"><SelectValue>{(v: string) => (v === "1" ? "À vista" : `${v}x`)}</SelectValue></SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: maxParcelas(form.bandeira, form.maquina) }, (_, i) => i + 1).map((n) => (
                      <SelectItem key={n} value={String(n)}>{n === 1 ? "À vista" : `${n}x`}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label>Valor transferido (R$)</Label>
            <Input type="number" step="0.01" min="0" value={form.valor_transferido}
              onChange={(e) => setForm((p) => ({ ...p, valor_transferido: e.target.value }))} />
          </div>

          {form.categoria !== "saida" && !semCartao && form.forma_pagamento && (!precisaBandeira || form.bandeira) && (!precisaMaquina || form.maquina) && (
            <div className="rounded-md bg-neutral-50 border border-neutral-200 p-3 text-sm space-y-1">
              <div className="flex justify-between text-neutral-500">
                <span>Taxa ({taxaPercentual ?? "..."}%)</span>
                <span>− {formatarMoeda(taxaValor)}</span>
              </div>
              <div className="flex justify-between font-medium text-neutral-900">
                <span>Valor final</span>
                <span>{formatarMoeda(valorFinal)}</span>
              </div>
            </div>
          )}

          {(ehRetirada || form.categoria === "poupanca") && saldoPoupanca !== null && (
            <div className="rounded-md bg-blue-50 border border-blue-200 p-3 text-sm space-y-1">
              <div className="flex justify-between text-blue-800">
                <span>Saldo da poupança</span>
                <span>{formatarMoeda(saldoPoupanca)}</span>
              </div>
              <div className={`flex justify-between font-medium ${saldoDepois < 0 ? "text-red-700" : "text-blue-900"}`}>
                <span>{ehRetirada ? "Depois da retirada" : "Depois do depósito"}</span>
                <span>{formatarMoeda(saldoDepois)}</span>
              </div>
              {ehRetirada && saldoDepois < 0 && (
                <p className="text-red-700">A retirada é maior que o saldo registrado.</p>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label>Descrição (opcional)</Label>
            <Textarea value={form.descricao} onChange={(e) => setForm((p) => ({ ...p, descricao: e.target.value }))}
              placeholder="Ex: venda de produto X" rows={2} />
          </div>

          {erro && <p className="text-sm text-red-500">{erro}</p>}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={salvando}>{salvando ? "Salvando..." : "Salvar transação"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}