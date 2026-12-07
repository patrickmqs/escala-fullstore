import { Dia, DIAS } from "./tipos";

export function parse(d: string): Date {
  const [a, m, dd] = d.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, dd));
}
export function iso(dt: Date): string { return dt.toISOString().slice(0, 10); }
export function intervalo(inicio: string, fim: string): string[] {
  const r: string[] = [];
  for (let t = parse(inicio); iso(t) <= fim; t = new Date(t.getTime() + 86400000)) r.push(iso(t));
  return r;
}
export function diaSemana(d: string): Dia { return DIAS[(parse(d).getUTCDay() + 6) % 7]; }
export function ddmm(d: string): string { return `${d.slice(8, 10)}/${d.slice(5, 7)}`; }
export function ddmmaaaa(d: string): string { return `${ddmm(d)}/${d.slice(0, 4)}`; }
