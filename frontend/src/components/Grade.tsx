"use client";
import { memo, useMemo } from "react";
import { Ausencia, Colaborador, Escala, Loja, PontoAtencao, Travas } from "@/lib/tipos";
import { ddmm, diaSemana, intervalo } from "@/lib/datas";
import s from "./Grade.module.css";

interface Props {
  colaboradores: Colaborador[];
  escala: Escala;
  loja: Loja;
  travas: Travas;
  pontos: PontoAtencao[];
  ausencias?: Ausencia[];
  destaqueId?: string | null;
  modo: "alternar" | "travar";
  diasAbaixo?: Set<string>;
  onAlternar: (c: string, d: string) => void;
  onTravar: (c: string, d: string) => void;
}

// Só para MOSTRAR por que a célula está bloqueada (a regra em si é da API).
function motivoIndisp(c: Colaborador, d: string, aus: Ausencia[]): string | null {
  if (d < c.admissao) return "Adm";
  if (c.desligamento && d > c.desligamento) return "Deslig";
  if (c.ferias.some((f) => d >= f.inicio && d <= f.fim)) return "Férias";
  const a = aus.find((x) => x.colaborador === c.id && d >= x.inicio && d <= x.fim);
  if (a) return a.motivo === "atestado" ? "Atest" : "Impr";
  return null;
}
const TITULO: Record<string, string> = { Adm: "Ainda não admitido", Deslig: "Já desligado", Férias: "Férias", Atest: "Atestado", Impr: "Imprevisto" };

interface CelProps {
  id: string; colab: string; data: string; estado: "T" | "F" | string; indisp: boolean;
  trava?: "folga" | "trabalho"; fixa: boolean; alerta: boolean; destaque: boolean; modo: "alternar" | "travar";
  onAlternar: (c: string, d: string) => void; onTravar: (c: string, d: string) => void;
}
const Celula = memo(function Celula(p: CelProps) {
  const cls = [s.cel, p.indisp ? s.indisp : p.estado === "T" ? s.trab : s.folga, p.alerta ? s.alerta : "", p.destaque ? s.dest : ""].join(" ");
  const texto = p.indisp ? p.estado : p.estado === "T" ? "✔ Trab" : "– Folga";
  const icone = p.trava ? "🔒" : p.fixa ? "📌" : "";
  const nome = `${p.colab} ${ddmm(p.data)}: ${texto}${p.trava ? ", travada" : ""}${p.fixa ? ", folga fixa" : ""}`;
  return (
    <td className={cls}>
      <button id={p.id} type="button" disabled={p.indisp} aria-label={nome} title={p.indisp ? TITULO[p.estado] : nome}
        onClick={() => (p.modo === "travar" ? p.onTravar(p.colab, p.data) : p.onAlternar(p.colab, p.data))}>
        <span>{texto}</span>{icone && <span className={s.ic} aria-hidden>{icone}</span>}
      </button>
    </td>
  );
});

export default function Grade(p: Props) {
  const dias = useMemo(() => intervalo(p.escala.inicio, p.escala.fim), [p.escala.inicio, p.escala.fim]);
  const alertas = useMemo(() => {
    const m = new Set<string>(); const dd = new Set<string>();
    for (const x of p.pontos) {
      if (x.colaborador && x.data) m.add(`${x.colaborador}|${x.data}`);
      if (x.tipo === "cobertura_minima" && x.data) dd.add(x.data);
    }
    return { m, dd };
  }, [p.pontos]);
  const aus = p.ausencias || [];

  return (
    <div className={s.wrap} role="region" aria-label="Grade da escala" tabIndex={0}>
      <table className={s.tab}>
        <thead>
          <tr>
            <th className={s.nome} scope="col">Colaborador</th>
            {dias.map((d) => (
              <th key={d} id={`col-${d}`} scope="col" className={`${diaSemana(d) === "dom" ? s.dom : ""} ${p.diasAbaixo?.has(d) ? s.diaAbaixo : ""}`}>
                {diaSemana(d)}<br />{ddmm(d)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {p.colaboradores.map((c) => (
            <tr key={c.id} className={p.destaqueId === c.id ? s.novo : ""}>
              <th className={s.nome} scope="row">
                {c.nome}<small> {c.regime}{c.jornada === "meio" ? " · meio" : ""}</small>
              </th>
              {dias.map((d) => {
                const ind = motivoIndisp(c, d, aus);
                const trab = !!p.escala.trabalham[d]?.includes(c.id);
                return (
                  <Celula key={d} id={`cel-${c.id}-${d}`} colab={c.id} data={d} indisp={!!ind}
                    estado={ind ?? (trab ? "T" : "F")} trava={p.travas[c.id]?.[d]}
                    fixa={c.folgasFixas.includes(diaSemana(d))} alerta={alertas.m.has(`${c.id}|${d}`)}
                    destaque={!!p.diasAbaixo?.has(d)} modo={p.modo} onAlternar={p.onAlternar} onTravar={p.onTravar} />
                );
              })}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th className={s.nome} scope="row">Cobertura (atual/mín.)</th>
            {dias.map((d) => {
              const n = p.escala.trabalham[d]?.length ?? 0, m = p.loja.coberturaMinima[diaSemana(d)];
              const baixo = n < m;
              return (
                <td key={d} className={`${s.cob} ${baixo ? s.cobBaixo : ""}`}>
                  {baixo ? "⚠ " : ""}{n}/{m}
                </td>
              );
            })}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
