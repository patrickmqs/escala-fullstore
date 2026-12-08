"use client";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { Ausencia, Colaborador, Loja } from "@/lib/tipos";
import { ddmm } from "@/lib/datas";
import Modal from "./Modal";

interface Props {
  loja: Loja; colaboradores: Colaborador[]; ausencias: Ausencia[];
  // Quem chama aplica na escala, salva e recarrega do servidor; devolve o resultado para exibir aqui.
  onRegistrada: (a: Ausencia) => Promise<Resultado | void>;
  onRemovida: (id: string) => Promise<Resultado | void>;
  onFechar: () => void;
}
export interface Resultado { tipo: "ok" | "erro"; texto: string }
type Motivo = "atestado" | "imprevisto";

export default function AusenciasModal({ loja, colaboradores, ausencias, onRegistrada, onRemovida, onFechar }: Props) {
  const { inicio: pIni, fim: pFim } = loja.periodo;
  const [f, setF] = useState({ colaborador: "", inicio: "", fim: "", motivo: "atestado" as Motivo, observacao: "" });
  const [erros, setErros] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const nome = (id: string) => colaboradores.find((c) => c.id === id)?.nome ?? id;
  const ajuda = `Período da escala: ${ddmm(pIni)} a ${ddmm(pFim)}`;

  function validar() {
    const e: Record<string, string> = {};
    if (!f.colaborador) e.colaborador = "Selecione o colaborador.";
    if (!f.inicio) e.inicio = "Informe a data inicial.";
    else if (f.inicio < pIni || f.inicio > pFim) e.inicio = `Use uma data dentro do período (${ddmm(pIni)} a ${ddmm(pFim)}).`;
    if (!f.fim) e.fim = "Informe a data final.";
    else if (f.fim < pIni || f.fim > pFim) e.fim = `Use uma data dentro do período (${ddmm(pIni)} a ${ddmm(pFim)}).`;
    else if (f.inicio && f.inicio > f.fim) e.fim = "A data final não pode ser antes da inicial.";
    return e;
  }

  async function registrar(ev: React.FormEvent) {
    ev.preventDefault(); setMsg(null); setOk(null);
    const e = validar(); setErros(e);
    if (Object.keys(e).length) return;
    setOcupado(true);
    try {
      const r = await api.criarAusencia({ ...f, observacao: f.observacao.trim() || undefined });
      const res = await onRegistrada(r.ausencia);
      if (res?.tipo === "erro") setMsg(res.texto);
      else setOk(res?.texto ?? `Ausência de ${nome(f.colaborador)} registrada. A escala já foi atualizada.`);
      setF({ ...f, colaborador: "", inicio: "", fim: "", observacao: "" });
    } catch (er) {
      if (er instanceof ApiError) { setMsg(er.message); setErros(er.campos || {}); } else setMsg(String(er));
    } finally { setOcupado(false); }
  }
  async function remover(id: string) {
    setOcupado(true); setMsg(null); setOk(null);
    try {
      await api.removerAusencia(id);
      const res = await onRemovida(id);
      if (res?.tipo === "erro") setMsg(res.texto); else if (res) setOk(res.texto);
    } catch (er) { setMsg((er as Error).message); } finally { setOcupado(false); }
  }

  return (
    <Modal titulo="Lançar ausência" onFechar={onFechar} largo>
      <form onSubmit={registrar} noValidate>
        <div className="campo"><label htmlFor="au-c">Colaborador</label>
          <select id="au-c" data-autofoco value={f.colaborador} aria-invalid={!!erros.colaborador} onChange={(e) => setF({ ...f, colaborador: e.target.value })}>
            <option value="">Selecione...</option>{colaboradores.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
          {erros.colaborador && <div className="erro">{erros.colaborador}</div>}</div>
        <div className="linha" style={{ alignItems: "flex-start", marginBottom: 4 }}>
          <div className="campo"><label htmlFor="au-i">De</label>
            <input id="au-i" type="date" min={pIni} max={pFim} value={f.inicio} aria-invalid={!!erros.inicio} aria-describedby="au-ajuda"
              onChange={(e) => setF({ ...f, inicio: e.target.value })} />
            {erros.inicio && <div className="erro">{erros.inicio}</div>}</div>
          <div className="campo"><label htmlFor="au-f">Até</label>
            <input id="au-f" type="date" min={f.inicio || pIni} max={pFim} value={f.fim} aria-invalid={!!erros.fim} aria-describedby="au-ajuda"
              onChange={(e) => setF({ ...f, fim: e.target.value })} />
            {erros.fim && <div className="erro">{erros.fim}</div>}</div>
        </div>
        <p id="au-ajuda" className="ajuda">{ajuda}</p>
        <div className="campo"><label htmlFor="au-m">Motivo</label>
          <select id="au-m" value={f.motivo} onChange={(e) => setF({ ...f, motivo: e.target.value as Motivo })}>
            <option value="atestado">Atestado</option><option value="imprevisto">Imprevisto</option></select></div>
        <div className="campo"><label htmlFor="au-o">Observação</label><input id="au-o" value={f.observacao} onChange={(e) => setF({ ...f, observacao: e.target.value })} /></div>
        {msg && <div className="erro-box" role="alert">{msg}</div>}
        {ok && <div className="ok-box" role="status">{ok}</div>}
        <button className="btn" type="submit" disabled={ocupado} aria-busy={ocupado}>Registrar ausência</button>
      </form>

      <h3 style={{ fontSize: 15, marginTop: 20 }}>Ausências cadastradas ({ausencias.length})</h3>
      {ausencias.length === 0 && <p>Nenhuma ausência.</p>}
      <ul className="lista lista-aus">
        {ausencias.map((a) => (
          <li key={a.id}>
            <span>{nome(a.colaborador)}: {ddmm(a.inicio)} a {ddmm(a.fim)} ({a.motivo}){a.observacao ? ` — ${a.observacao}` : ""}</span>
            <button type="button" className="btn ghost" disabled={ocupado} onClick={() => remover(a.id)} aria-label={`Remover ausência de ${nome(a.colaborador)}, ${ddmm(a.inicio)} a ${ddmm(a.fim)}`}>Remover</button>
          </li>
        ))}
      </ul>
      {ausencias.length > 0 && <small>Ao remover uma ausência, a pessoa volta aos dias do período em que trabalhava na escala salva (exceto dias cobertos por outra ausência dela), e a escala é salva. Fora do modo edição o salvamento é automático.</small>}
    </Modal>
  );
}
