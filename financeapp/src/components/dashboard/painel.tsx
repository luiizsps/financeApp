import { ReactNode } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { KpiCards } from "@/components/dashboard/kpiCards";
import { GraficoPorFormaPagamento } from "@/components/dashboard/graficoPorFormaPagamento";
import { GraficoSaldoPorOperador } from "@/components/dashboard/graficoSaldoPorOperador";
import { Periodo } from "@/lib/datas";

interface Props {
  titulo: string;
  unidade: "dia" | "mês";
  periodo: Periodo;
  seletor: ReactNode;
  evolucao: ReactNode;
  onExportar: (periodo: Periodo) => void;
}

/** Estrutura comum às visões diária e mensal. */
export function Painel({ titulo, unidade, periodo, seletor, evolucao, onExportar }: Props) {
  return (
    <main className="max-w-6xl mx-auto px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-xl font-semibold text-neutral-900">{titulo}</h1>
        <div className="flex items-center gap-2">
          {seletor}
          <Button variant="outline" onClick={() => onExportar(periodo)}>
            <Upload /> Exportar {unidade}
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <GraficoPorFormaPagamento categoria="entrada" titulo="Vendas por forma de pagamento" periodo={periodo} />
        <GraficoPorFormaPagamento categoria="saida" titulo="Despesas por forma de pagamento" periodo={periodo} />
        <KpiCards periodo={periodo} unidade={unidade} />
        <div className="md:col-span-2">{evolucao}</div>
        <GraficoSaldoPorOperador periodo={periodo} />
      </div>
    </main>
  );
}
