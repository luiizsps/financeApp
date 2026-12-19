import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/datePicker";
import { hoje, parseISOLocal, somarDias } from "@/lib/datas";

interface Props {
  dia: string;
  onChange: (dia: string) => void;
}

export function DiaSeletor({ dia, onChange }: Props) {
  const podeAvancar = dia < hoje();
  const rotulo = parseISOLocal(dia).toLocaleDateString("pt-BR", { weekday: "short", day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="flex items-center gap-1">
      {podeAvancar && (
        <Button variant="ghost" onClick={() => onChange(hoje())}>Hoje</Button>
      )}
      <Button variant="outline" size="icon" onClick={() => onChange(somarDias(dia, -1))} aria-label="Dia anterior">
        <ChevronLeft />
      </Button>
      <div className="w-60">
        <DatePicker value={dia} onChange={onChange} rotulo={rotulo} max={hoje()} />
      </div>
      <Button variant="outline" size="icon" onClick={() => onChange(somarDias(dia, 1))} disabled={!podeAvancar} aria-label="Próximo dia">
        <ChevronRight />
      </Button>
    </div>
  );
}
