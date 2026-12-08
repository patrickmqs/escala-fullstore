// Motor de regras: funcao pura verificar(escala, loja, colaboradores) -> PontoAtencao[]
import { diaSemana, intervalo, semanasDoPeriodo } from './datas.js';
import { MAX_SEGUIDOS, regimePorId, regimeProibido } from './regimes.js';

export const CONTA_GERENTE = true; // P1
export const PESO_MEIO_PERIODO = 0.5; // P2: meio periodo vale metade da carga padrao

/** Unica fonte de verdade do peso de um colaborador na cobertura (0 se o gerente nao conta). */
export function pesoCobertura(c) {
  if (c.cargo === 'gerente' && !CONTA_GERENTE) return 0;
  return c.jornada === 'meio' ? PESO_MEIO_PERIODO : 1;
}

/** Numero em pt-BR (virgula decimal): 4.5 -> "4,5". */
export const fmtNum = (n) => String(Math.round(n * 100) / 100).replace('.', ',');

export function disponivel(c, data) {
  if (c.admissao && data < c.admissao) return false;
  if (c.desligamento && data > c.desligamento) return false;
  for (const f of c.ferias ?? []) if (data >= f.inicio && data <= f.fim) return false;
  for (const a of c.ausencias ?? []) if (data >= a.inicio && data <= a.fim) return false;
  return true;
}

export function verificar(escala, loja, colaboradores) {
  const inicio = escala.inicio ?? loja.periodo.inicio;
  const fim = escala.fim ?? loja.periodo.fim;
  const dias = intervalo(inicio, fim);
  const semanas = semanasDoPeriodo(inicio, fim);
  const sets = new Map(dias.map((d) => [d, new Set(escala.trabalham?.[d] ?? [])]));
  const trabalha = (c, d) => sets.get(d).has(c.id);
  const pontos = [];

  for (const c of colaboradores) {
    const reg = regimePorId(c.regime);
    if (regimeProibido(reg)) {
      pontos.push({ tipo: 'regime_proibido', data: null, colaborador: c.id, mensagem: `${c.nome}: regime ${c.regime} é proibido.` });
    }
    const meta = Math.min(reg?.trabalho ?? 5, MAX_SEGUIDOS);
    const disp = new Map(dias.map((d) => [d, disponivel(c, d)]));

    // Regra 5 e folga fixa
    for (const d of dias) {
      if (!trabalha(c, d)) continue;
      if (!disp.get(d)) pontos.push({ tipo: 'indisponivel', data: d, colaborador: c.id, mensagem: `${c.nome} escalado(a) em dia indisponível.` });
      else if ((c.folgasFixas ?? []).includes(diaSemana(d))) {
        pontos.push({ tipo: 'folga_fixa', data: d, colaborador: c.id, mensagem: `${c.nome} escalado(a) em dia de folga fixa.` });
      }
    }
    // Regra 1: so em semana totalmente disponivel
    for (const s of semanas) {
      if (!s.dias.every((d) => disp.get(d))) continue;
      const n = s.dias.filter((d) => trabalha(c, d)).length;
      if (n !== meta) pontos.push({ tipo: 'folgas_semana', data: s.segunda, colaborador: c.id, mensagem: `${c.nome} trabalha ${n} dias na semana (esperado ${meta}).` });
    }
    // Regra 2: indisponivel conta como sem trabalho
    let seq = 0;
    for (const d of dias) {
      if (trabalha(c, d) && disp.get(d)) {
        seq++;
        if (seq === MAX_SEGUIDOS + 1) pontos.push({ tipo: 'dias_seguidos', data: d, colaborador: c.id, mensagem: `${c.nome} passa de ${MAX_SEGUIDOS} dias seguidos.` });
      } else seq = 0;
    }
    // Regra 3
    const domingos = dias.filter((d) => diaSemana(d) === 'dom');
    if (domingos.length && !domingos.some((d) => !(trabalha(c, d) && disp.get(d)))) {
      pontos.push({ tipo: 'domingo_no_mes', data: null, colaborador: c.id, mensagem: `${c.nome} não tem domingo de folga no período.` });
    }
  }

  // Regra 4: conta so quem esta na escala e disponivel
  for (const d of dias) {
    const minimo = loja.coberturaMinima[diaSemana(d)];
    let atual = 0;
    for (const c of colaboradores) {
      if (!sets.get(d).has(c.id) || !disponivel(c, d)) continue;
      atual += pesoCobertura(c);
    }
    if (atual < minimo) {
      pontos.push({ tipo: 'cobertura_minima', data: d, colaborador: null, faltam: minimo - atual, minimo, atual, mensagem: `Cobertura ${fmtNum(atual)}/${minimo} em ${d}.` });
    }
  }
  return pontos;
}
