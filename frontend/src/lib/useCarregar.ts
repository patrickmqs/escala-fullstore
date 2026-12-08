"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAoFoco } from "./useRevalidar";

export function useCarregar<T>(fn: () => Promise<T>, opcoes?: { aoFoco?: boolean }) {
  const [dados, setDados] = useState<T | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const carregar = useCallback(() => {
    setCarregando(true); setErro(null);
    fnRef.current().then(setDados).catch((e) => setErro(e.message)).finally(() => setCarregando(false));
  }, []);
  // Releitura em segundo plano: sem skeleton; em falha mantém o que já está na tela.
  const revalidar = useCallback(() => fnRef.current().then((d) => { setDados(d); setErro(null); }).catch(() => {}), []);
  useEffect(carregar, [carregar]);
  useAoFoco(revalidar, !!opcoes?.aoFoco);
  return { dados, erro, carregando, recarregar: carregar, revalidar, setDados };
}
