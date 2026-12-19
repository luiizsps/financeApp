import { useState } from "react";
import { GraficoEvolucao } from "@/components/dashboard/graficoEvolucao";
import { MesSeletor } from "@/components/dashboard/mesSeletor";
import { Painel } from "@/components/dashboard/painel";
import { buscarEvolucaoMensal } from "@/lib/relatorios";
import { mesAtual, Periodo, periodoDoMes } from "@/lib/datas";

export function DashboardMensal({ onExportar }: { onExportar: (periodo: Periodo) => void }) {
  const [mes, setMes] = useState(mesAtual);

  return (
    <Painel
      titulo="Visão do mês"
      unidade="mês"
      periodo={periodoDoMes(mes)}
      seletor={<MesSeletor mes={mes} onChange={setMes} />}
      evolucao={
        <GraficoEvolucao subtitulo="6 meses até o mês selecionado" ate={mes} buscar={(ate) => buscarEvolucaoMensal(ate, 6)} />
      }
      onExportar={onExportar}
    />
  );
}
