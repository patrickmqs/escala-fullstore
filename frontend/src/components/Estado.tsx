"use client";
import type { ReactNode } from "react";

export function Carregando({ texto = "Carregando...", tipo = "cards" }: { texto?: string; tipo?: "cards" | "tabela" | "grade" }) {
  return (
    <div role="status" aria-busy="true" aria-label={texto}>
      <span className="sr-only">{texto}</span>
      {tipo === "cards" && (
        <>
          <div className="sk" style={{ height: 150, borderRadius: 18, marginBottom: 20 }} />
          <div className="sk-cards">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="sk-card"><div className="sk" style={{ height: 12, width: "50%" }} /><div className="sk" style={{ height: 28, width: "80%" }} /></div>
            ))}
          </div>
        </>
      )}
      {tipo === "tabela" && (
        <div className="sk-tabela">
          <div className="sk" style={{ height: 18, width: "100%" }} />
          {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="sk" style={{ height: 30 }} />)}
        </div>
      )}
      {tipo === "grade" && (
        <div className="sk-grade" aria-hidden>
          {Array.from({ length: 6 * 15 }).map((_, i) => <div key={i} className="sk" />)}
        </div>
      )}
    </div>
  );
}

export function Erro({ erro, onRetry }: { erro: string; onRetry?: () => void }) {
  return (
    <div className="estado erro-e" role="alert">
      <svg className="ilus-e" viewBox="0 0 120 120" aria-hidden fill="none">
        <circle cx="60" cy="60" r="48" fill="hsl(0 84% 60% / .12)" />
        <path d="M60 28 94 88H26L60 28Z" fill="#fff" stroke="hsl(0 70% 38%)" strokeWidth="5" strokeLinejoin="round" />
        <path d="M60 50v18" stroke="hsl(0 70% 38%)" strokeWidth="6" strokeLinecap="round" />
        <circle cx="60" cy="78" r="3.5" fill="hsl(0 70% 38%)" />
      </svg>
      <strong>Algo deu errado</strong>
      <p>{erro}</p>
      {onRetry && <button className="btn" type="button" onClick={onRetry}>Tentar de novo</button>}
    </div>
  );
}

export function Vazio({ titulo, texto, children }: { titulo: string; texto?: string; children?: ReactNode }) {
  return (
    <div className="estado">
      <svg className="ilus-e" viewBox="0 0 120 120" aria-hidden fill="none">
        <circle cx="60" cy="60" r="48" fill="hsl(275 70% 85% / .45)" />
        <rect x="30" y="38" width="60" height="46" rx="8" fill="#fff" stroke="hsl(275 98% 35%)" strokeWidth="4" />
        <path d="M30 52h60" stroke="hsl(275 98% 35%)" strokeWidth="4" />
        <circle cx="76" cy="84" r="14" fill="hsl(163 82% 61%)" />
        <path d="M76 77v14M69 84h14" stroke="hsl(264 52% 14%)" strokeWidth="4" strokeLinecap="round" />
      </svg>
      <strong>{titulo}</strong>
      {texto && <p>{texto}</p>}
      {children}
    </div>
  );
}
