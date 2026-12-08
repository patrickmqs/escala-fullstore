"use client";
import { useEffect, useRef } from "react";

/** Chama `fn` quando a aba volta ao foco, com intervalo mínimo entre chamadas. */
export function useAoFoco(fn: () => void, ativo = true, minMs = 2000) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    if (!ativo) return;
    let ultima = Date.now();
    const rodar = () => {
      if (document.visibilityState === "hidden") return;
      const agora = Date.now();
      if (agora - ultima < minMs) return;
      ultima = agora; ref.current();
    };
    document.addEventListener("visibilitychange", rodar);
    window.addEventListener("focus", rodar);
    return () => { document.removeEventListener("visibilitychange", rodar); window.removeEventListener("focus", rodar); };
  }, [ativo, minMs]);
}
