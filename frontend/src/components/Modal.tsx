"use client";
import { ReactNode, useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";

const FOCAVEL = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

let modaisAbertos = 0;
let overflowOriginal = "";
const pilha: object[] = [];

// Modal acessível: role=dialog, foco preso, Esc fecha, foco volta ao elemento que abriu.
export default function Modal({ titulo, onFechar, children, largo, descricaoId }: {
  titulo: string; onFechar: () => void; children: ReactNode; largo?: boolean; descricaoId?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const idTit = useId();
  const fechar = useRef(onFechar);
  fechar.current = onFechar;

  useEffect(() => {
    const origem = document.activeElement as HTMLElement | null;
    const raiz = ref.current!;
    const lista = () => Array.from(raiz.querySelectorAll<HTMLElement>(FOCAVEL));
    (raiz.querySelector<HTMLElement>("[data-autofoco]") ?? lista()[0] ?? raiz).focus();
    // contador global: com popups sobrepostos, só o último a fechar devolve o scroll da página
    if (modaisAbertos++ === 0) { overflowOriginal = document.body.style.overflow; document.body.style.overflow = "hidden"; }
    // pilha: com um popup sobre o outro, só o de cima trata Esc e Tab
    const eu = {}; pilha.push(eu);
    function tecla(e: KeyboardEvent) {
      if (pilha[pilha.length - 1] !== eu) return;
      if (e.key === "Escape") { e.stopPropagation(); fechar.current(); return; }
      if (e.key !== "Tab") return;
      const l = lista();
      if (!l.length) { e.preventDefault(); return; }
      const a = document.activeElement;
      if (e.shiftKey && (a === l[0] || !raiz.contains(a))) { e.preventDefault(); l[l.length - 1].focus(); }
      else if (!e.shiftKey && (a === l[l.length - 1] || !raiz.contains(a))) { e.preventDefault(); l[0].focus(); }
    }
    document.addEventListener("keydown", tecla, true);
    return () => {
      document.removeEventListener("keydown", tecla, true);
      pilha.splice(pilha.indexOf(eu), 1);
      if (--modaisAbertos === 0) document.body.style.overflow = overflowOriginal;
      origem?.focus?.();
    };
  }, []);

  const conteudo = (
    <div className="modal-fundo" onMouseDown={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div ref={ref} className={`modal ${largo ? "largo" : ""}`} role="dialog" aria-modal="true" aria-labelledby={idTit} aria-describedby={descricaoId} tabIndex={-1}>
        <div className="modal-cab">
          <h2 id={idTit}>{titulo}</h2>
          <button type="button" className="btn ghost modal-x" onClick={onFechar} aria-label="Fechar">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
  // Portal no <body>: um ancestral com transform/animation (template.tsx, linhas da tabela)
  // faria o position:fixed do fundo se prender a ele, cortando a janela e travando o scroll.
  return typeof document === "undefined" ? conteudo : createPortal(conteudo, document.body);
}
