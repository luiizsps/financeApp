export function hoje(): string {
  return formatarISO(new Date());
}

export function formatarISO(d: Date): string {
  const ano = d.getFullYear();
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

export function parseISOLocal(data: string): Date {
  const [ano, mes, dia] = data.split("-").map(Number);
  return new Date(ano, mes - 1, dia);
}

export function formatarExibicao(data: string): string {
  const [ano, mes, dia] = data.split("-");
  return `${dia}/${mes}/${ano}`;
}

/** Intervalo de datas ISO (YYYY-MM-DD), com as duas pontas incluídas. */
export interface Periodo {
  inicio: string;
  fim: string;
}

export function somarDias(data: string, dias: number): string {
  const d = parseISOLocal(data);
  d.setDate(d.getDate() + dias);
  return formatarISO(d);
}

/** Quantidade de dias do período, contando as duas pontas. */
export function diasNoPeriodo({ inicio, fim }: Periodo): number {
  return Math.round((parseISOLocal(fim).getTime() - parseISOLocal(inicio).getTime()) / 86_400_000) + 1;
}

export function mesAtual(): string {
  return hoje().slice(0, 7);
}

export function somarMeses(mesAno: string, delta: number): string {
  const [ano, mes] = mesAno.split("-").map(Number);
  return formatarISO(new Date(ano, mes - 1 + delta, 1)).slice(0, 7);
}

export function periodoDoMes(mesAno: string): Periodo {
  const [ano, mes] = mesAno.split("-").map(Number);
  return { inicio: `${mesAno}-01`, fim: formatarISO(new Date(ano, mes, 0)) };
}
