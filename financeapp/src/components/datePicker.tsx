import { useState } from "react";
import { ptBR } from "date-fns/locale/pt-BR";
import { Calendar as CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  parseISOLocal,
  formatarISO,
  formatarExibicao,
} from "@/lib/datas";

interface Props {
  value: string;
  onChange: (data: string) => void;
  /** Substitui a data curta no botão. */
  rotulo?: string;
  /** Última data selecionável. */
  max?: string;
}

export function DatePicker({ value, onChange, rotulo, max }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            className="w-full justify-start font-normal"
          >
            <CalendarIcon className="mr-2 h-4 w-4" />
            {rotulo ?? (value ? formatarExibicao(value) : "Selecione a data")}
          </Button>
        }
      />

      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          locale={ptBR}
          defaultMonth={value ? parseISOLocal(value) : undefined}
          disabled={max ? { after: parseISOLocal(max) } : undefined}
          selected={value ? parseISOLocal(value) : undefined}
          onSelect={(d) => {
            if (d) {
              onChange(formatarISO(d));
              setOpen(false);
            }
          }}
        />
      </PopoverContent>
    </Popover>
  );
}