import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { criarTransacao, buscarTaxaPercentual } from "@/lib/db";
import { Categoria, FormaPagamento, Operador } from "@/types/transacao";

function hoje() {
  return new Date().toISOString().split("T")[0];
}

const ESTADO_INICIAL = {
  operador: "" as Operador | "",
  categoria: "" as Categoria | "",
  descricao: "",
  valor_transferido: "",
  forma_pagamento: "" as FormaPagamento | "",
  data: hoje(),
};

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSalvo: () => void;
}

export function TransacaoDialog({ open, onOpenChange, onSalvo }: Props) {
  const [form, setForm] = useState(ESTADO_INICIAL);
  const [taxaPercentual, setTaxaPercentual] = useState<number | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (open) setForm({ ...ESTADO_INICIAL, data: hoje() });
  }, [open]);

  useEffect(() => {
    if (!form.forma_pagamento) {
      setTaxaPercentual(null);
      return;
    }
    buscarTaxaPercentual(form.forma_pagamento as FormaPagamento)
      .then(setTaxaPercentual)
      .catch(() => setTaxaPercentual(null));
  }, [form.forma_pagamento]);

  const valorTransferidoNum = parseFloat(form.valor_transferido) || 0;
  const taxaValor =
    taxaPercentual !== null ? (valorTransferidoNum * taxaPercentual) / 100 : 0;
  const valorFinal = valorTransferidoNum - taxaValor;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);

    if (!form.operador || !form.categoria || !form.forma_pagamento) {
      setErro("Preencha operador, categoria e forma de pagamento.");
      return;
    }
    if (valorTransferidoNum <= 0) {
      setErro("Informe um valor transferido válido.");
      return;
    }
    if (!form.data) {
      setErro("Informe a data da transação.");
      return;
    }

    setSalvando(true);
    try {
      await criarTransacao({
        operador: form.operador as Operador,
        categoria: form.categoria as Categoria,
        descricao: form.descricao,
        valor_transferido: valorTransferidoNum,
        forma_pagamento: form.forma_pagamento as FormaPagamento,
        data: form.data,
      });
      onSalvo();
      onOpenChange(false);
    } catch (err) {
      setErro("Não foi possível salvar a transação. Tente novamente.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl bg-white text-neutral-900">
        <DialogHeader>
          <DialogTitle className="text-neutral-900">Nova transação</DialogTitle>
          <DialogDescription className="text-neutral-500">
            Registre uma entrada, saída ou valor guardado.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-neutral-700">Operador</Label>
              <Select
                value={form.operador}
                onValueChange={(v) => setForm((p) => ({ ...p, operador: v as Operador }))}
              >
                <SelectTrigger className="bg-white border-neutral-300">
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NEI">Gilnei</SelectItem>
                  <SelectItem value="ZE">Augusto</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-neutral-700">Categoria</Label>
              <Select
                value={form.categoria}
                onValueChange={(v) => setForm((p) => ({ ...p, categoria: v as Categoria }))}
              >
                <SelectTrigger className="bg-white border-neutral-300">
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="entrada">Entrada</SelectItem>
                  <SelectItem value="saida">Saída</SelectItem>
                  <SelectItem value="poupanca">Poupança</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-neutral-700">Descrição</Label>
            <Textarea
              className="bg-white border-neutral-300"
              value={form.descricao}
              onChange={(e) => setForm((p) => ({ ...p, descricao: e.target.value }))}
              placeholder="Opcional — ex: venda de produto X"
              rows={2}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-neutral-700">Valor transferido</Label>
              <Input
                className="bg-white border-neutral-300"
                type="number"
                step="0.01"
                min="0"
                placeholder="0,00"
                value={form.valor_transferido}
                onChange={(e) => setForm((p) => ({ ...p, valor_transferido: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-neutral-700">Data da transação</Label>
              <Input
                className="bg-white border-neutral-300"
                type="date"
                value={form.data}
                onChange={(e) => setForm((p) => ({ ...p, data: e.target.value }))}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-neutral-700">Forma de pagamento</Label>
            <Select
              value={form.forma_pagamento}
              onValueChange={(v) => setForm((p) => ({ ...p, forma_pagamento: v as FormaPagamento }))}
            >
              <SelectTrigger className="bg-white border-neutral-300">
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="credito">Crédito</SelectItem>
                <SelectItem value="debito">Débito</SelectItem>
                <SelectItem value="pix">Pix</SelectItem>
                <SelectItem value="dinheiro">Dinheiro</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {form.forma_pagamento && (
            <div className="rounded-md border border-neutral-200 bg-neutral-50 p-3 text-sm space-y-1">
              <div className="flex justify-between text-neutral-500">
                <span>Taxa aplicada ({taxaPercentual ?? "..."}%)</span>
                <span>R$ {taxaValor.toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-medium text-neutral-900">
                <span>Valor final</span>
                <span>R$ {valorFinal.toFixed(2)}</span>
              </div>
            </div>
          )}

          {erro && <p className="text-sm text-red-600">{erro}</p>}

          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              className="border-neutral-300"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={salvando} className="bg-neutral-900 text-white hover:bg-neutral-800">
              {salvando ? "Salvando..." : "Salvar transação"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}