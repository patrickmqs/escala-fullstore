"use client";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Ausencia, Colaborador, Escala, Loja, PontoAtencao, Travas } from "@/lib/tipos";
import { ddmm, diaSemana, intervalo, iso, parse } from "@/lib/datas";
import { fmtCob, somaCobertura } from "@/lib/cobertura";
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
  somenteLeitura?: boolean;
  celulasSugestao?: Set<string>; // "colab|data" destacadas para ajuste manual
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
  trava?: "folga" | "trabalho"; fixa: boolean; alerta: boolean; destaque: boolean; semana: boolean; sug: boolean; leitura: boolean; aviso?: string; modo: "alternar" | "travar";
  onAlternar: (c: string, d: string) => void; onTravar: (c: string, d: string) => void;
}
const Cadeado = () => (
  <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden><path d="M8 1a3.5 3.5 0 0 0-3.5 3.5V6H4a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1h-.5V4.5A3.5 3.5 0 0 0 8 1Zm-2 3.5a2 2 0 1 1 4 0V6H6V4.5Z" /></svg>
);
const Alfinete = () => (
  <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden><path d="M9.8 1.2 14.8 6.2l-1.3.4-2.4 2.4.3 3.2-1 1L7 10 3 14l-1-1 4-4-3.5-3.4 1-1 3.2.3L8 2.5l.5-1.3Z" /></svg>
);
const Celula = memo(function Celula(p: CelProps) {
  const atual = `${p.estado}|${p.trava ?? ""}`;
  const ant = useRef(atual);
  const [tick, setTick] = useState(0);
  const [tickTrava, setTickTrava] = useState(0);
  useEffect(() => {
    if (ant.current !== atual) {
      if (ant.current.split("|")[1] !== (p.trava ?? "")) setTickTrava((x) => x + 1);
      ant.current = atual; setTick((x) => x + 1);
    }
  }, [atual, p.trava]);
  const cls = [s.cel, p.indisp ? s.indisp : p.estado === "T" ? s.trab : s.folga, p.trava ? s.travada : "", p.fixa ? s.fixa : "", p.alerta ? s.alerta : "", p.destaque ? s.dest : "", p.semana ? s.semana : "", p.sug ? s.sug : "", p.leitura ? s.leitura : ""].join(" ");
  const texto = p.indisp ? p.estado : p.estado === "T" ? "✔ Trab" : "– Folga";
  const icone = p.trava ? <Cadeado /> : p.fixa ? <Alfinete /> : null;
  const extra = p.aviso ? ` Ponto de atenção: ${p.aviso}` : p.destaque ? " Dia abaixo da cobertura mínima." : "";
  const nome = `${p.colab} ${ddmm(p.data)}: ${texto}${p.trava ? ", travada" : ""}${p.fixa ? ", folga fixa" : ""}.${extra}`;
  const tip = p.indisp ? TITULO[p.estado] : nome;
  return (
    <td className={cls} title={tip}>
      <button id={p.id} type="button" disabled={p.indisp} aria-disabled={p.leitura || undefined} aria-label={nome} title={tip}
        onClick={() => { if (p.leitura) return; if (p.modo === "travar") p.onTravar(p.colab, p.data); else p.onAlternar(p.colab, p.data); }}>
        <span key={tick} className={`${s.conteudo} ${tick ? s.pulso : ""}`}><span>{texto}</span>{icone && <span key={tickTrava} className={`${s.ic} ${tickTrava && p.trava ? s.novoTrava : ""}`} aria-hidden>{icone}</span>}</span>
      </button>
    </td>
  );
});

export default function Grade(p: Props) {
  const dias = useMemo(() => intervalo(p.escala.inicio, p.escala.fim), [p.escala.inicio, p.escala.fim]);
  const alertas = useMemo(() => {
    const m = new Map<string, string>(); const dd = new Set<string>(); const sem = new Map<string, string>();
    const add = (mp: Map<string, string>, k: string, msg: string) => mp.set(k, mp.has(k) ? `${mp.get(k)} | ${msg}` : msg);
    for (const x of p.pontos) {
      const msg = x.mensagem || x.tipo;
      if (x.tipo === "cobertura_minima" && x.data) dd.add(x.data);
      if (x.tipo === "folgas_semana" && x.colaborador && x.data) {
        // ancorado na segunda: destaca a semana inteira da pessoa, de forma suave
        const ini = parse(x.data); ini.setUTCDate(ini.getUTCDate() - ((ini.getUTCDay() + 6) % 7));
        for (let i = 0; i < 7; i++) { const dt = new Date(ini.getTime() + i * 86400000); add(sem, `${x.colaborador}|${iso(dt)}`, msg); }
      } else if (x.colaborador && x.data) add(m, `${x.colaborador}|${x.data}`, msg);
    }
    return { m, dd, sem };
  }, [p.pontos]);
  const pontoCob = useMemo(() => {
    const m = new Map<string, PontoAtencao>();
    for (const x of p.pontos) if (x.tipo === "cobertura_minima" && x.data && x.atual != null && x.minimo != null) m.set(x.data, x);
    return m;
  }, [p.pontos]);
  const meioIds = useMemo(() => new Set(p.colaboradores.filter((c) => c.jornada === "meio").map((c) => c.id)), [p.colaboradores]);
  const aus = p.ausencias || [];
  const abaixo = p.diasAbaixo ?? alertas.dd;

  return (
    <div className={s.wrap} role="region" aria-label="Grade da escala" tabIndex={0}>
      <table className={s.tab}>
        <thead>
          <tr>
            <th className={s.nome} scope="col">Colaborador</th>
            {dias.map((d) => (
              <th key={d} id={`col-${d}`} scope="col" className={`${diaSemana(d) === "dom" ? s.dom : ""} ${abaixo.has(d) ? s.diaAbaixo : ""}`}
                title={abaixo.has(d) ? `Dia abaixo da cobertura mínima${(p.escala.trabalham[d] ?? []).some((id) => meioIds.has(id)) ? ` (meio período conta ${fmtCob(p.loja.pesoMeioPeriodo ?? 1)})` : ""}` : undefined}>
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
                    aviso={alertas.m.get(`${c.id}|${d}`) ?? alertas.sem.get(`${c.id}|${d}`)}
                    semana={alertas.sem.has(`${c.id}|${d}`)} sug={!!p.celulasSugestao?.has(`${c.id}|${d}`)} leitura={!!p.somenteLeitura}
                    destaque={abaixo.has(d)} modo={p.modo} onAlternar={p.onAlternar} onTravar={p.onTravar} />
                );
              })}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th className={s.nome} scope="row">Cobertura (atual/mín.)</th>
            {dias.map((d) => {
              const pt = pontoCob.get(d);
              const n = pt?.atual ?? somaCobertura(p.escala.trabalham[d], p.colaboradores, p.loja);
              const m = pt?.minimo ?? p.loja.coberturaMinima[diaSemana(d)];
              const baixo = n < m;
              const meio = (p.escala.trabalham[d] ?? []).some((id) => meioIds.has(id));
              return (
                <td key={d} className={`${s.cob} ${baixo ? s.cobBaixo : ""}`}
                  title={meio ? `Cobertura ${fmtCob(n)} de ${fmtCob(m)}. Meio período conta ${fmtCob(p.loja.pesoMeioPeriodo ?? 1)}.` : undefined}>
                  {baixo ? "⚠ " : ""}{fmtCob(n)}/{fmtCob(m)}
                </td>
              );
            })}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
