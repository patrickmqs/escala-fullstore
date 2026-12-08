import {
  Ausencia, Colaborador, Escala, ErroApi, Loja, NovaAusencia, NovoColaborador,
  PontoAtencao, Regime, RespCobrir, RespCorrigir, RespSugerir, Travas,
} from "./tipos";
import * as mocks from "./mocks";

const MOCK = process.env.NEXT_PUBLIC_USE_MOCK === "1";

export class ApiError extends Error {
  status: number; erro: string; campos?: Record<string, string>;
  constructor(status: number, e: Partial<ErroApi>) {
    super(e.mensagem || e.erro || `Erro ${status}`);
    this.status = status; this.erro = e.erro || "erro"; this.campos = e.campos;
  }
}

async function req<T>(caminho: string, init?: RequestInit): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`/api${caminho}`, {
      ...init,
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
    });
  } catch {
    throw new ApiError(0, { erro: "api_fora", mensagem: "Não foi possível falar com o servidor. Ele está ligado?" });
  }
  if (r.status === 204) return undefined as T;
  const texto = await r.text();
  let corpo: unknown = null;
  try { corpo = texto ? JSON.parse(texto) : null; } catch { /* não é JSON */ }
  if (!r.ok) throw new ApiError(r.status, (corpo as ErroApi) || { mensagem: `Erro ${r.status}` });
  return corpo as T;
}
const post = <T,>(c: string, b: unknown) => req<T>(c, { method: "POST", body: JSON.stringify(b) });
const put = <T,>(c: string, b: unknown) => req<T>(c, { method: "PUT", body: JSON.stringify(b) });

export const api = {
  loja: (): Promise<Loja> => (MOCK ? mocks.loja() : req("/loja")),
  regimes: (): Promise<Regime[]> => (MOCK ? mocks.regimes() : req("/regimes")),
  colaboradores: (): Promise<Colaborador[]> => (MOCK ? mocks.colaboradores() : req("/colaboradores")),
  criarColaborador: (c: NovoColaborador): Promise<Colaborador> =>
    MOCK ? mocks.criarColaborador(c) : post("/colaboradores", c),
  atualizarColaborador: (id: string, c: NovoColaborador): Promise<Colaborador> =>
    MOCK ? mocks.atualizarColaborador(id, c) : put(`/colaboradores/${id}`, c),
  // 204 sem corpo (req já trata); 409 colaborador_oficial e 404 viram ApiError
  excluirColaborador: (id: string): Promise<void> =>
    MOCK ? mocks.excluirColaborador(id) : req<void>(`/colaboradores/${encodeURIComponent(id)}`, { method: "DELETE" }),
  verificar: (escala: Escala): Promise<PontoAtencao[]> =>
    MOCK ? mocks.verificar(escala) : post("/escala/verificar", { escala }),
  sugerir: (b: { colaboradorNovo?: string; base?: Escala; travas?: Travas; reescreverTudo?: boolean }): Promise<RespSugerir> =>
    MOCK ? mocks.sugerir(b) : post("/escala/sugerir", b),
  obterEscala: (): Promise<Escala | null> =>
    MOCK ? mocks.obterEscala() : req<Escala>("/escala").catch((e) => {
      if (e instanceof ApiError && e.status === 404) return null;
      throw e;
    }),
  salvarEscala: (e: Escala): Promise<{ salvo: boolean; pontos: PontoAtencao[] }> =>
    MOCK ? mocks.salvarEscala(e) : put("/escala", e),
  ausencias: (): Promise<Ausencia[]> => (MOCK ? mocks.ausencias() : req("/ausencias")),
  criarAusencia: (a: NovaAusencia): Promise<{ ausencia: Ausencia; aviso: string | null }> =>
    MOCK ? mocks.criarAusencia(a) : post("/ausencias", a),
  removerAusencia: (id: string): Promise<void> =>
    MOCK ? mocks.removerAusencia(id) : req(`/ausencias/${id}`, { method: "DELETE" }),
  cobrir: (escala: Escala, travas: Travas): Promise<RespCobrir> =>
    MOCK ? mocks.cobrir(escala, travas) : post("/escala/cobrir", { escala, travas }),
  // 404 (backend ainda sem o endpoint) vira lista vazia: o ponto aparece sem sugestão.
  corrigir: (escala: Escala, travas: Travas): Promise<RespCorrigir> =>
    MOCK ? mocks.corrigir(escala, travas) : post<RespCorrigir>("/escala/corrigir", { escala, travas }).catch((e) => {
      if (e instanceof ApiError && (e.status === 404 || e.status === 501)) return { sugestoes: [] };
      throw e;
    }),
};
