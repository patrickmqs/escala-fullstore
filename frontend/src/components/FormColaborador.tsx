"use client";
import { DIAS, Dia, NovoColaborador, Regime } from "@/lib/tipos";

// Campos do colaborador, compartilhados entre o cadastro e a edição em janela.
// Componente controlado: quem usa guarda o valor, os erros por campo e os botões.
export default function FormColaborador({ valor, onChange, regimes, campos, prefixo = "col", comDesligamento }: {
  valor: NovoColaborador;
  onChange: (v: NovoColaborador) => void;
  regimes: Regime[];
  campos: Record<string, string>;
  prefixo?: string;
  comDesligamento?: boolean;
}) {
  const f = valor;
  const reg = regimes.find((r) => r.id === f.regime);
  const limiteFolgas = reg?.folga ?? 0;
  const noLimite = !!reg && f.folgasFixas.length >= limiteFolgas;
  const set = <K extends keyof NovoColaborador>(k: K, v: NovoColaborador[K]) => onChange({ ...f, [k]: v });
  const alternaDia = (d: Dia) => {
    if (f.folgasFixas.includes(d)) return set("folgasFixas", f.folgasFixas.filter((x) => x !== d));
    if (noLimite) return; // regime já tem todas as folgas fixas que permite
    set("folgasFixas", [...f.folgasFixas, d]);
  };
  function trocarRegime(id: string) {
    const novo = regimes.find((r) => r.id === id);
    onChange({ ...f, regime: id, folgasFixas: novo ? f.folgasFixas.slice(0, novo.folga) : f.folgasFixas });
  }
  const i = (s: string) => `${prefixo}-${s}`;

  return (
    <>
      <div className="campo"><label htmlFor={i("nome")}>Nome</label>
        <input id={i("nome")} data-autofoco value={f.nome} onChange={(e) => set("nome", e.target.value)} aria-invalid={!!campos.nome} />
        {campos.nome && <div className="erro">{campos.nome}</div>}</div>
      <div className="campo"><label htmlFor={i("cargo")}>Cargo</label>
        <select id={i("cargo")} value={f.cargo} onChange={(e) => set("cargo", e.target.value as "gerente" | "vendedor")} aria-invalid={!!campos.cargo}>
          <option value="vendedor">Vendedor</option><option value="gerente">Gerente</option></select>
        {campos.cargo && <div className="erro">{campos.cargo}</div>}</div>
      <div className="campo"><label htmlFor={i("adm")}>Data de admissão</label>
        <input id={i("adm")} type="date" value={f.admissao} onChange={(e) => set("admissao", e.target.value)} aria-invalid={!!campos.admissao} />
        {campos.admissao && <div className="erro">{campos.admissao}</div>}</div>
      <div className="campo"><label htmlFor={i("reg")}>Regime</label>
        <select id={i("reg")} value={f.regime} onChange={(e) => trocarRegime(e.target.value)} aria-invalid={!!campos.regime}>
          {regimes.map((r) => <option key={r.id} value={r.id}>{r.rotulo} ({r.trabalho} dias de trabalho, {r.folga} de folga)</option>)}</select>
        {campos.regime && <div className="erro">{campos.regime}</div>}</div>
      <div className="campo"><label htmlFor={i("jor")}>Jornada</label>
        <select id={i("jor")} value={f.jornada} onChange={(e) => set("jornada", e.target.value as "integral" | "meio")} aria-invalid={!!campos.jornada}>
          <option value="integral">Integral</option><option value="meio">Meio período</option></select>
        {campos.jornada && <div className="erro">{campos.jornada}</div>}</div>
      {comDesligamento && (
        <div className="campo"><label htmlFor={i("desl")}>Desligamento (opcional)</label>
          <input id={i("desl")} type="date" value={f.desligamento ?? ""} onChange={(e) => set("desligamento", e.target.value || null)} aria-invalid={!!campos.desligamento} />
          {campos.desligamento && <div className="erro">{campos.desligamento}</div>}</div>
      )}
      <fieldset className="campo largo" style={{ border: 0, padding: 0, margin: "0 0 14px" }}>
        <legend style={{ fontWeight: 600, padding: 0, marginBottom: 6 }}>
          Folgas fixas ({f.folgasFixas.length} de {reg?.folga ?? "—"} permitidas no regime {reg?.rotulo ?? ""})
        </legend>
        {DIAS.map((d) => {
          const marcado = f.folgasFixas.includes(d);
          const bloqueado = !marcado && noLimite;
          return (
            <button key={d} type="button" className="chip" aria-pressed={marcado} disabled={bloqueado}
              title={bloqueado ? `O regime ${reg?.rotulo} permite no máximo ${limiteFolgas} folgas fixas. Desmarque uma para escolher outra.` : undefined}
              onClick={() => alternaDia(d)}>{d}</button>
          );
        })}
        {noLimite && <div className="ajuda" role="status">Limite de {limiteFolgas} folgas fixas atingido. Desmarque um dia para trocar.</div>}
        {campos.folgasFixas && <div className="erro">{campos.folgasFixas}</div>}
      </fieldset>
      <div className="campo largo"><label htmlFor={i("an")}>Anotação</label>
        <textarea id={i("an")} rows={2} value={f.anotacao} onChange={(e) => set("anotacao", e.target.value)} />
        {campos.anotacao && <div className="erro">{campos.anotacao}</div>}</div>
    </>
  );
}

// Validação de tela mínima (a regra de negócio é do backend, que devolve `campos` no 422).
export function validarBasico(f: NovoColaborador, regimes: Regime[]): Record<string, string> {
  const c: Record<string, string> = {};
  const reg = regimes.find((r) => r.id === f.regime);
  if (!f.nome.trim()) c.nome = "Informe o nome.";
  if (!f.admissao) c.admissao = "Informe a data de admissão.";
  if (reg && f.folgasFixas.length > reg.folga) c.folgasFixas = `No regime ${reg.rotulo} são no máximo ${reg.folga} folgas fixas.`;
  return c;
}
