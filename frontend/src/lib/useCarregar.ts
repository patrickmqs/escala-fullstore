"use client";
import { useCallback, useEffect, useState } from "react";

export function useCarregar<T>(fn: () => Promise<T>) {
  const [dados, setDados] = useState<T | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const carregar = useCallback(() => {
    setCarregando(true); setErro(null);
    fn().then(setDados).catch((e) => setErro(e.message)).finally(() => setCarregando(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(carregar, [carregar]);
  return { dados, erro, carregando, recarregar: carregar, setDados };
}
