import { Bar, BarChart, CartesianGrid, XAxis, YAxis, ReferenceLine } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent } from "@/components/ui/chart";
import { buscarSaldoPorOperador } from "@/lib/relatorios";
import { useConsulta } from "@/lib/consulta";
import { Periodo } from "@/lib/datas";
import { LABEL_OPERADOR } from "@/lib/rotulos";

const chartConfig: ChartConfig = {
  entradas: { label: "Entradas", color: "#22c55e" },
  saidas: { label: "Saídas", color: "#ef4444" },
  transferencias: { label: "Transferências", color: "#8b5cf6" },
  saldo: { label: "Saldo", color: "#3b82f6" },
};

interface Props {
  periodo: Periodo;
}

export function GraficoSaldoPorOperador({ periodo }: Props) {
  const { dados, erro } = useConsulta(() => buscarSaldoPorOperador(periodo), [periodo.inicio, periodo.fim]);
  const nomeados = (dados ?? []).map((d) => ({ ...d, nome: LABEL_OPERADOR[d.operador] }));
  const temTransferencia = nomeados.some((d) => d.transferencias !== 0);

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="text-base font-medium">Saldo por operador</CardTitle>
        <p className="text-xs text-neutral-500">{temTransferencia ? "O saldo inclui transferências entre contas" : "Entradas, saídas e saldo no período"}</p>
      </CardHeader>
      <CardContent>
        {erro ? (
          <p className="text-sm text-neutral-400 py-16 text-center">Não foi possível carregar os dados.</p>
        ) : (
          <ChartContainer config={chartConfig} className="max-h-[260px] w-full">
            <BarChart data={nomeados}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="nome" interval={0} tickFormatter={(nome: string) => (nome === LABEL_OPERADOR.ESTABELECIMENTO ? "Estab." : nome)} tickLine={false} axisLine={false} fontSize={12} />
              <YAxis tickLine={false} axisLine={false} fontSize={12} width={40} />
              <ReferenceLine y={0} stroke="var(--border)" />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent className="flex-wrap gap-y-1" />} />
              <Bar dataKey="entradas" fill="var(--color-entradas)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="saidas" fill="var(--color-saidas)" radius={[4, 4, 0, 0]} />
              {temTransferencia && <Bar dataKey="transferencias" fill="var(--color-transferencias)" radius={[4, 4, 0, 0]} />}
              <Bar dataKey="saldo" fill="var(--color-saldo)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}