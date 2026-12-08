"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { useCarregar } from "@/lib/useCarregar";
import { ddmm } from "@/lib/datas";
import { Carregando, Erro, Vazio } from "@/components/Estado";
import { Colaborador } from "@/lib/tipos";
import EditarColaborador from "@/components/EditarColaborador";
import Modal from "@/components/Modal";
import { useDecisaoAlteracoes } from "@/components/AlteracoesOutros";
import { diffOutros, mesclarSoAlvo } from "@/lib/diffEscala";

function IconeLapis() {
  return (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>);
}

function status(c: Colaborador): string {
  const p: string[] = [];
  c.ferias.forEach((f) => p.push(`Férias ${ddmm(f.inicio)} a ${ddmm(f.fim)}`));
  if (c.admissao > "2027-03-01") p.push(`Admissão ${ddmm(c.admissao)}`);
  if (c.desligamento) p.push(`Desligamento ${ddmm(c.desligamento)}`);
  return p.join("; ") || "Ativo";
}

export default function Lista() {
  const { dados, erro, carregando, recarregar, revalidar, setDados } = useCarregar(api.colaboradores, { aoFoco: true });
  const reg = useCarregar(api.regimes);
  const [editando, setEditando] = useState<Colaborador | null>(null);
  const [gravando, setGravando] = useState(false);
  const [destaque, setDestaque] = useState<string | null>(null);
  const [saindo, setSaindo] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [sugerirPara, setSugerirPara] = useState<Colaborador | null>(null);
  const [sugOcupado, setSugOcupado] = useState(false);
  const [sugMsg, setSugMsg] = useState<{ tipo: "ok" | "alerta" | "erro"; texto: string; itens?: string[] } | null>(null);
  const { pedir, modal: modalDecisao, pendente: decisaoPendente } = useDecisaoAlteracoes();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function avisar(t: string) {
    setAviso(t); if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { setAviso(null); setDestaque(null); }, 4000);
  }
  function salvo(novo: Colaborador, afetaEscala: boolean) {
    setDados((ds) => (ds ? ds.map((x) => (x.id === novo.id ? novo : x)) : ds));
    setDestaque(novo.id); setGravando(false); setEditando(null);
    avisar("Colaborador atualizado");
    void revalidar();
    if (afetaEscala) { setSugMsg(null); setSugerirPara(novo); }
  }
  function excluido(c: Colaborador) {
    setGravando(false); setEditando(null); setDestaque(null);
    setSaindo(c.id); avisar("Colaborador excluído");
    // devolve o foco a um elemento que existe (o lápis da linha some)
    requestAnimationFrame(() => document.getElementById("btn-novo-colaborador")?.focus());
    setTimeout(() => {
      setDados((ds) => (ds ? ds.filter((x) => x.id !== c.id) : ds));
      setSaindo((s) => (s === c.id ? null : s));
      void revalidar();
    }, 380);
  }
  async function sugerirLinha() {
    if (!sugerirPara) return;
    setSugOcupado(true); setSugMsg(null);
    try {
      const atual = await api.obterEscala();
      if (!atual) { setSugMsg({ tipo: "alerta", texto: "Ainda não há escala salva. Monte a escala primeiro; a edição do colaborador já está gravada." }); return; }
      const r = await api.sugerir({ colaboradorNovo: sugerirPara.id, base: atual, travas: {} });
      let aGravar = r.escala; let manteve = false;
      const diff = diffOutros(atual, r.escala, sugerirPara.id, dados ?? []);
      if (diff.total > 0) {
        const d = await pedir(diff, sugerirPara.nome);
        if (d === "cancelar") {
          setSugMsg({ tipo: "alerta", texto: "Nada foi alterado na escala. Você pode sugerir de novo quando quiser; a edição do colaborador continua salva." });
          return;
        }
        if (d === "recusar") { aGravar = mesclarSoAlvo(atual, r.escala, sugerirPara.id); manteve = true; }
      }
      await api.salvarEscala(aGravar);
      if (manteve) {
        setSugMsg({ tipo: "alerta", texto: `Linha de ${sugerirPara.nome} atualizada e salva; as linhas dos outros foram mantidas.`, itens: ["Podem existir pontos de atenção pendentes (por exemplo, cobertura mínima). Confira na tela de Escala."] });
        return;
      }
      const itens = r.avisos.map((a) => a.mensagem || a.codigo);
      setSugMsg(r.inviavel || itens.length
        ? { tipo: "alerta", texto: `Linha de ${sugerirPara.nome} atualizada e salva, com ressalvas.`, itens }
        : { tipo: "ok", texto: `Linha de ${sugerirPara.nome} sugerida de novo e salva na escala.` });
    } catch (e) {
      setSugMsg({ tipo: "erro", texto: `Não foi possível ajustar a escala (${e instanceof ApiError || e instanceof Error ? e.message : "erro"}). A edição do colaborador continua salva.` });
    } finally { setSugOcupado(false); void revalidar(); }
  }
  return (
    <>
      <div className="barra-tit"><h1>Colaboradores</h1>
        <Link id="btn-novo-colaborador" className="btn" href="/colaboradores/novo">+ Novo colaborador</Link></div>
      {carregando && <Carregando tipo="tabela" />}
      {erro && <Erro erro={erro} onRetry={recarregar} />}
      {dados && dados.length === 0 && <Vazio titulo="Nenhum colaborador cadastrado" texto="Cadastre o primeiro colaborador para montar a escala."><Link className="btn" href="/colaboradores/novo">Novo colaborador</Link></Vazio>}
      {dados && dados.length > 0 && (
        <div className="tabela-wrap"><table className="simples">
          <thead><tr><th>Nome</th><th>Cargo</th><th>Regime</th><th>Jornada</th><th>Folgas fixas</th><th>Status</th><th><span className="sr-only">Ações</span></th></tr></thead>
          <tbody>
            {dados.map((c, i) => (
              <tr key={c.id} className={saindo === c.id ? "linha-saindo" : destaque === c.id ? "linha-atualizada" : undefined} style={{ ["--i" as string]: i }}>
                <td className="nome-c">{c.nome}</td><td>{c.cargo}</td><td><span className="badge roxo">{c.regime}</span></td>
                <td>{c.jornada === "meio" ? "Meio período" : "Integral"}</td>
                <td>{c.folgasFixas.length ? c.folgasFixas.map((d) => <span key={d} className="chip-ro">{d}</span>) : "—"}</td><td><span className={`badge ${status(c) === "Ativo" ? "ok" : "aviso"}`}>{status(c)}</span>
                  <button type="button" className="btn-lapis" aria-label={`Editar ${c.nome}`} title={gravando ? "Aguarde o salvamento em andamento" : `Editar ${c.nome}`}
                    disabled={gravando || !reg.dados} onClick={() => setEditando(c)}><IconeLapis /></button></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
      {aviso && <div className="toast-ok" role="status">{aviso}</div>}
      {editando && reg.dados && (
        <EditarColaborador colaborador={editando} regimes={reg.dados} onFechar={() => setEditando(null)} onSalvo={salvo} onExcluido={excluido} onOcupado={setGravando} />
      )}
      {modalDecisao}
      {sugerirPara && !decisaoPendente && (
        <Modal titulo="Ajustar a escala?" descricaoId="sug-desc" onFechar={() => { if (!sugOcupado) setSugerirPara(null); }}>
          {!sugMsg || sugMsg.tipo === "erro" ? (
            <p id="sug-desc">A escala deste colaborador pode precisar de ajuste. Sugerir de novo a linha dele?</p>
          ) : null}
          {sugMsg && <div id={sugMsg.tipo === "erro" ? undefined : "sug-desc"} className={sugMsg.tipo === "ok" ? "ok-box" : sugMsg.tipo === "erro" ? "erro-box" : "alerta-box"} role={sugMsg.tipo === "ok" ? "status" : "alert"}>
            {sugMsg.texto}{sugMsg.itens && sugMsg.itens.length > 0 && <ul className="lista">{sugMsg.itens.map((t, k) => <li key={k}>{t}</li>)}</ul>}</div>}
          <div className="modal-acoes">
            {sugMsg && sugMsg.tipo !== "erro" ? (
              <button type="button" className="btn" data-autofoco autoFocus onClick={() => setSugerirPara(null)}>Fechar</button>
            ) : (<>
              <button type="button" className="btn ghost" disabled={sugOcupado} onClick={() => setSugerirPara(null)}>Agora não</button>
              <button type="button" className="btn" data-autofoco disabled={sugOcupado} aria-busy={sugOcupado} onClick={sugerirLinha}>{sugOcupado ? "Sugerindo..." : sugMsg ? "Tentar de novo" : "Sugerir de novo"}</button>
            </>)}
          </div>
        </Modal>
      )}
    </>
  );
}
