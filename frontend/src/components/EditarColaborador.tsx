"use client";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { Colaborador, DIAS, NovoColaborador, Regime } from "@/lib/tipos";
import Modal from "./Modal";
import FormColaborador, { validarBasico } from "./FormColaborador";

export function paraForm(c: Colaborador): NovoColaborador {
  return {
    nome: c.nome, cargo: c.cargo, admissao: c.admissao, desligamento: c.desligamento, anotacao: c.anotacao ?? "",
    regime: c.regime, jornada: c.jornada, folgasFixas: [...c.folgasFixas],
  };
}
const norm = (f: NovoColaborador) => JSON.stringify({
  ...f, nome: f.nome.trim(), anotacao: f.anotacao.trim(), desligamento: f.desligamento || null,
  folgasFixas: [...f.folgasFixas].sort((a, b) => DIAS.indexOf(a) - DIAS.indexOf(b)),
});

// Janela de edição: mesmo formulário do cadastro, já preenchido.
const EXPLICA_OFICIAL = "Colaboradores da base oficial não podem ser excluídos. Para encerrar o vínculo, informe a data de desligamento.";
function IconeLixeira() {
  return (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M3 6h18" /><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /></svg>);
}

export default function EditarColaborador({ colaborador, regimes, onFechar, onSalvo, onOcupado, onExcluido }: {
  colaborador: Colaborador;
  regimes: Regime[];
  onFechar: () => void;
  onSalvo: (novo: Colaborador, afetaEscala: boolean) => void;
  onOcupado: (b: boolean) => void;
  onExcluido: (c: Colaborador) => void;
}) {
  const [inicial] = useState(() => paraForm(colaborador));
  const [f, setF] = useState<NovoColaborador>(inicial);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const alterado = norm(f) !== norm(inicial);

  async function salvar() {
    const c = validarBasico(f, regimes); setCampos(c); setMsg(null);
    if (Object.keys(c).length) return;
    setOcupado(true); onOcupado(true);
    try {
      const corpo = { ...f, nome: f.nome.trim(), desligamento: f.desligamento || null };
      const novo = await api.atualizarColaborador(colaborador.id, corpo);
      const ordem = (x: NovoColaborador) => [...x.folgasFixas].sort().join();
      const afeta = inicial.regime !== corpo.regime || inicial.jornada !== corpo.jornada
        || inicial.admissao !== corpo.admissao || ordem(inicial) !== ordem(corpo);
      onSalvo(novo, afeta);
    } catch (e) {
      if (e instanceof ApiError) { setMsg(e.message); setCampos(e.campos || {}); } else setMsg(String(e));
      setOcupado(false); onOcupado(false);
    }
  }

  const podeExcluir = colaborador.origem === "cadastro"; // "csv" e "oficial" (base oficial) não podem ser excluídos
  const [confirmando, setConfirmando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  const [msgExcluir, setMsgExcluir] = useState<string | null>(null);

  async function excluir() {
    setExcluindo(true); onOcupado(true); setMsgExcluir(null);
    try {
      await api.excluirColaborador(colaborador.id);
      onExcluido(colaborador);
    } catch (e) {
      setMsgExcluir(e instanceof ApiError
        ? (e.status === 409 ? "Colaboradores da base oficial não podem ser excluídos. Para encerrar o vínculo, informe a data de desligamento."
          : e.status === 404 ? "Este colaborador não existe mais. Feche e atualize a lista."
          : e.message)
        : e instanceof Error ? e.message : String(e));
      setExcluindo(false); onOcupado(false);
    }
  }

  return (
    <>
    <Modal titulo={`Editar ${colaborador.nome}`} onFechar={() => { if (!ocupado && !excluindo) onFechar(); }} largo>
      <form className="form-grade" onSubmit={(e) => { e.preventDefault(); if (alterado && !ocupado) salvar(); }} noValidate>
        {msg && <div className="erro-box largo" role="alert">{msg}</div>}
        <FormColaborador valor={f} onChange={setF} regimes={regimes} campos={campos} prefixo="edit" comDesligamento />
        <div className="modal-acoes largo">
          <button type="button" className="btn perigo btn-excluir" disabled={ocupado}
            aria-disabled={!podeExcluir || undefined} aria-describedby={podeExcluir ? undefined : "excluir-ajuda"}
            title={podeExcluir ? undefined : EXPLICA_OFICIAL}
            onClick={() => { if (podeExcluir) { setMsgExcluir(null); setConfirmando(true); } }}>
            <IconeLixeira />Excluir colaborador</button>
          <button type="button" className="btn ghost" onClick={onFechar} disabled={ocupado}>Cancelar</button>
          <button type="submit" className="btn" disabled={!alterado || ocupado} aria-busy={ocupado}
            title={!alterado ? "Nada para salvar" : undefined}>{ocupado ? "Salvando..." : "Salvar"}</button>
        </div>
        {!podeExcluir && <div id="excluir-ajuda" className="ajuda largo">{EXPLICA_OFICIAL}</div>}
        {!alterado && <div className="ajuda largo" role="status">Nada para salvar</div>}
      </form>
    </Modal>
    {confirmando && (
      <Modal titulo="Excluir colaborador" descricaoId="excluir-desc" onFechar={() => { if (!excluindo) setConfirmando(false); }}>
        <p id="excluir-desc">Excluir <strong>{colaborador.nome}</strong>? A pessoa será removida da lista e da escala, e as ausências dela serão apagadas. Esta ação não pode ser desfeita.</p>
        {msgExcluir && <div className="erro-box" role="alert">{msgExcluir}</div>}
        <div className="modal-acoes">
          <button type="button" className="btn ghost" data-autofoco disabled={excluindo} onClick={() => setConfirmando(false)}>Cancelar</button>
          <button type="button" className="btn perigo btn-excluir-def" disabled={excluindo} aria-busy={excluindo} onClick={excluir}>
            {!excluindo && <IconeLixeira />}{excluindo ? "Excluindo..." : "Excluir definitivamente"}</button>
        </div>
      </Modal>
    )}
    </>
  );
}
