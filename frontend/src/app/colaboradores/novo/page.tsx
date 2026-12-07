"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { useCarregar } from "@/lib/useCarregar";
import { useEscala } from "@/lib/useEscala";
import { Colaborador, DIAS, Dia, Loja, NovoColaborador, Regime, RespSugerir } from "@/lib/tipos";
import { Carregando, Erro } from "@/components/Estado";
import Grade from "@/components/Grade";
import Pontos from "@/components/Pontos";
import Legenda from "@/components/Barra";

const vazio: NovoColaborador = {
  nome: "", cargo: "vendedor", admissao: "2027-03-01", desligamento: null, anotacao: "",
  regime: "5x2", jornada: "integral", folgasFixas: [],
};

export default function Novo() {
  const router = useRouter();
  const base = useCarregar(async () => {
    const [loja, regimes, colabs] = await Promise.all([api.loja(), api.regimes(), api.colaboradores()]);
    return { loja, regimes, colabs };
  });
  const [etapa, setEtapa] = useState<1 | 2>(1);
  const [f, setF] = useState<NovoColaborador>(vazio);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [criado, setCriado] = useState<Colaborador | null>(null);
  const [colabs, setColabs] = useState<Colaborador[]>([]);
  const [modo, setModo] = useState<"alternar" | "travar">("alternar");
  const [sug, setSug] = useState<RespSugerir | null>(null);
  const [salvo, setSalvo] = useState(false);
  const E = useEscala();

  useEffect(() => { if (base.dados) setColabs(base.dados.colabs); }, [base.dados]);
  if (base.carregando) return <Carregando />;
  if (base.erro || !base.dados) return <Erro erro={base.erro || "Sem dados"} onRetry={base.recarregar} />;
  const { loja, regimes } = base.dados as { loja: Loja; regimes: Regime[] };
  const reg = regimes.find((r) => r.id === f.regime);

  const set = <K extends keyof NovoColaborador>(k: K, v: NovoColaborador[K]) => setF((x) => ({ ...x, [k]: v }));
  const alternaDia = (d: Dia) => set("folgasFixas", f.folgasFixas.includes(d) ? f.folgasFixas.filter((x) => x !== d) : [...f.folgasFixas, d]);

  function validar(): Record<string, string> {
    const c: Record<string, string> = {};
    if (!f.nome.trim()) c.nome = "Informe o nome.";
    if (!f.admissao) c.admissao = "Informe a data de admissão.";
    if (reg && f.folgasFixas.length > reg.folga) c.folgasFixas = `No regime ${reg.rotulo} são no máximo ${reg.folga} folgas fixas.`;
    return c;
  }

  async function sugerir(dados: Colaborador, travas = E.travas, baseEsc = E.escala ?? undefined) {
    const r = await api.sugerir({ colaboradorNovo: dados.id, base: baseEsc, travas, reescreverTudo: false });
    setSug(r); E.substituir(r.escala);
  }

  async function avancar() {
    const c = validar(); setCampos(c); setMsg(null);
    if (Object.keys(c).length) return;
    setOcupado(true);
    try {
      const dados = { ...f, nome: f.nome.trim() };
      const col = criado ? await api.atualizarColaborador(criado.id, dados) : await api.criarColaborador(dados);
      setCriado(col);
      const todos = await api.colaboradores(); setColabs(todos);
      const atual = await api.obterEscala();
      await sugerir(col, {}, atual ?? undefined);
      setEtapa(2);
    } catch (e) {
      if (e instanceof ApiError) { setMsg(e.message); setCampos(e.campos || {}); } else setMsg(String(e));
    } finally { setOcupado(false); }
  }

  async function sugerirDeNovo() {
    if (!criado || !confirm("Sugerir de novo? As células travadas (🔒) são mantidas; o restante da linha pode mudar.")) return;
    setOcupado(true);
    try { await sugerir(criado); } catch (e) { setMsg((e as Error).message); } finally { setOcupado(false); }
  }

  async function concluir() {
    if (!E.escala) return;
    setOcupado(true);
    try { await api.salvarEscala(E.escala); setSalvo(true); router.push("/colaboradores"); }
    catch (e) { setMsg((e as Error).message); } finally { setOcupado(false); }
  }

  return (
    <>
      <h1>Novo colaborador — etapa {etapa} de 2</h1>
      {msg && <div className="erro-box" role="alert">{msg}</div>}
      {etapa === 1 && (
        <form className="card" onSubmit={(e) => { e.preventDefault(); avancar(); }} noValidate>
          <div className="campo"><label htmlFor="nome">Nome</label>
            <input id="nome" value={f.nome} onChange={(e) => set("nome", e.target.value)} aria-invalid={!!campos.nome} />
            {campos.nome && <div className="erro">{campos.nome}</div>}</div>
          <div className="campo"><label htmlFor="cargo">Cargo</label>
            <select id="cargo" value={f.cargo} onChange={(e) => set("cargo", e.target.value as "gerente" | "vendedor")}>
              <option value="vendedor">Vendedor</option><option value="gerente">Gerente</option></select></div>
          <div className="campo"><label htmlFor="adm">Data de admissão</label>
            <input id="adm" type="date" value={f.admissao} onChange={(e) => set("admissao", e.target.value)} />
            {campos.admissao && <div className="erro">{campos.admissao}</div>}</div>
          <div className="campo"><label htmlFor="reg">Regime</label>
            <select id="reg" value={f.regime} onChange={(e) => set("regime", e.target.value)}>
              {regimes.map((r) => <option key={r.id} value={r.id}>{r.rotulo} ({r.trabalho} dias de trabalho, {r.folga} de folga)</option>)}</select>
            {campos.regime && <div className="erro">{campos.regime}</div>}</div>
          <div className="campo"><label htmlFor="jor">Jornada</label>
            <select id="jor" value={f.jornada} onChange={(e) => set("jornada", e.target.value as "integral" | "meio")}>
              <option value="integral">Integral</option><option value="meio">Meio período</option></select></div>
          <fieldset className="campo" style={{ border: 0, padding: 0 }}>
            <legend style={{ fontWeight: 600 }}>Folgas fixas (máx. {reg?.folga ?? "—"})</legend>
            {DIAS.map((d) => (
              <button key={d} type="button" className="chip" aria-pressed={f.folgasFixas.includes(d)} onClick={() => alternaDia(d)}>{d}</button>))}
            {campos.folgasFixas && <div className="erro">{campos.folgasFixas}</div>}
          </fieldset>
          <div className="campo"><label htmlFor="an">Anotação</label>
            <textarea id="an" rows={2} value={f.anotacao} onChange={(e) => set("anotacao", e.target.value)} /></div>
          <button className="btn" type="submit" disabled={ocupado}>{ocupado ? "Gravando..." : "Avançar: sugerir escala"}</button>
        </form>
      )}
      {etapa === 2 && E.escala && (
        <>
          {sug?.inviavel && (
            <div className="alerta-box" role="alert"><strong>⚠ Não foi possível satisfazer tudo com as travas atuais.</strong> Esta é a melhor tentativa.
              <ul className="lista">{sug.avisos.map((a, i) => <li key={i}>{a.mensagem || a.codigo}{a.data ? ` (${a.data.slice(8)}/${a.data.slice(5, 7)})` : ""}</li>)}</ul></div>)}
          <div className="linha">
            <button className="btn sec" type="button" onClick={() => setEtapa(1)}>Voltar</button>
            <button className="btn sec" type="button" disabled={ocupado} onClick={sugerirDeNovo}>Sugerir de novo</button>
            <button className="btn sec" type="button" onClick={() => confirm("Destravar todas as células?") && E.destravarTudo()}>Destravar tudo</button>
            <label style={{ margin: 0 }}>Clique na célula:{" "}
              <select style={{ width: "auto" }} value={modo} onChange={(e) => setModo(e.target.value as "alternar" | "travar")}>
                <option value="alternar">alterna trabalha/folga (e trava)</option><option value="travar">trava/destrava (🔒)</option></select></label>
            <button className="btn" type="button" disabled={ocupado || salvo} onClick={concluir}>Concluir e salvar</button>
          </div>
          <div className="dois">
            <div><Grade colaboradores={colabs} escala={E.escala} loja={loja} travas={E.travas} pontos={E.pontos}
              destaqueId={criado?.id} modo={modo} onAlternar={E.alternar} onTravar={E.travar} /><Legenda /></div>
            <Pontos pontos={E.pontos} colaboradores={colabs} verificando={E.verificando} erro={E.erroVerif} />
          </div>
        </>
      )}
    </>
  );
}
