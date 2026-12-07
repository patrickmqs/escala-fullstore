// Datas como strings AAAA-MM-DD, calculadas em UTC (sem efeito de fuso).
export const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];
export const ORDEM_SEMANA = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'];

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const BR = /^(\d{2})\/(\d{2})\/(\d{4})$/;

function valida(a, m, d) {
  const dt = new Date(Date.UTC(a, m - 1, d));
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** Aceita AAAA-MM-DD ou DD/MM/AAAA. Vazio vira null. Invalido vira null. */
export function parseData(texto) {
  const t = String(texto ?? '').trim();
  if (!t) return null;
  let m = ISO.exec(t);
  if (m && valida(+m[1], +m[2], +m[3])) return t;
  m = BR.exec(t);
  if (m && valida(+m[3], +m[2], +m[1])) return `${m[3]}-${m[2]}-${m[1]}`;
  return null;
}

export const dataValida = (t) => typeof t === 'string' && ISO.test(t) && parseData(t) === t;

const paraDate = (iso) => new Date(`${iso}T00:00:00Z`);
const paraIso = (dt) => dt.toISOString().slice(0, 10);

export function somarDias(iso, n) {
  const dt = paraDate(iso);
  dt.setUTCDate(dt.getUTCDate() + n);
  return paraIso(dt);
}

export const diaSemana = (iso) => DIAS[paraDate(iso).getUTCDay()];

export function intervalo(inicio, fim) {
  const r = [];
  for (let d = inicio; d <= fim; d = somarDias(d, 1)) r.push(d);
  return r;
}

export function segundaDaSemana(iso) {
  const i = ORDEM_SEMANA.indexOf(diaSemana(iso));
  return somarDias(iso, -i);
}

/** Agrupa os dias do periodo por semana (segunda a domingo). */
export function semanasDoPeriodo(inicio, fim) {
  const mapa = new Map();
  for (const d of intervalo(inicio, fim)) {
    const s = segundaDaSemana(d);
    if (!mapa.has(s)) mapa.set(s, []);
    mapa.get(s).push(d);
  }
  return [...mapa.entries()].map(([segunda, dias]) => ({ segunda, dias }));
}
