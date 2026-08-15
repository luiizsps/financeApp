import { useEffect, useState } from "react";
import { Pie, PieChart, Cell } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent } from "@/components/ui/chart";
import { buscarTotalPorFormaPagamento } from "@/lib/relatorios";
import { Categoria, FormaPagamento } from "@/types/transacao";

const CORES: Record<FormaPagamento, string> = { credito: "#3b82f6", debito: "#8b5cf6", pix: "#14b8a6", dinheiro: "#f59e0b" };

const chartConfig: ChartConfig = {
  total: { label: "Total" },
  credito: { label: "Crédito", color: CORES.credito },
  debito: { label: "Débito", color: CORES.debito },
  pix: { label: "Pix", color: CORES.pix },
  dinheiro: { label: "Dinheiro", color: CORES.dinheiro },
};

interface Props {
  categoria: Categoria;
  titulo: string;
  mes: string;
}

export function GraficoPorFormaPagamento({ categoria, titulo, mes }: Props) {
  const [dados, setDados] = useState<{ forma: FormaPagamento; total: number }[]>([]);

  useEffect(() => {
    buscarTotalPorFormaPagamento(categoria, mes).then((linhas) =>
      setDados(linhas.map((l) => ({ forma: l.forma_pagamento, total: l.total })))
    );
  }, [categoria, mes]);

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="text-base font-medium">{titulo}</CardTitle>
      </CardHeader>
      <CardContent>
        {dados.length === 0 ? (
          <p className="text-sm text-neutral-400 py-12 text-center">Sem dados no período.</p>
        ) : (
          <ChartContainer config={chartConfig} className="mx-auto aspect-square max-h-[240px]">
            <PieChart>
              <ChartTooltip content={<ChartTooltipContent hideLabel />} />
              <Pie data={dados} dataKey="total" nameKey="forma" innerRadius={55} outerRadius={85} strokeWidth={2}>
                {dados.map((d) => (
                  <Cell key={d.forma} fill={CORES[d.forma]} />
                ))}
              </Pie>
              <ChartLegend content={<ChartLegendContent nameKey="forma" />} />
            </PieChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}