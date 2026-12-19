import { useState } from "react";
import { GraficoEvolucao } from "@/components/dashboard/graficoEvolucao";
import { DiaSeletor } from "@/components/dashboard/diaSeletor";
import { Painel } from "@/components/dashboard/painel";
import { buscarEvolucaoDiaria } from "@/lib/relatorios";
import { hoje, Periodo } from "@/lib/datas";

export function DashboardDiario({ onExportar }: { onExportar: (periodo: Periodo) => void }) {
  const [dia, setDia] = useState(hoje);

  return (
    <Painel
      titulo="Visão do dia"
      unidade="dia"
      periodo={{ inicio: dia, fim: dia }}
      seletor={<DiaSeletor dia={dia} onChange={setDia} />}
      evolucao={
        <GraficoEvolucao subtitulo="7 dias até o dia selecionado" ate={dia} buscar={(ate) => buscarEvolucaoDiaria(ate, 7)} />
      }
      onExportar={onExportar}
    />
  );
}
