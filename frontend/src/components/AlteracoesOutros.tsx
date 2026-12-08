"use client";
import { useCallback, useRef, useState } from "react";
import Modal from "./Modal";
import { DiffOutros } from "@/lib/diffEscala";
import { ddmm, diaSemana } from "@/lib/datas";

export type Decisao = "aceitar" | "recusar" | "cancelar";

// Hook: pedir(diff, nome) abre o modal e resolve com a decisão; `modal` deve ser renderizado pela página.
export function useDecisaoAlteracoes() {
  const [aberto, setAberto] = useState<{ diff: DiffOutros; nomeAlvo: string } | null>(null);
  const resolver = useRef<((d: Decisao) => void) | null>(null);
  const pedir = useCallback((diff: DiffOutros, nomeAlvo: string) =>
    new Promise<Decisao>((res) => { resolver.current = res; setAberto({ diff, nomeAlvo }); }), []);
  const decidir = useCallback((d: Decisao) => {
    const r = resolver.current; resolver.current = null; setAberto(null); r?.(d);
  }, []);
  const modal = aberto ? <AlteracoesOutros diff={aberto.diff} nomeAlvo={aberto.nomeAlvo} onDecidir={decidir} /> : null;
  return { pedir, modal, pendente: !!aberto };
}

export default function AlteracoesOutros({ diff, nomeAlvo, onDecidir }: {
  diff: DiffOutros; nomeAlvo: string; onDecidir: (d: Decisao) => void;
}) {
  const plural = (n: number, s: string, p: string) => `${n} ${n === 1 ? s : p}`;
  return (
    <Modal titulo="A sugestão altera a escala de outras pessoas" descricaoId="alt-outros-desc" largo onFechar={() => onDecidir("cancelar")}>
      <div id="alt-outros-desc">
        <p>Para encaixar {nomeAlvo} e manter a cobertura mínima e as regras, a sugestão também mudou dias de outros colaboradores.
          Confira abaixo e escolha se quer aplicar essas mudanças.</p>
        <p><strong>{plural(diff.total, "alteração", "alterações")} em {plural(diff.pessoas, "colaborador", "colaboradores")}.</strong></p>
      </div>
      <div style={{ maxHeight: "40vh", overflowY: "auto" }}>
        {diff.porColaborador.map((c) => (
          <section key={c.id} style={{ marginBottom: 10 }}>
            <h3 style={{ margin: "0 0 4px" }}>{c.nome} <span className="badge roxo">{plural(c.mudancas.length, "mudança", "mudanças")}</span></h3>
            <ul className="lista">
              {c.mudancas.map((m) => (
                <li key={m.data}>{ddmm(m.data)} ({diaSemana(m.data)}): {m.de} → {m.para}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <p className="dica" style={{ fontSize: "0.9em" }}>
        <strong>Não aceitar</strong> mantém as linhas dos outros como estavam e aplica só a de {nomeAlvo}; podem ficar pontos de atenção pendentes.
        <strong> Cancelar</strong> (ou Esc) decide depois: nada é aplicado e tudo continua como antes.
      </p>
      <div className="modal-acoes">
        <button type="button" className="btn ghost" data-autofoco autoFocus onClick={() => onDecidir("cancelar")}>Cancelar (decidir depois)</button>
        <button type="button" className="btn sec" onClick={() => onDecidir("recusar")}>Não aceitar</button>
        <button type="button" className="btn" onClick={() => onDecidir("aceitar")}>Aceitar alterações</button>
      </div>
    </Modal>
  );
}
