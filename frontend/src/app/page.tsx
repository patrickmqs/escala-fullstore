"use client";
import Link from "next/link";
import { api } from "@/lib/api";
import { useCarregar } from "@/lib/useCarregar";
import { ddmmaaaa } from "@/lib/datas";
import { Carregando, Erro } from "@/components/Estado";

export default function Inicio() {
  const { dados: l, erro, carregando, recarregar } = useCarregar(api.loja);
  if (carregando) return <Carregando />;
  if (erro || !l) return <Erro erro={erro || "Sem dados"} onRetry={recarregar} />;
  return (
    <>
      <h1>{l.nome} ({l.id})</h1>
      <div className="card">
        <p>Período: {ddmmaaaa(l.periodo.inicio)} a {ddmmaaaa(l.periodo.fim)} · Abre domingo: {l.abreDomingo ? "sim" : "não"}</p>
        <p>Cobertura mínima: {Object.entries(l.coberturaMinima).map(([d, n]) => `${d} ${n}`).join(" · ")}</p>
        <div className="linha">
          <Link className="btn" href="/colaboradores">Colaboradores</Link>
          <Link className="btn sec" href="/colaboradores/novo">Novo colaborador</Link>
          <Link className="btn sec" href="/escala">Escala e ausências</Link>
        </div>
      </div>
    </>
  );
}
