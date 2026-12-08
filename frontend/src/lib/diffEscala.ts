import { Colaborador, Escala } from "./tipos";

// Apresentação apenas: compara duas escalas para mostrar o que mudou em OUTROS colaboradores.
export type EstadoDia = "trabalha" | "folga";
export interface MudancaDia { data: string; de: EstadoDia; para: EstadoDia }
export interface AlteracaoColab { id: string; nome: string; mudancas: MudancaDia[] }
export interface DiffOutros { porColaborador: AlteracaoColab[]; total: number; pessoas: number }

function datasDe(a: Escala, b: Escala): string[] {
  return Array.from(new Set([...Object.keys(a.trabalham), ...Object.keys(b.trabalham)])).sort();
}

export function diffOutros(base: Escala | null | undefined, nova: Escala, alvoId: string, colabs: Colaborador[]): DiffOutros {
  if (!base) return { porColaborador: [], total: 0, pessoas: 0 };
  const mapa = new Map<string, MudancaDia[]>();
  for (const data of datasDe(base, nova)) {
    const antes = new Set(base.trabalham[data] || []);
    const depois = new Set(nova.trabalham[data] || []);
    for (const id of new Set([...antes, ...depois])) {
      if (id === alvoId) continue;
      const a = antes.has(id), d = depois.has(id);
      if (a === d) continue;
      const l = mapa.get(id) ?? [];
      l.push({ data, de: a ? "trabalha" : "folga", para: d ? "trabalha" : "folga" });
      mapa.set(id, l);
    }
  }
  const nomes = new Map(colabs.map((c) => [c.id, c.nome]));
  const porColaborador = Array.from(mapa, ([id, mudancas]) => ({ id, nome: nomes.get(id) ?? id, mudancas }))
    .sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR"));
  return { porColaborador, total: porColaborador.reduce((s, c) => s + c.mudancas.length, 0), pessoas: porColaborador.length };
}

// "Não aceitar": parte da base e troca só a linha do colaborador alvo pela da sugestão.
export function mesclarSoAlvo(base: Escala, nova: Escala, alvoId: string): Escala {
  const trabalham: Record<string, string[]> = {};
  for (const data of datasDe(base, nova)) {
    const resto = (base.trabalham[data] || []).filter((x) => x !== alvoId);
    trabalham[data] = (nova.trabalham[data] || []).includes(alvoId) ? [...resto, alvoId] : resto;
  }
  return { ...base, trabalham };
}
