import { useState } from "react";
import { KpiCards } from "@/components/dashboard/kpiCards";
import { GraficoPorFormaPagamento } from "@/components/dashboard/graficoPorFormaPagamento";
import { GraficoEvolucaoMensal } from "@/components/dashboard/graficoEvolucaoMensal";
import { GraficoSaldoPorOperador } from "@/components/dashboard/graficoSaldoPorOperador";
import { MesSeletor } from "@/components/dashboard/mesSeletor";
import { mesAtual } from "@/lib/relatorios";

export function Dashboard() {
  const [mesSelecionado, setMesSelecionado] = useState(mesAtual());

  return (
    <main className="max-w-6xl mx-auto px-6 py-8">
      <div className="flex items-center justify-between gap-4 mb-6">
        <h2 className="text-xl font-medium text-neutral-900">Visão geral</h2>
        <MesSeletor mes={mesSelecionado} onChange={setMesSelecionado} />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <GraficoPorFormaPagamento categoria="entrada" titulo="Vendas por forma de pagamento" mes={mesSelecionado} />
        <GraficoPorFormaPagamento categoria="saida" titulo="Despesas por forma de pagamento" mes={mesSelecionado} />
        <KpiCards mes={mesSelecionado} />

        <div className="md:col-span-2">
          <GraficoEvolucaoMensal mesReferencia={mesSelecionado} />
        </div>
        <GraficoSaldoPorOperador mes={mesSelecionado} />
      </div>
    </main>
  );
}