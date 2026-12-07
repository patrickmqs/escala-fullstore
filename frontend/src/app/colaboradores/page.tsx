"use client";
import Link from "next/link";
import { api } from "@/lib/api";
import { useCarregar } from "@/lib/useCarregar";
import { ddmm } from "@/lib/datas";
import { Carregando, Erro } from "@/components/Estado";
import { Colaborador } from "@/lib/tipos";

function status(c: Colaborador): string {
  const p: string[] = [];
  c.ferias.forEach((f) => p.push(`Férias ${ddmm(f.inicio)} a ${ddmm(f.fim)}`));
  if (c.admissao > "2027-03-01") p.push(`Admissão ${ddmm(c.admissao)}`);
  if (c.desligamento) p.push(`Desligamento ${ddmm(c.desligamento)}`);
  return p.join("; ") || "Ativo";
}

export default function Lista() {
  const { dados, erro, carregando, recarregar } = useCarregar(api.colaboradores);
  return (
    <>
      <div className="linha"><h1 style={{ margin: 0 }}>Colaboradores</h1>
        <Link className="btn" href="/colaboradores/novo">Novo colaborador</Link></div>
      {carregando && <Carregando />}
      {erro && <Erro erro={erro} onRetry={recarregar} />}
      {dados && dados.length === 0 && <p>Nenhum colaborador cadastrado.</p>}
      {dados && dados.length > 0 && (
        <table className="simples">
          <thead><tr><th>Nome</th><th>Cargo</th><th>Regime</th><th>Jornada</th><th>Folgas fixas</th><th>Status</th></tr></thead>
          <tbody>
            {dados.map((c) => (
              <tr key={c.id}>
                <td>{c.nome}</td><td>{c.cargo}</td><td>{c.regime}</td>
                <td>{c.jornada === "meio" ? "Meio período" : "Integral"}</td>
                <td>{c.folgasFixas.join(", ") || "—"}</td><td>{status(c)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
