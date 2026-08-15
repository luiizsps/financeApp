import { useEffect, useState } from "react";
import { Line, LineChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent } from "@/components/ui/chart";
import { buscarEvolucaoMensal, EvolucaoMensal } from "@/lib/relatorios";

const chartConfig: ChartConfig = {
  vendas: { label: "Vendas", color: "#22c55e" },
  despesas: { label: "Despesas", color: "#ef4444" },
  lucro: { label: "Lucro", color: "#3b82f6" },
};

function formatarMes(mes: string) {
  const [ano, m] = mes.split("-");
  const nomes = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
  return `${nomes[parseInt(m) - 1]}/${ano.slice(2)}`;
}

interface Props {
  mesReferencia: string;
}

export function GraficoEvolucaoMensal({ mesReferencia }: Props) {
  const [dados, setDados] = useState<EvolucaoMensal[]>([]);

  useEffect(() => {
    buscarEvolucaoMensal(mesReferencia, 6).then(setDados);
  }, [mesReferencia]);

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="text-base font-medium">Vendas, despesas e lucro</CardTitle>
        <p className="text-xs text-neutral-500">6 meses até o período selecionado</p>
      </CardHeader>
      <CardContent>
        {dados.length === 0 ? (
          <p className="text-sm text-neutral-400 py-16 text-center">Sem dados suficientes ainda.</p>
        ) : (
          <ChartContainer config={chartConfig} className="max-h-[260px] w-full">
            <LineChart data={dados} margin={{ left: 12, right: 12 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="mes" tickFormatter={formatarMes} tickLine={false} axisLine={false} fontSize={12} />
              <YAxis tickLine={false} axisLine={false} fontSize={12} width={40} />
              <ChartTooltip content={<ChartTooltipContent labelFormatter={(label) => typeof label === "string" ? formatarMes(label) : String(label ?? "")} />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Line type="monotone" dataKey="vendas" stroke="var(--color-vendas)" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="despesas" stroke="var(--color-despesas)" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="lucro" stroke="var(--color-lucro)" strokeWidth={2} dot={false} strokeDasharray="4 4" />
            </LineChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}