"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { useCarregar } from "@/lib/useCarregar";
import { useEscala } from "@/lib/useEscala";
import { Colaborador, Loja, NovoColaborador, Regime, RespSugerir } from "@/lib/tipos";
import { Carregando, Erro } from "@/components/Estado";
import FormColaborador, { validarBasico } from "@/components/FormColaborador";
import Grade from "@/components/Grade";
import Pontos from "@/components/Pontos";
import Legenda from "@/components/Barra";
import { useDecisaoAlteracoes } from "@/components/AlteracoesOutros";
import { diffOutros, mesclarSoAlvo } from "@/lib/diffEscala";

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
  const [falhaSug, setFalhaSug] = useState(false);
  const [adiada, setAdiada] = useState(false);
  const [manteveOutros, setManteveOutros] = useState(false);
  const E = useEscala();
  const { pedir, modal } = useDecisaoAlteracoes();

  useEffect(() => { if (base.dados) setColabs(base.dados.colabs); }, [base.dados]);
  if (base.carregando) return <Carregando tipo="cards" />;
  if (base.erro || !base.dados) return <Erro erro={base.erro || "Sem dados"} onRetry={base.recarregar} />;
  const { loja, regimes } = base.dados as { loja: Loja; regimes: Regime[] };

  // Devolve false se o usuário adiou a decisão (nada aplicado).
  async function sugerir(dados: Colaborador, travas = E.travas, baseEsc = E.escala ?? undefined, lista: Colaborador[] = colabs): Promise<boolean> {
    const r = await api.sugerir({ colaboradorNovo: dados.id, base: baseEsc, travas, reescreverTudo: false });
    const diff = diffOutros(baseEsc, r.escala, dados.id, lista);
    if (baseEsc && diff.total > 0) {
      const d = await pedir(diff, dados.nome);
      if (d === "cancelar") return false;
      if (d === "recusar") {
        setSug({ ...r, escala: mesclarSoAlvo(baseEsc, r.escala, dados.id), inviavel: false, avisos: [] });
        setManteveOutros(true); E.substituir(mesclarSoAlvo(baseEsc, r.escala, dados.id));
        return true;
      }
    }
    setManteveOutros(false); setSug(r); E.substituir(r.escala);
    return true;
  }

  async function avancar() {
    const c = validarBasico(f, regimes); setCampos(c); setMsg(null);
    if (Object.keys(c).length) return;
    setOcupado(true);
    try {
      const dados = { ...f, nome: f.nome.trim() };
      const col = criado ? await api.atualizarColaborador(criado.id, dados) : await api.criarColaborador(dados);
      setCriado(col);
      await sugerirEtapa2(col);
    } catch (e) {
      if (e instanceof ApiError) { setMsg(e.message); setCampos(e.campos || {}); } else setMsg(String(e));
    } finally { setOcupado(false); }
  }

  // Colaborador já gravado: se a sugestão falhar, não regrava; só tenta sugerir de novo.
  async function sugerirEtapa2(col: Colaborador) {
    try {
      const lista = await api.colaboradores();
      setColabs(lista);
      const atual = await api.obterEscala();
      const ok = await sugerir(col, {}, atual ?? undefined, lista);
      if (!ok) { setAdiada(true); setFalhaSug(true); return; }
      setAdiada(false); setFalhaSug(false); setEtapa(2);
    } catch { setAdiada(false); setFalhaSug(true); setMsg(null); }
  }

  async function tentarSugerirDeNovo() {
    if (!criado) return;
    setOcupado(true);
    try { await sugerirEtapa2(criado); } finally { setOcupado(false); }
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
      {modal}
      <h1>Novo colaborador</h1>
      <ol className="stepper" aria-label="Etapas do cadastro">
        <li aria-current={etapa === 1 ? "step" : undefined} className={etapa === 2 ? "feito" : ""}><span className="num">{etapa === 2 ? "✔" : "1"}</span> Dados<span className="sr-only"> (etapa 1 de 2)</span></li>
        <li className={`traco ${etapa === 2 ? "feito" : ""}`} aria-hidden />
        <li aria-current={etapa === 2 ? "step" : undefined}><span className="num">2</span> Escala sugerida<span className="sr-only"> (etapa 2 de 2)</span></li>
      </ol>
      {msg && <div className="erro-box" role="alert">{msg}</div>}
      {etapa === 1 && falhaSug && criado && (
        <div className="alerta-box" role="alert">
          {adiada ? <><strong>Sugestão adiada: nada foi aplicado na escala.</strong>{" "}
            {criado.nome} já está cadastrado e não será duplicado. Você pode rever a sugestão quando quiser.</>
            : <><strong>Colaborador salvo, mas a sugestão de escala falhou.</strong>{" "}
            {criado.nome} já está cadastrado e não será duplicado. Você pode tentar sugerir de novo.</>}
          <div style={{ marginTop: 8 }}>
            <button className="btn" type="button" disabled={ocupado} aria-busy={ocupado} onClick={tentarSugerirDeNovo}>Tentar sugerir de novo</button>
          </div>
        </div>
      )}
      {etapa === 1 && (
        <form className="card form-grade entrada-lado" onSubmit={(e) => { e.preventDefault(); avancar(); }} noValidate>
          <FormColaborador valor={f} onChange={setF} regimes={regimes} campos={campos} prefixo="novo" />
          <div className="largo"><button className="btn" type="submit" disabled={ocupado} aria-busy={ocupado}>{ocupado ? "Gravando..." : "Avançar: sugerir escala →"}</button></div>
        </form>
      )}
      {etapa === 2 && E.escala && (
        <div className="entrada-lado">
          {manteveOutros && (
            <div className="alerta-box" role="status"><strong>As linhas dos outros colaboradores foram mantidas.</strong> Só a linha de {criado?.nome} foi aplicada; pode haver pontos de atenção pendentes (veja ao lado).</div>)}
          {sug?.inviavel && (
            <div className="alerta-box" role="alert"><strong>Não foi possível satisfazer tudo com as travas atuais.</strong> Esta é a melhor tentativa.
              <ul className="lista">{sug.avisos.map((a, i) => <li key={i}>{a.mensagem || a.codigo}{a.data ? ` (${a.data.slice(8)}/${a.data.slice(5, 7)})` : ""}</li>)}</ul></div>)}
          <div className="linha">
            <button className="btn ghost" type="button" onClick={() => setEtapa(1)}>← Voltar</button>
            <button className="btn sec" type="button" disabled={ocupado} aria-busy={ocupado} onClick={sugerirDeNovo}>Sugerir de novo</button>
            <button className="btn ghost" type="button" onClick={() => confirm("Destravar todas as células?") && E.destravarTudo()}>Destravar tudo</button>
            <label style={{ margin: 0 }}>Clique na célula:{" "}
              <select style={{ width: "auto" }} value={modo} onChange={(e) => setModo(e.target.value as "alternar" | "travar")}>
                <option value="alternar">alterna trabalha/folga (e trava)</option><option value="travar">trava/destrava (🔒)</option></select></label>
            <button className="btn" type="button" disabled={ocupado || salvo} aria-busy={ocupado} onClick={concluir}>Concluir e salvar</button>
          </div>
          <div className="dois">
            <div><Grade colaboradores={colabs} escala={E.escala} loja={loja} travas={E.travas} pontos={E.pontos}
              destaqueId={criado?.id} modo={modo} onAlternar={E.alternar} onTravar={E.travar} /><Legenda /></div>
            <Pontos pontos={E.pontos} colaboradores={colabs} verificando={E.verificando} erro={E.erroVerif} />
          </div>
        </div>
      )}
    </>
  );
}
