// Mocks mínimos para desenvolver a UI sem backend (NEXT_PUBLIC_USE_MOCK=1).
import { Ausencia, Colaborador, Dia, Escala, Loja, NovaAusencia, NovoColaborador, PontoAtencao, Regime, RespCobrir, RespCorrigir, RespSugerir, Travas } from "./tipos";
import { diaSemana, intervalo } from "./datas";

const L: Loja = {
  id: "L004", nome: "Aurora Shopping Centro", cidade: "São Paulo", uf: "SP", gerente: "Diego", abreDomingo: true,
  periodo: { inicio: "2027-03-01", fim: "2027-03-28" },
  coberturaMinima: { seg: 2, ter: 2, qua: 2, qui: 2, sex: 3, sab: 3, dom: 3 },
  contaGerente: true, pesoMeioPeriodo: 0.5,
};
const nomes = ["Diego", "Sabrina", "Kaique", "Marcelo", "Renata"];
let cols: Colaborador[] = nomes.map((n, i) => ({
  id: `C00${31 + i}`, nome: n, cargo: i === 0 ? "gerente" : "vendedor", admissao: "2024-01-10", desligamento: null,
  anotacao: "", regime: "5x2", jornada: "integral", folgasFixas: [], origem: "csv",
  ferias: n === "Marcelo" ? [{ inicio: "2027-03-08", fim: "2027-03-14" }] : [],
}));
cols.push({
  id: "C0036", nome: "Otávio", cargo: "vendedor", admissao: "2024-01-10", desligamento: null,
  anotacao: "", regime: "4x3", jornada: "meio", folgasFixas: [], origem: "oficial", ferias: [],
});
let aus: Ausencia[] = [];
let salva: Escala | null = null;
const esp = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 80));

export const loja = () => esp(L);
export const regimes = () => esp<Regime[]>([{ id: "5x2", rotulo: "5x2", trabalho: 5, folga: 2 }, { id: "4x3", rotulo: "4x3", trabalho: 4, folga: 3 }, { id: "3x4", rotulo: "3x4", trabalho: 3, folga: 4 }, { id: "2x5", rotulo: "2x5", trabalho: 2, folga: 5 }, { id: "1x6", rotulo: "1x6", trabalho: 1, folga: 6 }]);
export const colaboradores = () => esp(cols);
export const criarColaborador = (c: NovoColaborador) => {
  const n: Colaborador = { ...c, id: `C9${String(cols.length).padStart(3, "0")}`, origem: "cadastro", ferias: [] };
  cols = [...cols, n]; return esp(n);
};
export const atualizarColaborador = (id: string, c: NovoColaborador) => {
  cols = cols.map((x) => (x.id === id ? { ...x, ...c } : x)); return esp(cols.find((x) => x.id === id)!);
};
export const excluirColaborador = async (id: string): Promise<void> => {
  const c = cols.find((x) => x.id === id);
  await esp(null);
  if (!c) throw new Error("Colaborador não encontrado.");
  if (c.origem !== "cadastro") throw new Error("Colaboradores da base oficial não podem ser excluídos.");
  cols = cols.filter((x) => x.id !== id);
  aus = aus.filter((a) => a.colaborador !== id);
};
export const verificar =(e: Escala) => {
  const p: PontoAtencao[] = [];
  for (const d of intervalo(e.inicio, e.fim)) {
    const n = (e.trabalham[d] || []).length, m = L.coberturaMinima[diaSemana(d)];
    if (n < m) p.push({ tipo: "cobertura_minima", data: d, colaborador: null, mensagem: `Cobertura ${n}/${m}` });
  }
  return esp(p);
};
export const sugerir = (b: { colaboradorNovo?: string; base?: Escala; travas?: Travas }): Promise<RespSugerir> => {
  const dias = intervalo(L.periodo.inicio, L.periodo.fim);
  const t: Record<string, string[]> = {};
  dias.forEach((d, i) => {
    t[d] = cols.filter((c, j) => {
      const trava = b.travas?.[c.id]?.[d];
      if (trava) return trava === "trabalho";
      if (c.folgasFixas.includes(diaSemana(d) as Dia)) return false;
      return (i + j) % 7 < 5;
    }).map((c) => c.id);
  });
  return esp({ escala: { loja: "L004", inicio: L.periodo.inicio, fim: L.periodo.fim, trabalham: t }, pontos: [], inviavel: false, avisos: [] });
};
export const obterEscala = () => esp(salva);
export const salvarEscala = (e: Escala) => { salva = e; return verificar(e).then((pontos) => ({ salvo: true, pontos })); };
export const ausencias = () => esp(aus);
export const criarAusencia = (a: NovaAusencia) => {
  const n: Ausencia = { ...a, id: `AU${String(aus.length + 1).padStart(3, "0")}` }; aus = [...aus, n]; return esp({ ausencia: n, aviso: null });
};
export const removerAusencia = (id: string) => { aus = aus.filter((a) => a.id !== id); return esp(undefined as void); };
export const cobrir = (e: Escala, _t: Travas): Promise<RespCobrir> => {
  const mud = aus.flatMap((a) => intervalo(a.inicio, a.fim).filter((d) => (e.trabalham[d] || []).includes(a.colaborador))
    .map((d) => ({ colaborador: a.colaborador, data: d, de: "trabalha", para: "ausente" })));
  const t = { ...e.trabalham };
  mud.forEach((m) => { t[m.data] = t[m.data].filter((x) => x !== m.colaborador); });
  return esp({ impacto: mud.map((m) => ({ data: m.data, tipo: "indisponivel", colaborador: m.colaborador })), candidatos: [],
    sugestao: { escala: { ...e, trabalham: t }, pontos: [], mudancas: mud }, inviavel: false, avisos: [] });
};
export const corrigir = (e: Escala, _t: Travas): Promise<RespCorrigir> => {
  const sugestoes: RespCorrigir["sugestoes"] = [];
  for (const d of intervalo(e.inicio, e.fim)) {
    const n = (e.trabalham[d] || []).length, m = L.coberturaMinima[diaSemana(d)];
    if (n >= m) continue;
    const ponto: PontoAtencao = { tipo: "cobertura_minima", data: d, colaborador: null, mensagem: `Cobertura ${n}/${m}` };
    const livre = cols.find((c) => !(e.trabalham[d] || []).includes(c.id)
      && !aus.some((a) => a.colaborador === c.id && d >= a.inicio && d <= a.fim)
      && !c.ferias.some((f) => d >= f.inicio && d <= f.fim));
    sugestoes.push(livre
      ? { id: `S-${d}`, ponto, titulo: "Chamar alguém da folga", explicacao: `${livre.nome} está de folga e pode cobrir.`,
          mudancas: [{ colaborador: livre.id, data: d, de: "folga", para: "trabalha" }], inviavel: false, avisos: [] }
      : { id: `S-${d}`, ponto, titulo: "Sem ninguém disponível", explicacao: "Nenhum colaborador livre neste dia.",
          mudancas: [], inviavel: true, avisos: [{ codigo: "sem_candidato", mensagem: "Ninguém disponível para cobrir.", data: d }] });
  }
  return esp({ sugestoes });
};
