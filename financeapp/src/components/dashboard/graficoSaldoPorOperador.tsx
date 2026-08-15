import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis, ReferenceLine } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent } from "@/components/ui/chart";
import { buscarSaldoPorOperador, SaldoPorOperador } from "@/lib/relatorios";

const LABEL_OPERADOR: Record<string, string> = { NEI: "Nei", ZE: "Zé" };

const chartConfig: ChartConfig = {
  entradas: { label: "Entradas", color: "#22c55e" },
  saidas: { label: "Saídas", color: "#ef4444" },
  saldo: { label: "Saldo", color: "#3b82f6" },
};

interface Props {
  mes: string;
}

export function GraficoSaldoPorOperador({ mes }: Props) {
  const [dados, setDados] = useState<SaldoPorOperador[]>([]);

  useEffect(() => {
    buscarSaldoPorOperador(mes).then(setDados);
  }, [mes]);

  const nomeados = dados.map((d) => ({ ...d, nome: LABEL_OPERADOR[d.operador] || d.operador }));

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="text-base font-medium">Saldo por operador</CardTitle>
        <p className="text-xs text-neutral-500">Entradas, saídas e saldo no período</p>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="max-h-[260px] w-full">
          <BarChart data={nomeados}>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis dataKey="nome" tickLine={false} axisLine={false} fontSize={12} />
            <YAxis tickLine={false} axisLine={false} fontSize={12} width={40} />
            <ReferenceLine y={0} stroke="var(--border)" />
            <ChartTooltip content={<ChartTooltipContent />} />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar dataKey="entradas" fill="var(--color-entradas)" radius={[4, 4, 0, 0]} />
            <Bar dataKey="saidas" fill="var(--color-saidas)" radius={[4, 4, 0, 0]} />
            <Bar dataKey="saldo" fill="var(--color-saldo)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}