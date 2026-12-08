"use client";
import Link from "next/link";
import { api } from "@/lib/api";
import { useCarregar } from "@/lib/useCarregar";
import { ddmmaaaa } from "@/lib/datas";
import { Carregando, Erro } from "@/components/Estado";
import Contador from "@/components/Contador";
import PaineisHome from "@/components/PaineisHome";
import type { ReactNode } from "react";

const Ico = ({ children }: { children: ReactNode }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>;

export default function Inicio() {
  const { dados: l, erro, carregando, recarregar } = useCarregar(api.loja);
  if (carregando) return <Carregando tipo="cards" />;
  if (erro || !l) return <Erro erro={erro || "Sem dados"} onRetry={recarregar} />;
  return (
    <>
      <section className="hero" aria-labelledby="tit-hero">
        <span className="blob b1" aria-hidden /><span className="blob b2" aria-hidden /><div className="pontos-bg" aria-hidden />
        <svg className="ilus" viewBox="0 0 190 190" aria-hidden fill="none"><rect x="20" y="30" width="150" height="130" rx="20" fill="rgb(255 255 255 / .12)" stroke="rgb(255 255 255 / .55)" strokeWidth="3" />{[0,1,2,3].map((r)=>[0,1,2,3,4].map((c)=>(<rect key={`${r}${c}`} x={36+c*27} y={62+r*22} width="20" height="14" rx="4" fill={(r+c)%3===0?"#48edba":"rgb(255 255 255 / .35)"} />)))}<rect x="36" y="42" width="70" height="8" rx="4" fill="#fff" /></svg>
        <span className="selo">{l.id} · {l.cidade}/{l.uf} · escala de {ddmmaaaa(l.periodo.inicio)} a {ddmmaaaa(l.periodo.fim)}</span>
        <h1 id="tit-hero">Gestão de escala para {l.nome}</h1>
        <p>Veja quem trabalha em cada dia, descubra onde a escala quebra uma regra e ajuste qualquer célula com poucos cliques.</p>
        <div className="linha">
          <Link className="btn claro" href="/escala">Abrir a escala</Link>
          <Link className="btn claro" href="/colaboradores/novo">Novo colaborador</Link>
          <Link className="btn claro" href="/colaboradores">Ver colaboradores</Link>
        </div>
      </section>

      <div className="grade-cards stagger">
        <div className="card">
          <div className="card-ico verde"><Ico><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z" /><path d="m9 12 2 2 4-4" /></Ico></div><div className="rotulo">Cobertura mínima por dia</div>
          <div className="mini-cob">
            {Object.entries(l.coberturaMinima).map(([d, n]) => <span key={d}>{d} <Contador valor={n} /></span>)}
          </div>
        </div>
      </div>

      <PaineisHome loja={l} />
    </>
  );
}
