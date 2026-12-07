"use client";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { Ausencia, Colaborador, Escala, RespCobrir, Travas } from "@/lib/tipos";
import { ddmm } from "@/lib/datas";

interface Props {
  colaboradores: Colaborador[]; ausencias: Ausencia[]; escala: Escala; travas: Travas;
  onMudou: (a: Ausencia[]) => void;
  onCobertura: (r: RespCobrir | null) => void;
  onAplicar: (e: Escala) => void;
  cobertura: RespCobrir | null;
}

export default function Ausencias({ colaboradores, ausencias, escala, travas, onMudou, onCobertura, onAplicar, cobertura }: Props) {
  const [f, setF] = useState({ colaborador: "", inicio: "", fim: "", motivo: "atestado" as "atestado" | "imprevisto", observacao: "" });
  const [msg, setMsg] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [verMud, setVerMud] = useState(false);
  const nome = (id: string) => colaboradores.find((c) => c.id === id)?.nome ?? id;

  async function calcular() {
    onCobertura(await api.cobrir(escala, travas)); setVerMud(false);
  }
  async function registrar(e: React.FormEvent) {
    e.preventDefault(); setMsg(null); setAviso(null);
    if (!f.colaborador || !f.inicio || !f.fim) return setMsg("Informe colaborador, data inicial e data final.");
    if (f.inicio > f.fim) return setMsg("A data inicial não pode ser depois da final.");
    setOcupado(true);
    try {
      const r = await api.criarAusencia({ ...f, observacao: f.observacao || undefined });
      if (r.aviso === "fora_do_periodo") setAviso("Ausência fora do período da escala: guardada, mas não altera a escala.");
      onMudou(await api.ausencias());
      await calcular();
    } catch (er) { setMsg(er instanceof ApiError ? er.message : String(er)); } finally { setOcupado(false); }
  }
  async function remover(id: string) {
    setOcupado(true);
    try { await api.removerAusencia(id); onMudou(await api.ausencias()); onCobertura(null); } catch (er) { setMsg((er as Error).message); } finally { setOcupado(false); }
  }

  const abaixo = cobertura?.impacto.filter((i) => i.tipo === "cobertura_minima") ?? [];
  const mud = cobertura?.sugestao.mudancas ?? [];

  return (
    <section className="card" aria-label="Ausências">
      <h2>Ausências (atestados e imprevistos)</h2>
      <form onSubmit={registrar} noValidate>
        <div className="campo"><label htmlFor="au-c">Colaborador</label>
          <select id="au-c" value={f.colaborador} onChange={(e) => setF({ ...f, colaborador: e.target.value })}>
            <option value="">Selecione...</option>{colaboradores.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></div>
        <div className="linha">
          <div><label htmlFor="au-i">De</label><input id="au-i" type="date" value={f.inicio} onChange={(e) => setF({ ...f, inicio: e.target.value })} /></div>
          <div><label htmlFor="au-f">Até</label><input id="au-f" type="date" value={f.fim} onChange={(e) => setF({ ...f, fim: e.target.value })} /></div>
        </div>
        <div className="campo"><label htmlFor="au-m">Motivo</label>
          <select id="au-m" value={f.motivo} onChange={(e) => setF({ ...f, motivo: e.target.value as "atestado" | "imprevisto" })}>
            <option value="atestado">Atestado</option><option value="imprevisto">Imprevisto</option></select></div>
        <div className="campo"><label htmlFor="au-o">Observação</label><input id="au-o" value={f.observacao} onChange={(e) => setF({ ...f, observacao: e.target.value })} /></div>
        {msg && <div className="erro" role="alert">{msg}</div>}
        {aviso && <div className="alerta-box">{aviso}</div>}
        <button className="btn" type="submit" disabled={ocupado}>Registrar ausência</button>
      </form>

      <h3 style={{ fontSize: 14 }}>Registradas ({ausencias.length})</h3>
      {ausencias.length === 0 && <p>Nenhuma ausência.</p>}
      <ul className="lista">
        {ausencias.map((a) => (
          <li key={a.id}>{nome(a.colaborador)}: {ddmm(a.inicio)} a {ddmm(a.fim)} ({a.motivo}){a.observacao ? ` — ${a.observacao}` : ""}{" "}
            <button type="button" className="link" disabled={ocupado} onClick={() => remover(a.id)} aria-label={`Remover ausência de ${nome(a.colaborador)}`}>remover</button></li>
        ))}
      </ul>
      {ausencias.length > 0 && <button className="btn sec" type="button" onClick={calcular}>Recalcular cobertura</button>}

      {cobertura && (
        <div style={{ marginTop: 12 }}>
          <h3 style={{ fontSize: 14 }}>Dias abaixo da cobertura ({abaixo.length})</h3>
          {abaixo.length === 0 ? <p>✔ Nenhum dia abaixo do mínimo.</p> : (
            <ul className="lista">{abaixo.map((i, k) => <li key={k}>⚠ {ddmm(i.data)}: {i.atual}/{i.minimo} (faltam {i.faltam})</li>)}</ul>)}
          {cobertura.inviavel && (
            <div className="alerta-box" role="alert"><strong>⚠ Não há cobertura completa possível.</strong>
              <ul className="lista">{cobertura.avisos.map((a, k) => <li key={k}>{a.mensagem || a.codigo}{a.data ? ` (${ddmm(a.data)})` : ""}</li>)}</ul></div>)}
          <button className="btn" type="button" onClick={() => setVerMud(true)} disabled={mud.length === 0}>Sugerir cobertura</button>
          {verMud && (
            <div className="card" style={{ marginTop: 8 }}>
              <strong>Mudanças propostas ({mud.length})</strong>
              <ul className="lista">{mud.map((m, k) => <li key={k}>{ddmm(m.data)} · {nome(m.colaborador)}: {m.de} → {m.para}</li>)}</ul>
              <div className="linha">
                <button className="btn" type="button" onClick={() => { onAplicar(cobertura.sugestao.escala); onCobertura(null); setVerMud(false); }}>Aplicar</button>
                <button className="btn sec" type="button" onClick={() => setVerMud(false)}>Ignorar</button>
              </div>
              <small>Aplicar muda só a grade; use Salvar escala para gravar.</small>
            </div>)}
        </div>
      )}
    </section>
  );
}
