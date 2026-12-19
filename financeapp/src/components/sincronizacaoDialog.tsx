import { useEffect, useState } from "react";
import { Download, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DatePicker } from "@/components/datePicker";
import { useConsulta } from "@/lib/consulta";
import { Periodo } from "@/lib/datas";
import {
  contarTransacoes, erroDoPeriodo, exportarPeriodo, importarArquivo, MAX_DIAS_EXPORTACAO, ResultadoImportacao,
} from "@/lib/sincronizacao";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  periodo: Periodo;
  onPeriodoChange: (periodo: Periodo) => void;
}

function descreverResultado({ novas, atualizadas, excluidas }: ResultadoImportacao): string {
  if (novas + atualizadas + excluidas === 0) return "Importação concluída: este dispositivo já estava atualizado.";
  return `Importação concluída. Novas: ${novas} · Atualizadas: ${atualizadas} · Excluídas: ${excluidas}`;
}

export function SincronizacaoDialog({ open, onOpenChange, periodo, onPeriodoChange }: Props) {
  const [ocupado, setOcupado] = useState(false);
  const [mensagem, setMensagem] = useState<{ texto: string; erro: boolean } | null>(null);
  const erroPeriodo = erroDoPeriodo(periodo);
  const { dados: total } = useConsulta(() => contarTransacoes(periodo), [periodo.inicio, periodo.fim]);

  useEffect(() => {
    if (open) setMensagem(null);
  }, [open]);

  /** `acao` retorna a mensagem de sucesso, ou `null` se o usuário cancelar. */
  async function executar(acao: () => Promise<string | null>) {
    setOcupado(true);
    setMensagem(null);
    try {
      const texto = await acao();
      if (texto) setMensagem({ texto, erro: false });
    } catch (e) {
      setMensagem({ texto: e instanceof Error ? e.message : String(e), erro: true });
    } finally {
      setOcupado(false);
    }
  }

  const exportar = () =>
    executar(async () => {
      const caminho = await exportarPeriodo(periodo);
      return caminho && `Arquivo salvo em ${caminho}`;
    });

  const importar = () =>
    executar(async () => {
      const resultado = await importarArquivo();
      return resultado && descreverResultado(resultado);
    });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Importar / Exportar</DialogTitle>
          <DialogDescription>
            Exporte um período aqui e importe o arquivo no outro dispositivo para manter os dois iguais.
          </DialogDescription>
        </DialogHeader>

        <section className="rounded-lg border p-4 space-y-4">
          <h3 className="font-medium">Exportar</h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>De</Label>
              <DatePicker value={periodo.inicio} onChange={(inicio) => onPeriodoChange({ ...periodo, inicio })} />
            </div>
            <div className="space-y-2">
              <Label>Até</Label>
              <DatePicker value={periodo.fim} onChange={(fim) => onPeriodoChange({ ...periodo, fim })} />
            </div>
          </div>
          <div className="flex items-center justify-between gap-4">
            <p className={`text-xs ${erroPeriodo ? "text-red-600" : "text-muted-foreground"}`}>
              {erroPeriodo ?? `${total ?? "..."} ${total === 1 ? "transação" : "transações"} no período · máximo de ${MAX_DIAS_EXPORTACAO} dias`}
            </p>
            <Button onClick={exportar} disabled={ocupado || !!erroPeriodo}>
              <Upload /> Exportar
            </Button>
          </div>
        </section>

        <section className="rounded-lg border p-4 space-y-4">
          <h3 className="font-medium">Importar</h3>
          <div className="flex items-center justify-between gap-4">
            <p className="text-xs text-muted-foreground">
              Nada é duplicado. Se uma transação mudou nos dois dispositivos, vale a alteração mais recente.
            </p>
            <Button variant="outline" onClick={importar} disabled={ocupado}>
              <Download /> Escolher arquivo
            </Button>
          </div>
        </section>

        {mensagem && (
          <p
            role="status"
            className={`rounded-lg px-3 py-2 text-sm break-words min-w-0 ${mensagem.erro ? "bg-red-50 text-red-700" : "bg-green-50 text-green-800"}`}
          >
            {mensagem.texto}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
