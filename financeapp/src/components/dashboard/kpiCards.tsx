import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buscarResumoMensal, ResumoMensal } from "@/lib/relatorios";

function formatarMoeda(v: number) {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

interface Props {
  mes: string;
}

export function KpiCards({ mes }: Props) {
  const [resumo, setResumo] = useState<ResumoMensal | null>(null);

  useEffect(() => {
    buscarResumoMensal(mes).then(setResumo);
  }, [mes]);

  const itens: { titulo: string; valor?: number; destaque?: boolean }[] = [
    { titulo: "Saldo do mês", valor: resumo?.saldo, destaque: true },
    { titulo: "Vendas do mês", valor: resumo?.vendas },
    { titulo: "Despesas do mês", valor: resumo?.despesas },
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
              {resumo ? formatarMoeda(item.valor ?? 0) : "..."}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}