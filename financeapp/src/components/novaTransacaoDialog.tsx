import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { criarTransacao, atualizarTransacao, buscarTaxaPercentual } from "@/lib/db";
import { Bandeira, Categoria, FormaPagamento, Operador, Transacao } from "@/types/transacao";
import { DatePicker } from "@/components/datePicker";
import { hoje } from "@/lib/datas";

const ESTADO_INICIAL = {
  operador: "" as Operador | "",
  categoria: "" as Categoria | "",
  descricao: "",
  valor_transferido: "",
  forma_pagamento: "" as FormaPagamento | "",
  bandeira: "" as Bandeira | "",
  parcelas: 1,
  data: hoje(),
};

function maxParcelas(bandeira: Bandeira | ""): number {
  return bandeira === "visa" || bandeira === "mastercard" ? 21 : 12;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transacaoEditando?: Transacao | null;
  onSalvo: () => void;
}

export function NovaTransacaoDialog({ open, onOpenChange, transacaoEditando, onSalvo }: Props) {
  const [form, setForm] = useState(ESTADO_INICIAL);
  const [taxaPercentual, setTaxaPercentual] = useState<number | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const editando = !!transacaoEditando;

  const precisaBandeira = form.forma_pagamento === "credito" || form.forma_pagamento === "debito";
  const ehCredito = form.forma_pagamento === "credito";

  useEffect(() => {
    if (!open) return;
    if (transacaoEditando) {
      setForm({
        operador: transacaoEditando.operador,
        categoria: transacaoEditando.categoria,
        descricao: transacaoEditando.descricao || "",
        valor_transferido: String(transacaoEditando.valor_transferido),
        forma_pagamento: transacaoEditando.forma_pagamento,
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
    if (precisaBandeira && !form.bandeira) { setTaxaPercentual(null); return; }
    const parcelas = ehCredito ? form.parcelas : 1;
    buscarTaxaPercentual(form.forma_pagamento as FormaPagamento, parcelas, (form.bandeira || undefined) as Bandeira | undefined)
      .then(setTaxaPercentual)
      .catch(() => setTaxaPercentual(null));
  }, [form.forma_pagamento, form.bandeira, form.parcelas]);

  const valorTransferidoNum = parseFloat(form.valor_transferido) || 0;
  const taxaValor = taxaPercentual !== null ? (valorTransferidoNum * taxaPercentual) / 100 : 0;
  const valorFinal = valorTransferidoNum - taxaValor;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);

    if (!form.operador || !form.categoria || !form.forma_pagamento) {
      setErro("Preencha operador, categoria e forma de pagamento."); return;
    }
    if (precisaBandeira && !form.bandeira) {
      setErro("Selecione a bandeira do cartão."); return;
    }
    if (valorTransferidoNum <= 0) { setErro("Valor transferido inválido."); return; }
    if (!form.data) { setErro("Informe a data da transação."); return; }

    const payload = {
      operador: form.operador as Operador,
      categoria: form.categoria as Categoria,
      descricao: form.descricao,
      valor_transferido: valorTransferidoNum,
      forma_pagamento: form.forma_pagamento as FormaPagamento,
      bandeira: (form.bandeira || undefined) as Bandeira | undefined,
      parcelas: ehCredito ? form.parcelas : undefined,
      data: form.data,
    };

    setSalvando(true);
    try {
      if (editando && transacaoEditando) await atualizarTransacao(transacaoEditando.id, payload);
      else await criarTransacao(payload);
      onSalvo();
      onOpenChange(false);
    } catch (err) {
      setErro("Erro ao salvar transação: " + String(err));
    } finally {
      setSalvando(false);
    }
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
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Operador</Label>
              <Select value={form.operador} onValueChange={(v) => setForm((p) => ({ ...p, operador: v as Operador }))}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="NEI">Nei</SelectItem>
                  <SelectItem value="ZE">Zé</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Categoria</Label>
              <Select value={form.categoria} onValueChange={(v) => setForm((p) => ({ ...p, categoria: v as Categoria }))}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="entrada">Entrada</SelectItem>
                  <SelectItem value="saida">Saída</SelectItem>
                  <SelectItem value="poupanca">Poupança</SelectItem>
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
                value={form.forma_pagamento}
                onValueChange={(v) => setForm((p) => ({ ...p, forma_pagamento: v as FormaPagamento, bandeira: "", parcelas: 1 }))}
              >
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="credito">Crédito</SelectItem>
                  <SelectItem value="debito">Débito</SelectItem>
                  <SelectItem value="pix">Pix</SelectItem>
                  <SelectItem value="dinheiro">Dinheiro</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {precisaBandeira && (
            <div className={ehCredito ? "grid grid-cols-2 gap-4" : ""}>
              <div className="space-y-2">
                <Label>Bandeira do cartão</Label>
                <Select value={form.bandeira} onValueChange={(v) => {
                  const novoMax = maxParcelas(v as Bandeira);
                  setForm((p) => ({ ...p, bandeira: v as Bandeira, parcelas: Math.min(p.parcelas, novoMax) }));
                }}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="visa">Visa</SelectItem>
                    <SelectItem value="mastercard">Mastercard</SelectItem>
                    <SelectItem value="elo">Elo</SelectItem>
                    <SelectItem value="amex">American Express</SelectItem>
                    <SelectItem value="outra">Outra</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {ehCredito && (
                <div className="space-y-2">
                  <Label>Parcelas</Label>
                  <Select value={String(form.parcelas)} onValueChange={(v) => setForm((p) => ({ ...p, parcelas: Number(v) }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: maxParcelas(form.bandeira) }, (_, i) => i + 1).map((n) => (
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

          {form.forma_pagamento && (!precisaBandeira || form.bandeira) && (
            <div className="rounded-md bg-neutral-50 border border-neutral-200 p-3 text-sm space-y-1">
              <div className="flex justify-between text-neutral-500">
                <span>Taxa ({taxaPercentual ?? "..."}%)</span>
                <span>R$ {taxaValor.toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-medium text-neutral-900">
                <span>Valor final</span>
                <span>R$ {valorFinal.toFixed(2)}</span>
              </div>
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