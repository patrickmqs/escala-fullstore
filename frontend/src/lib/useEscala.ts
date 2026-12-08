"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
import { Escala, MudancaCorrecao, PontoAtencao, SugestaoCorrecao, Travas } from "./tipos";
import { intervalo } from "./datas";

export const chavePonto = (p: PontoAtencao) => `${p.tipo}|${p.data ?? ""}|${p.colaborador ?? ""}`;

export function useEscala() {
  const [escala, setEscalaState] = useState<Escala | null>(null);
  const [travas, setTravas] = useState<Travas>({});
  const [pontos, setPontos] = useState<PontoAtencao[]>([]);
  const [verificando, setVerificando] = useState(false);
  const [erroVerif, setErroVerif] = useState<string | null>(null);
  const [sugestoes, setSugestoes] = useState<Map<string, SugestaoCorrecao>>(new Map());
  const [sugestaoErro, setSugestaoErro] = useState(false);
  const seq = useRef(0);
  const travasRef = useRef(travas);
  travasRef.current = travas;

  useEffect(() => {
    if (!escala) return;
    const meu = ++seq.current;
    setVerificando(true);
    const t = setTimeout(() => {
      const corr = api.corrigir(escala, travasRef.current)
        .then((r) => ({ ok: true as const, r }))
        .catch(() => ({ ok: false as const, r: { sugestoes: [] as SugestaoCorrecao[] } }));
      api.verificar(escala)
        .then(async (p) => {
          const c = await corr;
          if (meu !== seq.current) return;
          setPontos(p); setErroVerif(null);
          setSugestaoErro(!c.ok);
          setSugestoes(new Map(c.r.sugestoes.map((x) => [chavePonto(x.ponto), x])));
        })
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

  const aplicarMudancas = useCallback((ms: MudancaCorrecao[]) => {
    setEscalaState((e) => {
      if (!e) return e;
      const t = { ...e.trabalham };
      for (const m of ms) {
        const lista = (t[m.data] || []).filter((x) => x !== m.colaborador);
        t[m.data] = m.para === "trabalha" ? [...lista, m.colaborador] : lista;
      }
      return { ...e, trabalham: t };
    });
  }, []);

  // Ausência registrada: tira a pessoa desses dias na escala em memória e solta travas dessas células.
  const aplicarAusencia = useCallback((colab: string, inicio: string, fim: string) => {
    setEscalaState((e) => {
      if (!e) return e;
      const t = { ...e.trabalham }; const dias = intervalo(inicio, fim).filter((d) => d in t);
      for (const d of dias) t[d] = t[d].filter((x) => x !== colab);
      setTravas((tv) => {
        if (!tv[colab]) return tv;
        const linha = { ...tv[colab] }; dias.forEach((d) => delete linha[d]);
        return { ...tv, [colab]: linha };
      });
      return { ...e, trabalham: t };
    });
  }, []);

  const destravarTudo = useCallback(() => setTravas({}), []);
  const substituir = useCallback((e: Escala) => setEscalaState(e), []);
  const limparTravas = useCallback(() => setTravas({}), []);

  return { escala, travas, pontos, verificando, erroVerif, sugestoes, sugestaoErro, aplicarMudancas, aplicarAusencia, limparTravas, alternar, travar, destravarTudo, substituir };
}
