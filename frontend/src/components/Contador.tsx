"use client";
import { useEffect, useState } from "react";

export default function Contador({ valor, duracao = 900 }: { valor: number; duracao?: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setN(valor); return; }
    const t0 = performance.now(); let raf = 0;
    const passo = (t: number) => {
      const p = Math.min(1, (t - t0) / duracao);
      setN(Math.round(valor * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [valor, duracao]);
  return <span aria-label={String(valor)}>{n}</span>;
}
