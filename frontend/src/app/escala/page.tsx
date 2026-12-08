"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useAoFoco } from "@/lib/useRevalidar";
import { intervalo } from "@/lib/datas";
import { useCarregar } from "@/lib/useCarregar";
import { useEscala } from "@/lib/useEscala";
import { Ausencia, Colaborador, Escala, Loja, SugestaoCorrecao } from "@/lib/tipos";
import { Carregando, Erro } from "@/components/Estado";
import Grade from "@/components/Grade";
import Pontos from "@/components/Pontos";
import AusenciasModal, { Resultado } from "@/components/Ausencias";
import Modal from "@/components/Modal";
import Legenda from "@/components/Barra";

const IconeAusencia = () => (
  <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
    <rect x="2" y="3" width="12" height="11" rx="2" /><path d="M2 6.5h12M5 1.5v3M11 1.5v3M6.3 9.2l3.4 3M9.7 9.2l-3.4 3" />
  </svg>
);

// Tira a pessoa dos dias da ausência (só dias que existem na escala).
function tirarAusencia(e: Escala, a: Ausencia): Escala {
  const t = { ...e.trabalham };
  for (const d of intervalo(a.inicio, a.fim)) if (d in t) t[d] = t[d].filter((x) => x !== a.colaborador);
  return { ...e, trabalham: t };
}
// Devolve a pessoa aos dias do período em que ela trabalhava na escala salva,
// ignorando dias cobertos por outra ausência dela.
function reporAusencia(e: Escala, a: Ausencia, outras: Ausencia[], salva: Escala | null): Escala {
  if (!salva) return e;
  const t = { ...e.trabalham };
  for (const d of intervalo(a.inicio, a.fim)) {
    if (!(d in t) || !salva.trabalham[d]?.includes(a.colaborador) || t[d].includes(a.colaborador)) continue;
    if (outras.some((o) => o.colaborador === a.colaborador && d >= o.inicio && d <= o.fim)) continue;
    t[d] = [...t[d], a.colaborador];
  }
  return { ...e, trabalham: t };
}

export default function PaginaEscala() {
  const base = useCarregar(async () => {
    const [loja, colabs, aus, salva] = await Promise.all([api.loja(), api.colaboradores(), api.ausencias(), api.obterEscala()]);
    const escala = salva ?? (await api.sugerir({})).escala;
    return { loja, colabs, aus, escala, geradaAgora: !salva };
  });
  const E = useEscala();
  const [aus, setAus] = useState<Ausencia[]>([]);
  const [modo, setModo] = useState<"alternar" | "travar">("alternar");
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [editando, setEditando] = useState(false);
  const [baseline, setBaseline] = useState("");
  const baseEscala = useRef<Escala | null>(null);
  const [liberar, setLiberar] = useState<{ pend?: () => void } | null>(null);
  const [entendi, setEntendi] = useState(false);
  const [modalAus, setModalAus] = useState(false);
  const [celSug, setCelSug] = useState<Set<string>>(new Set());
  const [lojaS, setLojaS] = useState<Loja | null>(null);
  const [colabsS, setColabsS] = useState<Colaborador[] | null>(null);
  const [semSalva, setSemSalva] = useState<boolean | null>(null);
  const escalaRef = useRef<Escala | null>(null);
  const ausRef = useRef<Ausencia[]>([]);
  const editandoRef = useRef(false);
  const sujoRef = useRef(false);
  const ocupadoRef = useRef(false);

  useEffect(() => {
    if (!base.dados) return;
    E.substituir(base.dados.escala); setAus(base.dados.aus);
    setLojaS(base.dados.loja); setColabsS(base.dados.colabs); setSemSalva(base.dados.geradaAgora);
    baseEscala.current = base.dados.escala;
    setBaseline(base.dados.geradaAgora ? "" : JSON.stringify(base.dados.escala));
  }, [base.dados]); // eslint-disable-line react-hooks/exhaustive-deps

  // Vindo da home: ?ausencia=1 abre o popup; #col-AAAA-MM-DD rola até o dia.
  const pronta = !!base.dados && !!E.escala;
  useEffect(() => {
    if (!pronta) return;
    const p = new URLSearchParams(window.location.search);
    if (p.get("ausencia") === "1") {
      setModalAus(true);
      p.delete("ausencia");
      const q = p.toString();
      window.history.replaceState(null, "", window.location.pathname + (q ? `?${q}` : "") + window.location.hash);
    }
    const h = window.location.hash.slice(1);
    if (h.startsWith("col-")) {
      setTimeout(() => document.getElementById(h)?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" }), 200);
    }
  }, [pronta]);

  const sujo = !!E.escala && JSON.stringify(E.escala) !== baseline;
  escalaRef.current = E.escala; ausRef.current = aus; editandoRef.current = editando; sujoRef.current = sujo; ocupadoRef.current = ocupado;

  // Releitura em segundo plano (sem skeleton). A escala só é relida se não há edição nem alteração pendente.
  async function atualizarDados(comEscala = false) {
    try {
      const [l, c, a] = await Promise.all([api.loja(), api.colaboradores(), api.ausencias()]);
      setLojaS(l); setColabsS(c); setAus(a);
      if (comEscala && !editandoRef.current && !sujoRef.current) {
        const e = await api.obterEscala();
        if (e && !editandoRef.current && !sujoRef.current && !ocupadoRef.current
          && JSON.stringify(e) !== JSON.stringify(escalaRef.current)) {
          E.substituir(e); baseEscala.current = e; setBaseline(JSON.stringify(e)); setSemSalva(false);
        }
      }
    } catch { /* mantém o que já está na tela */ }
  }
  useAoFoco(() => { if (escalaRef.current && !ocupadoRef.current) void atualizarDados(true); });

  // Grava a escala já ajustada pela ausência (fora do modo edição). Nunca lança erro.
  async function salvarAuto(nova: Escala, textoOk: string): Promise<Resultado> {
    setOcupado(true); ocupadoRef.current = true;
    try {
      const r = await api.salvarEscala(nova);
      setBaseline(JSON.stringify(nova)); baseEscala.current = nova; setSemSalva(false);
      const texto = `${textoOk}. Pontos de atenção: ${r.pontos.length}.`;
      setMsg(texto);
      return { tipo: "ok", texto };
    } catch (e) {
      const texto = `A ausência foi registrada, mas não foi possível salvar a escala: ${(e as Error).message}. Use "Salvar escala" para tentar de novo.`;
      setMsg(texto);
      return { tipo: "erro", texto };
    } finally { setOcupado(false); ocupadoRef.current = false; }
  }
  async function aoRegistrar(a: Ausencia): Promise<Resultado> {
    setAus((l) => (l.some((x) => x.id === a.id) ? l : [...l, a]));
    E.aplicarAusencia(a.colaborador, a.inicio, a.fim);
    const atual = escalaRef.current;
    let res: Resultado;
    if (!atual) res = { tipo: "ok", texto: "Ausência registrada." };
    else {
      const nova = tirarAusencia(atual, a);
      E.substituir(nova);
      if (editandoRef.current) res = { tipo: "ok", texto: "Ausência registrada e aplicada na edição em andamento. Ela será salva em \"Concluir edição\"." };
      else res = await salvarAuto(nova, "Ausência registrada e escala salva");
    }
    await atualizarDados();
    return res;
  }
  async function aoRemover(id: string): Promise<Resultado> {
    const a = ausRef.current.find((x) => x.id === id);
    setAus((l) => l.filter((x) => x.id !== id));
    const atual = escalaRef.current;
    let res: Resultado = { tipo: "ok", texto: "Ausência removida." };
    if (a && atual) {
      const outras = ausRef.current.filter((x) => x.id !== id);
      const nova = reporAusencia(atual, a, outras, baseEscala.current);
      E.substituir(nova);
      if (editandoRef.current) res = { tipo: "ok", texto: "Ausência removida; a pessoa voltou aos dias em que trabalhava na escala salva. Salve em \"Concluir edição\"." };
      else res = await salvarAuto(nova, "Ausência removida, pessoa devolvida à escala e escala salva");
      if (res.tipo === "erro") res = { tipo: "erro", texto: res.texto.replace("A ausência foi registrada", "A ausência foi removida") };
    }
    await atualizarDados();
    return res;
  }

  // Aviso ao sair com alterações não salvas (aba/atualizar e links internos).
  useEffect(() => {
    if (!sujo) return;
    const antes = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    const clique = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || !a.getAttribute("href")?.startsWith("/")) return;
      if (!confirm("Há alterações não salvas na escala. Sair mesmo assim?")) { e.preventDefault(); e.stopPropagation(); }
    };
    window.addEventListener("beforeunload", antes);
    document.addEventListener("click", clique, true);
    return () => { window.removeEventListener("beforeunload", antes); document.removeEventListener("click", clique, true); };
  }, [sujo]);

  if (base.carregando) return <Carregando tipo="grade" />;
  if (base.erro || !base.dados) return <Erro erro={base.erro || "Sem dados"} onRetry={base.recarregar} />;
  const loja = lojaS ?? base.dados.loja;
  const colabs = colabsS ?? base.dados.colabs;
  const geradaAgora = semSalva ?? base.dados.geradaAgora;
  if (!E.escala) return <Carregando tipo="grade" />;


  function exigirEdicao(fn: () => void) { if (editando) fn(); else { setEntendi(false); setLiberar({ pend: fn }); } }
  function confirmarLiberar() {
    const pend = liberar?.pend;
    setEditando(true); setLiberar(null); setMsg(null);
    pend?.();
  }
  function focarCelulas(s: Set<string>) {
    const [primeira] = [...s]; if (!primeira) return;
    const [c, d] = primeira.split("|");
    setTimeout(() => {
      const el = document.getElementById(`cel-${c}-${d}`);
      el?.scrollIntoView({ block: "center", inline: "center", behavior: "smooth" }); el?.focus({ preventScroll: true });
    }, 150);
  }
  function aceitar(sg: SugestaoCorrecao) {
    exigirEdicao(() => { E.aplicarMudancas(sg.mudancas); setCelSug(new Set()); });
  }
  function editarSug(sg: SugestaoCorrecao) {
    const s = new Set(sg.mudancas.map((m) => `${m.colaborador}|${m.data}`));
    if (sg.ponto.colaborador && sg.ponto.data && s.size === 0) s.add(`${sg.ponto.colaborador}|${sg.ponto.data}`);
    exigirEdicao(() => { setCelSug(s); focarCelulas(s); });
  }
  async function salvar() {
    if (!E.escala) return;
    setOcupado(true); setMsg(null);
    try {
      const r = await api.salvarEscala(E.escala);
      const json = JSON.stringify(E.escala);
      setBaseline(json); baseEscala.current = E.escala; setEditando(false); setCelSug(new Set()); setSemSalva(false);
      setMsg(`Escala salva. Pontos de atenção: ${r.pontos.length}.`);
      void atualizarDados();
    } catch (e) { setMsg(`Erro ao salvar: ${(e as Error).message}`); } finally { setOcupado(false); }
  }
  function descartar() {
    if (!baseEscala.current || !confirm("Descartar as alterações não salvas?")) return;
    E.substituir(baseEscala.current); E.limparTravas(); setCelSug(new Set());
    aus.forEach((a) => E.aplicarAusencia(a.colaborador, a.inicio, a.fim));
  }
  function exportar() {
    const b = new Blob([JSON.stringify(E.escala, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "escala.json"; a.click(); URL.revokeObjectURL(a.href);
  }

  return (
    <>
      <div className="barra-tit">
        <h1>Escala da loja</h1>
        {editando
          ? <span className="selo edicao" role="status">✎ Modo edição ativo</span>
          : <span className="selo leitura">🔒 Somente leitura</span>}
      </div>
      {geradaAgora && !editando && <div className="alerta-box">Ainda não há escala salva: esta foi sugerida agora. Salve para gravar.</div>}
      {sujo && !editando && (
        <div className="alerta-box" role="status">Há alterações não salvas (por exemplo, uma ausência lançada).{" "}
          <button type="button" className="link" disabled={ocupado} onClick={salvar}>Salvar escala</button></div>
      )}
      {msg && <div className="ok-box" role="status">{msg}</div>}
      <div className="linha">
        <button className="btn" type="button" disabled={ocupado} aria-busy={ocupado}
          onClick={() => (editando ? salvar() : exigirEdicao(() => {}))}>
          {editando ? "Concluir edição" : "Editar escala"}</button>
        <button className="btn" type="button" onClick={() => setModalAus(true)}><IconeAusencia /> Lançar ausência</button>
        <button className="btn" type="button" onClick={exportar}>Exportar escala.json</button>
        {editando && <>
          <button className="btn ghost" type="button" disabled={!sujo} onClick={descartar}>Descartar alterações</button>
          <button className="btn ghost" type="button" onClick={() => confirm("Destravar todas as células?") && E.destravarTudo()}>Destravar tudo</button>
          <label style={{ margin: 0 }}>Clique na célula:{" "}
            <select style={{ width: "auto" }} value={modo} onChange={(e) => setModo(e.target.value as "alternar" | "travar")}>
              <option value="alternar">alterna trabalha/folga (e trava)</option><option value="travar">trava/destrava (🔒)</option></select></label>
        </>}
      </div>
      {celSug.size > 0 && (
        <div className="alerta-box" role="status">Ajuste manual: {celSug.size} célula(s) da sugestão estão destacadas na grade.{" "}
          <button type="button" className="link" onClick={() => setCelSug(new Set())}>Limpar destaque</button></div>
      )}
      <div className="dois">
        <div>
          <Grade colaboradores={colabs} escala={E.escala} loja={loja} travas={E.travas} pontos={E.pontos} ausencias={aus}
            somenteLeitura={!editando} celulasSugestao={celSug}
            modo={modo} onAlternar={E.alternar} onTravar={E.travar} />
          <Legenda />
        </div>
        <Pontos pontos={E.pontos} colaboradores={colabs} verificando={E.verificando} erro={E.erroVerif}
          sugestoes={E.sugestoes} sugestaoErro={E.sugestaoErro} onAceitar={aceitar} onEditar={editarSug} />
      </div>

      {liberar && (
        <Modal titulo="Liberar edição da escala?" onFechar={() => setLiberar(null)}>
          <p>Alterações podem gerar pontos de atenção.</p>
          <label className="check"><input type="checkbox" checked={entendi} onChange={(e) => setEntendi(e.target.checked)} data-autofoco /> Entendi</label>
          <div className="modal-acoes">
            <button type="button" className="btn ghost" onClick={() => setLiberar(null)}>Cancelar</button>
            <button type="button" className="btn" disabled={!entendi} onClick={confirmarLiberar}>Liberar edição</button>
          </div>
        </Modal>
      )}
      {modalAus && (
        <AusenciasModal loja={loja} colaboradores={colabs} ausencias={aus} onFechar={() => setModalAus(false)}
          onRegistrada={aoRegistrar} onRemovida={aoRemover} />
      )}
    </>
  );
}
