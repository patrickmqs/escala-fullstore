"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
import { Escala, PontoAtencao, Travas } from "./tipos";

export function useEscala() {
  const [escala, setEscalaState] = useState<Escala | null>(null);
  const [travas, setTravas] = useState<Travas>({});
  const [pontos, setPontos] = useState<PontoAtencao[]>([]);
  const [verificando, setVerificando] = useState(false);
  const [erroVerif, setErroVerif] = useState<string | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    if (!escala) return;
    const meu = ++seq.current;
    setVerificando(true);
    const t = setTimeout(() => {
      api.verificar(escala)
        .then((p) => { if (meu === seq.current) { setPontos(p); setErroVerif(null); } })
        .catch((e) => { if (meu === seq.current) setErroVerif(e.message); })
        .finally(() => { if (meu === seq.current) setVerificando(false); });
    }, 300);
    return () => clearTimeout(t);
  }, [escala]);

  const alternar = useCallback((colab: string, data: string) => {
    setEscalaState((e) => {
      if (!e) return e;
      const lista = e.trabalham[data] || [];
      const trabalha = lista.includes(colab);
      const nova = trabalha ? lista.filter((x) => x !== colab) : [...lista, colab];
      setTravas((t) => ({ ...t, [colab]: { ...(t[colab] || {}), [data]: trabalha ? "folga" : "trabalho" } }));
      return { ...e, trabalham: { ...e.trabalham, [data]: nova } };
    });
  }, []);

  const travar = useCallback((colab: string, data: string) => {
    setEscalaState((e) => {
      const trabalha = !!e?.trabalham[data]?.includes(colab);
      setTravas((t) => {
        const linha = { ...(t[colab] || {}) };
        if (linha[data]) delete linha[data]; else linha[data] = trabalha ? "trabalho" : "folga";
        return { ...t, [colab]: linha };
      });
      return e;
    });
  }, []);

  const destravarTudo = useCallback(() => setTravas({}), []);
  const substituir = useCallback((e: Escala) => setEscalaState(e), []);

  return { escala, travas, pontos, verificando, erroVerif, alternar, travar, destravarTudo, substituir };
}
