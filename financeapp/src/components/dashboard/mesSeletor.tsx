import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { mesAtual } from "@/lib/relatorios";

const NOMES_MES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

function somarMeses(mesAno: string, delta: number): string {
  const [ano, mes] = mesAno.split("-").map(Number);
  const d = new Date(ano, mes - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function formatarMesAno(mesAno: string): string {
  const [ano, mes] = mesAno.split("-").map(Number);
  return `${NOMES_MES[mes - 1]} de ${ano}`;
}

interface Props {
  mes: string;
  onChange: (mes: string) => void;
}

export function MesSeletor({ mes, onChange }: Props) {
  const podeAvancar = mes < mesAtual();

  return (
    <div className="flex items-center gap-1">
      <Button variant="outline" size="icon" onClick={() => onChange(somarMeses(mes, -1))} aria-label="Mês anterior">
        <ChevronLeft className="h-4 w-4" />
      </Button>
      <span className="text-sm font-medium text-neutral-900 min-w-[140px] text-center">
        {formatarMesAno(mes)}
      </span>
      <Button variant="outline" size="icon" onClick={() => onChange(somarMeses(mes, 1))} disabled={!podeAvancar} aria-label="Próximo mês">
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
}