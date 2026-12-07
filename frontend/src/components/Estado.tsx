"use client";
export function Carregando({ texto = "Carregando..." }: { texto?: string }) {
  return <p role="status">{texto}</p>;
}
export function Erro({ erro, onRetry }: { erro: string; onRetry?: () => void }) {
  return (
    <div className="erro-box" role="alert">
      <strong>Algo deu errado.</strong> {erro}{" "}
      {onRetry && <button className="btn sec" type="button" onClick={onRetry}>Tentar de novo</button>}
    </div>
  );
}
