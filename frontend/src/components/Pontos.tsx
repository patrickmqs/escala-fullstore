"use client";
import { useState } from "react";
import { Colaborador, PontoAtencao, SugestaoCorrecao, TipoPonto } from "@/lib/tipos";
import { chavePonto } from "@/lib/useEscala";
import { ddmm } from "@/lib/datas";

const ROTULO: Record<TipoPonto, string> = {
  folgas_semana: "Folgas da semana fora do regime", dias_seguidos: "Mais de 5 dias seguidos",
  domingo_no_mes: "Nenhum domingo de folga no mês", cobertura_minima: "Cobertura abaixo do mínimo",
  indisponivel: "Escalado sem estar disponível", folga_fixa: "Folga fixa violada", regime_proibido: "Regime proibido",
};

const VERMELHO: TipoPonto[] = ["cobertura_minima", "indisponivel", "folga_fixa", "regime_proibido"];

export function irPara(p: PontoAtencao) {
  const alvo = (p.colaborador && p.data && document.getElementById(`cel-${p.colaborador}-${p.data}`)) ||
    (p.data && document.getElementById(`col-${p.data}`));
  if (alvo) { alvo.scrollIntoView({ block: "center", inline: "center", behavior: "smooth" }); (alvo as HTMLElement).focus?.(); }
}

const ROT_ESTADO: Record<string, string> = { trabalha: "Trabalha", folga: "Folga", ausente: "Ausente" };

export default function Pontos({ pontos, colaboradores, verificando, erro, sugestoes, sugestaoErro, onAceitar, onEditar }: {
  pontos: PontoAtencao[]; colaboradores: Colaborador[]; verificando: boolean; erro: string | null;
  sugestoes?: Map<string, SugestaoCorrecao>; sugestaoErro?: boolean;
  onAceitar?: (s: SugestaoCorrecao) => void; onEditar?: (s: SugestaoCorrecao) => void;
}) {
  const [recusadas, setRecusadas] = useState<Set<string>>(new Set());
  const alternarRecusa = (k: string) => setRecusadas((r) => { const n = new Set(r); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const nome = (id: string | null) => colaboradores.find((c) => c.id === id)?.nome ?? id;
  const comSug = !!sugestoes;
  const grupos = new Map<TipoPonto, PontoAtencao[]>();
  pontos.forEach((p) => grupos.set(p.tipo, [...(grupos.get(p.tipo) || []), p]));
  return (
    <aside className="card pontos" aria-label="Pontos de atenção" aria-live="polite">
      <h2>Pontos de atenção ({pontos.length}){verificando ? " · verificando..." : ""}</h2>
      {erro && <p className="erro" role="alert">Não foi possível verificar: {erro}</p>}
      {pontos.length === 0 && !erro && <div className="vazio-ok"><span aria-hidden>✔</span> Nenhum ponto de atenção.</div>}
      {[...grupos.entries()].map(([tipo, lista]) => (
        <section key={tipo} className={`grupo-ponto ${VERMELHO.includes(tipo) ? "vermelho" : "ambar"}`}>
          <h3><span aria-hidden>{VERMELHO.includes(tipo) ? "⛔" : "⚠"}</span> {ROTULO[tipo] ?? tipo}<span className="qtd">{lista.length}</span></h3>
          <ul className={comSug ? "sem-marcador" : undefined}>
            {lista.map((p, i) => {
              const k = chavePonto(p); const sg = sugestoes?.get(k); const rec = recusadas.has(k);
              return (
                <li key={`${k}-${i}`} className={comSug ? "ponto-card" : undefined}>
                  <button type="button" className="link" onClick={() => irPara(p)}>
                    {p.data ? ddmm(p.data) : "Mês"}{p.colaborador ? ` · ${nome(p.colaborador)}` : ""}
                  </button>
                  {p.mensagem ? ` — ${p.mensagem}` : ""}
                  {comSug && !sg && <div className="sug-box sem"><small>{sugestaoErro ? "Sugestão indisponível no momento." : "Sem sugestão automática."}</small></div>}
                  {sg && rec && (
                    <div className="sug-box sem"><small>Sugestão recusada.</small>{" "}
                      <button type="button" className="link" onClick={() => alternarRecusa(k)}>Ver de novo</button></div>
                  )}
                  {sg && !rec && (
                    <div className="sug-box">
                      <strong>Sugestão: {sg.titulo}</strong>
                      <p>{sg.explicacao}</p>
                      {sg.mudancas.length > 0 && (
                        <ul className="mudancas" aria-label="Mudanças propostas">
                          {sg.mudancas.map((m, j) => (
                            <li key={j}>{ddmm(m.data)} · {nome(m.colaborador)}: <span className="de">{ROT_ESTADO[m.de] ?? m.de}</span> → <span className="para">{ROT_ESTADO[m.para] ?? m.para}</span></li>
                          ))}
                        </ul>
                      )}
                      {(sg.inviavel || sg.avisos.length > 0) && (
                        <div className="alerta-box" role="note">
                          {sg.inviavel && <strong>Não há solução completa possível. </strong>}
                          {sg.avisos.map((a, j) => <div key={j}>{a.mensagem || a.codigo}{a.data ? ` (${ddmm(a.data)})` : ""}</div>)}
                        </div>
                      )}
                      <div className="linha" style={{ marginBottom: 0 }}>
                        <button type="button" className="btn" disabled={sg.mudancas.length === 0} onClick={() => onAceitar?.(sg)}>Aceitar</button>
                        <button type="button" className="btn ghost" onClick={() => alternarRecusa(k)}>Recusar</button>
                        <button type="button" className="btn ghost" onClick={() => onEditar?.(sg)}>Editar</button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </aside>
  );
}
