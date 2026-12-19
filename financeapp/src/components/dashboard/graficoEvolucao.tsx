import { Line, LineChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent } from "@/components/ui/chart";
import { PontoEvolucao } from "@/lib/relatorios";
import { useConsulta } from "@/lib/consulta";

const chartConfig: ChartConfig = {
  vendas: { label: "Vendas", color: "#22c55e" },
  despesas: { label: "Despesas", color: "#ef4444" },
  lucro: { label: "Lucro", color: "#3b82f6" },
};

const NOMES_MES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

/** "2026-12-18" → "18/12"; "2026-12" → "Dez/26". */
function formatarChave(chave: string) {
  const [ano, mes, dia] = chave.split("-");
  return dia ? `${dia}/${mes}` : `${NOMES_MES[Number(mes) - 1]}/${ano.slice(2)}`;
}

interface Props {
  subtitulo: string;
  /** Último dia ou mês exibido; a consulta é refeita quando muda. */
  ate: string;
  buscar: (ate: string) => Promise<PontoEvolucao[]>;
}

export function GraficoEvolucao({ subtitulo, ate, buscar }: Props) {
  const { dados, erro } = useConsulta(() => buscar(ate), [ate]);
  const temMovimento = dados?.some((d) => d.vendas || d.despesas);

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="text-base font-medium">Vendas, despesas e lucro</CardTitle>
        <p className="text-xs text-neutral-500">{subtitulo}</p>
      </CardHeader>
      <CardContent>
        {!dados || !temMovimento ? (
          <p className="text-sm text-neutral-400 py-16 text-center">{erro ? "Não foi possível carregar os dados." : dados ? "Sem movimento nesse intervalo." : "Carregando..."}</p>
        ) : (
          <ChartContainer config={chartConfig} className="max-h-[260px] w-full">
            <LineChart data={dados} margin={{ left: 12, right: 12 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="chave" tickFormatter={formatarChave} tickLine={false} axisLine={false} fontSize={12} />
              <YAxis tickLine={false} axisLine={false} fontSize={12} width={40} />
              <ChartTooltip content={<ChartTooltipContent labelFormatter={(label) => typeof label === "string" ? formatarChave(label) : String(label ?? "")} />} />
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