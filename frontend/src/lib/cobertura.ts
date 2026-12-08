// Só apresentação: a regra e o veredito de cobertura continuam sendo da API (/verificar).
import type { Colaborador, Loja } from "./tipos";

/** Formata em pt-BR: no máximo 1 casa decimal, sem zeros desnecessários (4,5 / 5). */
export function fmtCob(n: number): string {
  return (Math.round(n * 10) / 10).toLocaleString("pt-BR", { maximumFractionDigits: 1, minimumFractionDigits: 0 });
}

/** Peso de uma pessoa na cobertura, conforme as regras da loja. */
export function pesoCobertura(c: Colaborador, loja: Loja): number {
  if (c.cargo === "gerente" && loja.contaGerente === false) return 0;
  return c.jornada === "meio" ? loja.pesoMeioPeriodo ?? 1 : 1;
}

/** Soma ponderada da cobertura de um dia. Ids desconhecidos valem 1. */
export function somaCobertura(ids: string[] | undefined, colabs: Colaborador[], loja: Loja): number {
  const mapa = new Map(colabs.map((c) => [c.id, c]));
  return (ids ?? []).reduce((t, id) => { const c = mapa.get(id); return t + (c ? pesoCobertura(c, loja) : 1); }, 0);
}
