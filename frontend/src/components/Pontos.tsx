"use client";
import { Colaborador, PontoAtencao, TipoPonto } from "@/lib/tipos";
import { ddmm } from "@/lib/datas";

const ROTULO: Record<TipoPonto, string> = {
  folgas_semana: "Folgas da semana fora do regime", dias_seguidos: "Mais de 5 dias seguidos",
  domingo_no_mes: "Nenhum domingo de folga no mês", cobertura_minima: "Cobertura abaixo do mínimo",
  indisponivel: "Escalado sem estar disponível", folga_fixa: "Folga fixa violada", regime_proibido: "Regime proibido",
};

export function irPara(p: PontoAtencao) {
  const alvo = (p.colaborador && p.data && document.getElementById(`cel-${p.colaborador}-${p.data}`)) ||
    (p.data && document.getElementById(`col-${p.data}`));
  if (alvo) { alvo.scrollIntoView({ block: "center", inline: "center", behavior: "smooth" }); (alvo as HTMLElement).focus?.(); }
}

export default function Pontos({ pontos, colaboradores, verificando, erro }: {
  pontos: PontoAtencao[]; colaboradores: Colaborador[]; verificando: boolean; erro: string | null;
}) {
  const nome = (id: string | null) => colaboradores.find((c) => c.id === id)?.nome ?? id;
  const grupos = new Map<TipoPonto, PontoAtencao[]>();
  pontos.forEach((p) => grupos.set(p.tipo, [...(grupos.get(p.tipo) || []), p]));
  return (
    <aside className="card" aria-label="Pontos de atenção" aria-live="polite">
      <h2>Pontos de atenção ({pontos.length}){verificando ? " · verificando..." : ""}</h2>
      {erro && <p className="erro">Não foi possível verificar: {erro}</p>}
      {pontos.length === 0 && !erro && <p>✔ Nenhum ponto de atenção.</p>}
      {[...grupos.entries()].map(([tipo, lista]) => (
        <section key={tipo}>
          <h3 style={{ fontSize: 14, margin: "8px 0 4px" }}>⚠ {ROTULO[tipo] ?? tipo} ({lista.length})</h3>
          <ul className="lista">
            {lista.map((p, i) => (
              <li key={i}>
                <button type="button" className="link" onClick={() => irPara(p)}>
                  {p.data ? ddmm(p.data) : "Mês"}{p.colaborador ? ` · ${nome(p.colaborador)}` : ""}
                </button>
                {p.mensagem ? ` — ${p.mensagem}` : ""}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </aside>
  );
}
