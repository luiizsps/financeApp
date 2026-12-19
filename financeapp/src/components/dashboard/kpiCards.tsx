import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buscarResumo } from "@/lib/relatorios";
import { useConsulta } from "@/lib/consulta";
import { Periodo } from "@/lib/datas";
import { formatarMoeda } from "@/lib/rotulos";

interface Props {
  periodo: Periodo;
  /** Completa os títulos: "Saldo do dia", `Saldo do ${unidade}`. */
  unidade: "dia" | "mês";
}

export function KpiCards({ periodo, unidade }: Props) {
  const { dados: resumo, erro } = useConsulta(() => buscarResumo(periodo), [periodo.inicio, periodo.fim]);

  const itens: { titulo: string; valor?: number; destaque?: boolean }[] = [
    { titulo: `Saldo do ${unidade}`, valor: resumo?.saldo, destaque: true },
    { titulo: `Vendas do ${unidade}`, valor: resumo?.vendas },
    { titulo: `Despesas do ${unidade}`, valor: resumo?.despesas },
  ];

  return (
    <div className="flex flex-col gap-4 h-full">
      {itens.map((item) => (
        <Card key={item.titulo} className="flex-1">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-normal text-neutral-500">{item.titulo}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className={`text-2xl font-semibold ${item.destaque && (resumo?.saldo ?? 0) < 0 ? "text-red-600" : "text-neutral-900"}`}>
              {resumo ? formatarMoeda(item.valor ?? 0) : erro ? "—" : "..."}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}