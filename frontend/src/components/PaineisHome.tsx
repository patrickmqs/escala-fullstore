"use client";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { useCarregar } from "@/lib/useCarregar";
import { ddmm, diaSemana, intervalo } from "@/lib/datas";
import type { Ausencia, Colaborador, Loja, PontoAtencao, TipoPonto } from "@/lib/tipos";
import { fmtCob } from "@/lib/cobertura";
import Contador from "@/components/Contador";
import { Erro } from "@/components/Estado";

const Ico = ({ children }: { children: ReactNode }) => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>;

const ROTULOS: Record<TipoPonto, string> = {
  cobertura_minima: "Cobertura mínima",
  dias_seguidos: "Dias seguidos",
  folgas_semana: "Folgas na semana",
  domingo_no_mes: "Domingo no mês",
  folga_fixa: "Folga fixa",
  indisponivel: "Indisponível",
  regime_proibido: "Regime proibido",
};
const NOMES_DIA: Record<string, string> = { seg: "segunda", ter: "terça", qua: "quarta", qui: "quinta", sex: "sexta", sab: "sábado", dom: "domingo" };
const dataLonga = (d: string) => `${NOMES_DIA[diaSemana(d)]} ${ddmm(d)}`;

function Esqueleto({ linhas = 3 }: { linhas?: number }) {
  return (
    <div role="status" aria-busy="true" aria-label="Carregando painel" style={{ display: "grid", gap: 12 }}>
      <span className="sr-only">Carregando painel</span>
      <div className="sk" style={{ height: 14, width: "45%" }} />
      {Array.from({ length: linhas }).map((_, i) => <div key={i} className="sk" style={{ height: 34 }} />)}
    </div>
  );
}

function Painel({ id, titulo, icone, children }: { id: string; titulo: string; icone: ReactNode; children: ReactNode }) {
  return (
    <section className="card painel-home" aria-labelledby={id}>
      <div className="painel-cab">
        <div className="card-ico verde" style={{ marginBottom: 0 }}>{icone}</div>
        <h2 id={id}>{titulo}</h2>
      </div>
      {children}
    </section>
  );
}

/* ---------- 1. Saúde da escala ---------- */
type Verif = { dados: PontoAtencao[] | null; erro: string | null; carregando: boolean; recarregar: () => void };

function Saude({ dados, erro, carregando, recarregar }: Verif) {
  const icone = <Ico><path d="M3 12h4l2-6 4 12 2-6h6" /></Ico>;
  return (
    <Painel id="tit-saude" titulo="Saúde da escala" icone={icone}>
      {carregando ? <Esqueleto /> : erro ? <Erro erro={erro} onRetry={recarregar} /> : dados === null ? (
        <div className="vazio-mini">
          <p><strong>Nenhuma escala salva ainda</strong></p>
          <p>Gere e salve a escala para acompanhar os pontos de atenção.</p>
          <Link className="btn" href="/escala">Abrir a escala</Link>
        </div>
      ) : <SaudeDados pontos={dados ?? []} />}
    </Painel>
  );
}

function SaudeDados({ pontos }: { pontos: PontoAtencao[] }) {
  const total = pontos.length;
  const porTipo = (Object.keys(ROTULOS) as TipoPonto[])
    .map((t) => ({ t, n: pontos.filter((p) => p.tipo === t).length })).filter((x) => x.n > 0);
  const grave = total > 5;
  return (
    <div className="saude">
      <div className={`selo-saude ${total === 0 ? "ok" : grave ? "grave" : "aviso"}`} role="status">
        {total === 0
          ? <><Ico><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></Ico><span>Escala em dia</span></>
          : <><Ico><path d="M12 3 2.5 20h19L12 3Z" /><path d="M12 10v4M12 17.5v.01" /></Ico><span>{total} {total === 1 ? "ponto de atenção" : "pontos de atenção"}</span></>}
      </div>
      <div className="saude-total"><span className="num"><Contador valor={total} /></span><span>pontos de atenção no total</span></div>
      {porTipo.length > 0 && (
        <ul className="tipos-lista" aria-label="Pontos por tipo">
          {porTipo.map(({ t, n }) => <li key={t}><span>{ROTULOS[t]}</span><strong><Contador valor={n} /></strong></li>)}
        </ul>
      )}
      <Link className="btn" href="/escala">Resolver na escala</Link>
    </div>
  );
}

/* ---------- 2. Dias abaixo da cobertura ---------- */
function Cobertura({ dados: pontos, erro, carregando, recarregar }: Verif) {
  const dados = pontos && pontos.filter((p) => p.tipo === "cobertura_minima" && p.data)
    .sort((a, b) => (a.data as string).localeCompare(b.data as string));
  const [todos, setTodos] = useState(false);
  const icone = <Ico><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z" /><path d="M12 9v4M12 16v.01" /></Ico>;
  const lista = dados ?? [];
  const vis = todos ? lista : lista.slice(0, 8);
  return (
    <Painel id="tit-cob" titulo="Dias abaixo da cobertura mínima" icone={icone}>
      {carregando ? <Esqueleto /> : erro ? <Erro erro={erro} onRetry={recarregar} /> : dados === null ? (
        <div className="vazio-mini"><p><strong>Nenhuma escala salva ainda</strong></p>
          <Link className="btn" href="/escala">Abrir a escala</Link></div>
      ) : lista.length === 0 ? (
        <p className="positivo" role="status"><Ico><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></Ico> Todos os dias com a cobertura mínima atendida</p>
      ) : (
        <>
          <ul className="lista-home">
            {vis.map((p) => {
              const atual = p.atual ?? 0, min = p.minimo ?? 0;
              const faltam = p.faltam ?? Math.max(0, min - atual);
              const pct = min > 0 ? Math.min(100, Math.round((atual / min) * 100)) : 0;
              return (
                <li key={p.data}>
                  <Link href={`/escala#col-${p.data}`} className="item-link">
                    <span className="item-txt"><strong>{dataLonga(p.data as string)}</strong>: {fmtCob(atual)} de {fmtCob(min)} (faltam {fmtCob(faltam)})</span>
                    <span className="barra-fina" role="progressbar" aria-valuemin={0} aria-valuemax={min} aria-valuenow={atual} aria-valuetext={`${fmtCob(atual)} de ${fmtCob(min)}`} aria-label={`${fmtCob(atual)} de ${fmtCob(min)} de cobertura`}><span style={{ width: `${pct}%` }} /></span>
                  </Link>
                </li>
              );
            })}
          </ul>
          {lista.length > 8 && (
            <button type="button" className="btn ghost" aria-expanded={todos} onClick={() => setTodos((v) => !v)}>
              {todos ? "mostrar menos" : `ver todos (${lista.length})`}
            </button>
          )}
        </>
      )}
    </Painel>
  );
}

/* ---------- 3. Ausências do período ---------- */
interface ItemAus { chave: string; nome: string; motivo: "atestado" | "imprevisto" | "férias"; inicio: string; fim: string; dias: number }

function montar(loja: Loja, colabs: Colaborador[], aus: Ausencia[]): ItemAus[] {
  const { inicio: pi, fim: pf } = loja.periodo;
  const nomes = new Map(colabs.map((c) => [c.id, c.nome]));
  const itens: ItemAus[] = [];
  const add = (chave: string, nome: string, motivo: ItemAus["motivo"], i: string, f: string) => {
    if (f < pi || i > pf) return;
    const ini = i < pi ? pi : i, fim = f > pf ? pf : f;
    itens.push({ chave, nome, motivo, inicio: ini, fim, dias: intervalo(ini, fim).length });
  };
  aus.forEach((a) => add(`a-${a.id}`, nomes.get(a.colaborador) ?? a.colaborador, a.motivo, a.inicio, a.fim));
  colabs.forEach((c) => c.ferias.forEach((f, k) => add(`f-${c.id}-${k}`, c.nome, "férias", f.inicio, f.fim)));
  return itens.sort((a, b) => a.inicio.localeCompare(b.inicio) || a.nome.localeCompare(b.nome));
}

function Ausencias({ loja }: { loja: Loja }) {
  const { dados, erro, carregando, recarregar } = useCarregar(async () => {
    const [aus, colabs] = await Promise.all([api.ausencias(), api.colaboradores()]);
    return montar(loja, colabs, aus);
  }, { aoFoco: true });
  const icone = <Ico><rect x="3" y="4" width="18" height="17" rx="3" /><path d="M3 9h18M8 2v4M16 2v4" /></Ico>;
  return (
    <Painel id="tit-aus" titulo="Ausências do período" icone={icone}>
      {carregando ? <Esqueleto /> : erro ? <Erro erro={erro} onRetry={recarregar} /> : (
        <>
          {(dados ?? []).length === 0 ? (
            <p className="positivo" role="status"><Ico><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></Ico> Nenhuma ausência no período</p>
          ) : (
            <ul className="lista-home">
              {(dados ?? []).map((a) => (
                <li key={a.chave} className="item-aus">
                  <strong>{a.nome}</strong>
                  <span className={`badge ${a.motivo === "férias" ? "roxo" : a.motivo === "atestado" ? "aviso" : "neutro"}`}>{a.motivo}</span>
                  <span className="item-datas">{ddmm(a.inicio)} a {ddmm(a.fim)} · {a.dias} {a.dias === 1 ? "dia" : "dias"}</span>
                </li>
              ))}
            </ul>
          )}
          <Link className="btn ghost" href="/escala?ausencia=1">Lançar ausência</Link>
        </>
      )}
    </Painel>
  );
}

export default function PaineisHome({ loja }: { loja: Loja }) {
  // uma única leitura + verificação alimenta os painéis 1 e 2
  const v = useCarregar(async () => {
    const escala = await api.obterEscala();
    return escala ? api.verificar(escala) : null;
  }, { aoFoco: true });
  return (
    <div className="home-paineis stagger">
      <Saude {...v} />
      <Cobertura {...v} />
      <Ausencias loja={loja} />
    </div>
  );
}
