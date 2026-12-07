"use client";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useCarregar } from "@/lib/useCarregar";
import { useEscala } from "@/lib/useEscala";
import { Ausencia, RespCobrir } from "@/lib/tipos";
import { Carregando, Erro } from "@/components/Estado";
import Grade from "@/components/Grade";
import Pontos from "@/components/Pontos";
import Ausencias from "@/components/Ausencias";
import Legenda from "@/components/Barra";

export default function PaginaEscala() {
  const base = useCarregar(async () => {
    const [loja, colabs, aus, salva] = await Promise.all([api.loja(), api.colaboradores(), api.ausencias(), api.obterEscala()]);
    const escala = salva ?? (await api.sugerir({})).escala;
    return { loja, colabs, aus, escala, geradaAgora: !salva };
  });
  const E = useEscala();
  const [aus, setAus] = useState<Ausencia[]>([]);
  const [cob, setCob] = useState<RespCobrir | null>(null);
  const [modo, setModo] = useState<"alternar" | "travar">("alternar");
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => { if (base.dados) { E.substituir(base.dados.escala); setAus(base.dados.aus); } }, [base.dados]); // eslint-disable-line react-hooks/exhaustive-deps
  const diasAbaixo = useMemo(() => new Set(cob?.impacto.filter((i) => i.tipo === "cobertura_minima").map((i) => i.data) ?? []), [cob]);

  if (base.carregando) return <Carregando />;
  if (base.erro || !base.dados) return <Erro erro={base.erro || "Sem dados"} onRetry={base.recarregar} />;
  const { loja, colabs, geradaAgora } = base.dados;
  if (!E.escala) return <Carregando />;

  async function salvar() {
    if (!E.escala) return;
    setOcupado(true); setMsg(null);
    try { const r = await api.salvarEscala(E.escala); setMsg(`Escala salva. Pontos de atenção: ${r.pontos.length}.`); }
    catch (e) { setMsg(`Erro ao salvar: ${(e as Error).message}`); } finally { setOcupado(false); }
  }
  function exportar() {
    const b = new Blob([JSON.stringify(E.escala, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "escala.json"; a.click(); URL.revokeObjectURL(a.href);
  }

  return (
    <>
      <h1>Escala da loja</h1>
      {geradaAgora && <div className="alerta-box">Ainda não há escala salva: esta foi sugerida agora. Salve para gravar.</div>}
      {msg && <div className="ok-box" role="status">{msg}</div>}
      <div className="linha">
        <button className="btn" type="button" disabled={ocupado} onClick={salvar}>Salvar escala</button>
        <button className="btn sec" type="button" onClick={exportar}>Exportar escala.json</button>
        <button className="btn sec" type="button" onClick={() => confirm("Destravar todas as células?") && E.destravarTudo()}>Destravar tudo</button>
        <label style={{ margin: 0 }}>Clique na célula:{" "}
          <select style={{ width: "auto" }} value={modo} onChange={(e) => setModo(e.target.value as "alternar" | "travar")}>
            <option value="alternar">alterna trabalha/folga (e trava)</option><option value="travar">trava/destrava (🔒)</option></select></label>
      </div>
      <div className="dois">
        <div>
          <Grade colaboradores={colabs} escala={E.escala} loja={loja} travas={E.travas} pontos={E.pontos} ausencias={aus}
            diasAbaixo={diasAbaixo} modo={modo} onAlternar={E.alternar} onTravar={E.travar} />
          <Legenda />
          <Pontos pontos={E.pontos} colaboradores={colabs} verificando={E.verificando} erro={E.erroVerif} />
        </div>
        <Ausencias colaboradores={colabs} ausencias={aus} escala={E.escala} travas={E.travas} cobertura={cob}
          onMudou={setAus} onCobertura={setCob} onAplicar={E.substituir} />
      </div>
    </>
  );
}
