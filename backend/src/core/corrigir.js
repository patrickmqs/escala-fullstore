// Correcoes sugeridas para os pontos de atencao. Nao grava nada.
// Para cada ponto, gera mudancas candidatas (virar uma celula, ou trocar um dia por outro na mesma
// semana), avalia cada uma com verificar() e fica com a que resolve o ponto sem criar pontos novos.
import { diaSemana, intervalo, semanasDoPeriodo, somarDias } from './datas.js';
import { MAX_SEGUIDOS, regimePorId } from './regimes.js';
import { travaDe } from './sugerir.js';
import { disponivel, verificar } from './verificar.js';

const chave = (p) => `${p.tipo}|${p.data ?? ''}|${p.colaborador ?? ''}`;
const peso = (p) => (p.tipo === 'cobertura_minima' ? p.faltam : 1);
const dm = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const NOMES_DIA = { seg: 'segunda', ter: 'terça', qua: 'quarta', qui: 'quinta', sex: 'sexta', sab: 'sábado', dom: 'domingo' };

function criarModelo({ loja, colaboradores, escala, travas }) {
  const inicio = escala.inicio ?? loja.periodo.inicio;
  const fim = escala.fim ?? loja.periodo.fim;
  const dias = intervalo(inicio, fim);
  const semanaDe = new Map();
  for (const s of semanasDoPeriodo(inicio, fim)) for (const d of s.dias) semanaDe.set(d, s.dias);
  const porId = new Map(colaboradores.map((c) => [c.id, c]));
  const trab0 = new Map(dias.map((d) => [d, new Set(escala.trabalham?.[d] ?? [])]));
  const clonar = (t) => new Map([...t].map(([d, s]) => [d, new Set(s)]));
  const paraEscala = (t) => ({
    loja: escala.loja, inicio, fim,
    trabalham: Object.fromEntries(dias.filter((d) => t.get(d).size).map((d) => [d, [...t.get(d)]])),
  });
  const avaliar = (t) => verificar(paraEscala(t), loja, colaboradores);
  return {
    loja, colaboradores, travas, dias, semanaDe, porId, trab0, clonar, avaliar,
    nome: (id) => porId.get(id)?.nome ?? id,
    podeLigar: (c, d) => disponivel(c, d) && travaDe(c, d, travas) !== 'folga',
    podeDesligar: (c, d) => travas?.[c.id]?.[d] !== 'trabalho',
    mudanca: (c, d, liga) => ({
      colaborador: c.id, data: d,
      de: liga ? 'folga' : 'trabalha',
      para: liga ? 'trabalha' : (disponivel(c, d) ? 'folga' : 'ausente'),
    }),
    aplicar: (t, muds) => { for (const m of muds) t.get(m.data)[m.para === 'trabalha' ? 'add' : 'delete'](m.colaborador); },
  };
}

/** Pontos de `depois` que nao existiam em `base` (ou cuja cobertura piorou). */
function pontosNovos(depois, base) {
  return depois.filter((p) => !(base.has(chave(p)) && peso(p) <= base.get(chave(p))));
}

/** Melhor jeito de colocar alguem para trabalhar em `d`, sem criar pontos novos se possivel. */
function melhorCobertura(M, t, d, base) {
  let melhor = null;
  const semana = M.semanaDe.get(d);
  for (const c of M.colaboradores) {
    if (t.get(d).has(c.id) || !M.podeLigar(c, d)) continue;
    const naSemana = semana.filter((x) => t.get(x).has(c.id)).length;
    const opcoes = [[M.mudanca(c, d, true)]];
    for (const j of semana) if (j !== d && t.get(j).has(c.id) && M.podeDesligar(c, j)) opcoes.push([M.mudanca(c, d, true), M.mudanca(c, j, false)]);
    for (const muds of opcoes) {
      const t2 = M.clonar(t); M.aplicar(t2, muds);
      const pts = M.avaliar(t2);
      const falta = pts.find((p) => p.tipo === 'cobertura_minima' && p.data === d)?.faltam ?? 0;
      const custo = pontosNovos(pts, base).length * 100 + falta * 10 + muds.length;
      const desempate = naSemana;
      if (!melhor || custo < melhor.custo || (custo === melhor.custo && (desempate < melhor.desempate || (desempate === melhor.desempate && c.id < melhor.id)))) {
        melhor = { muds, custo, desempate, id: c.id };
      }
    }
  }
  return melhor;
}

/** Cobre, em sequencia, os buracos de cobertura criados pelas mudancas. */
function completar(M, t, base, muds) {
  for (let rodada = 0; rodada < 6; rodada++) {
    const novos = pontosNovos(M.avaliar(t), base).filter((p) => p.tipo === 'cobertura_minima');
    if (!novos.length) break;
    const m = melhorCobertura(M, t, novos[0].data, base);
    if (!m) break;
    M.aplicar(t, m.muds); muds.push(...m.muds);
  }
}

/** Avalia candidatos (listas de mudancas): pre-ranqueia sem cobertura e completa so os melhores. */
function escolher(M, candidatos, base, alvo) {
  const resolvido = (pts) => !pts.some((p) => chave(p) === alvo);
  const avaliados = candidatos.map((muds) => {
    const t = M.clonar(M.trab0); M.aplicar(t, muds);
    const pts = M.avaliar(t);
    const novosFora = pontosNovos(pts, base).filter((p) => p.tipo !== 'cobertura_minima').length;
    return { muds: [...muds], t, rank: (resolvido(pts) ? 0 : 1000) + novosFora * 10 + muds.length };
  }).sort((a, b) => a.rank - b.rank).slice(0, 4);
  let melhor = null;
  for (const a of avaliados) {
    completar(M, a.t, base, a.muds);
    const pts = M.avaliar(a.t);
    const custo = (resolvido(pts) ? 0 : 1000) + pontosNovos(pts, base).length * 10 + a.muds.length;
    if (!melhor || custo < melhor.custo) melhor = { ...a, custo };
  }
  return melhor;
}

function candidatosRemocao(M, colab, dia, { trocar = true } = {}) {
  if (!M.trab0.get(dia)?.has(colab.id) || !M.podeDesligar(colab, dia)) return [];
  const lista = [[M.mudanca(colab, dia, false)]];
  if (trocar) {
    for (const j of M.semanaDe.get(dia)) {
      if (j !== dia && !M.trab0.get(j).has(colab.id) && M.podeLigar(colab, j)) lista.push([M.mudanca(colab, dia, false), M.mudanca(colab, j, true)]);
    }
  }
  return lista;
}

function combinacoes(lista, k) {
  if (k <= 0 || k > lista.length) return [];
  if (k === 1) return lista.map((x) => [x]);
  return lista.flatMap((x, i) => combinacoes(lista.slice(i + 1), k - 1).map((r) => [x, ...r]));
}

const juntar = (nomes) => (nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}` : nomes[0] ?? '');

// "segunda 01/03": sempre com o dia da semana, para a leitura ficar clara.
const dia = (iso) => `${NOMES_DIA[diaSemana(iso)]} ${dm(iso)}`;

/** Uma frase por pessoa: "Ana passa de segunda 01/03 para terça 02/03" ou "Ana folga em ...". */
function descrever(M, muds) {
  const porPessoa = new Map();
  for (const m of [...muds].sort((a, b) => a.data.localeCompare(b.data))) {
    if (!porPessoa.has(m.colaborador)) porPessoa.set(m.colaborador, []);
    porPessoa.get(m.colaborador).push(m);
  }
  return [...porPessoa].map(([id, ms]) => {
    const nome = M.nome(id);
    const tira = ms.filter((m) => m.para !== 'trabalha');
    const poe = ms.filter((m) => m.para === 'trabalha');
    if (tira.length === 1 && poe.length === 1) return `${nome} passa o dia de ${dia(tira[0].data)} para ${dia(poe[0].data)}`;
    const partes = [];
    if (tira.length) partes.push(`${tira.every((m) => m.para === 'ausente') ? 'sai da escala' : 'folga'} em ${juntar(tira.map((m) => dia(m.data)))}`);
    if (poe.length) partes.push(`trabalha em ${juntar(poe.map((m) => dia(m.data)))}`);
    return `${nome} ${partes.join(' e ')}`;
  });
}

/** Complemento da explicação: a própria pessoa muda de dia e/ou outras pessoas cobrem. */
function complemento(M, p, muds) {
  const liga = muds.filter((m) => m.para === 'trabalha');
  const proprio = liga.filter((m) => m.colaborador === p.colaborador);
  const outros = [...new Set(liga.filter((m) => m.colaborador !== p.colaborador).map((m) => M.nome(m.colaborador)))];
  const partes = [];
  if (proprio.length) partes.push(`o dia de trabalho passa para ${juntar(proprio.map((m) => dia(m.data)))}`);
  if (outros.length) partes.push(`${juntar(outros)} ${outros.length > 1 ? 'cobrem' : 'cobre'} o dia`);
  return partes.join('; ');
}

function explicar(M, p, muds) {
  const c = p.colaborador ? M.porId.get(p.colaborador) : null;
  const ligados = muds.filter((m) => m.para === 'trabalha');
  const quem = juntar([...new Set(ligados.map((m) => M.nome(m.colaborador)))]);
  switch (p.tipo) {
    case 'cobertura_minima':
      return quem
        ? `${quem} ${ligados.length > 1 ? 'estavam' : 'estava'} de folga em ${dm(p.data)} (${NOMES_DIA[diaSemana(p.data)]}) e pode cobrir sem passar de ${MAX_SEGUIDOS} dias seguidos nem tirar o domingo de folga do mês.`
        : `Ninguém pode cobrir ${dm(p.data)} sem quebrar uma regra.`;
    case 'folgas_semana':
      return `${c?.nome ?? 'O colaborador'} precisa de exatamente ${Math.min(regimePorId(c?.regime)?.trabalho ?? 5, MAX_SEGUIDOS)} dias de trabalho na semana de ${dm(p.data)}; ${ligados.length ? 'esta mudança acrescenta o dia que falta' : 'esta mudança tira o dia que sobra'}.`;
    case 'dias_seguidos': {
      const folgas = muds.filter((m) => m.para !== 'trabalha').map((m) => dia(m.data));
      const extra = complemento(M, p, muds);
      return `${c?.nome ?? 'A pessoa'} trabalharia mais de ${MAX_SEGUIDOS} dias seguidos. Uma folga em ${juntar(folgas)} quebra a sequência${extra ? `; ${extra}` : ''}.`;
    }
    case 'domingo_no_mes': {
      const extra = complemento(M, p, muds);
      return `${c?.nome ?? 'A pessoa'} trabalharia todos os domingos do período. Liberar um domingo garante a folga do mês${extra ? `; ${extra}` : ''}.`;
    }
    case 'indisponivel': {
      const extra = complemento(M, p, muds);
      return `${c?.nome ?? 'A pessoa'} está indisponível em ${dia(p.data)} (férias, ausência ou fora do contrato), mas consta na escala. Sugerimos retirar desse dia${extra ? `; ${extra}` : ''}.`;
    }
    case 'folga_fixa': {
      const extra = complemento(M, p, muds);
      return `${dia(p.data)} é folga fixa de ${c?.nome ?? 'a pessoa'}, mas a pessoa consta na escala nesse dia. Sugerimos retirar desse dia${extra ? `; ${extra}` : ''}.`;
    }
    default:
      return p.mensagem ?? '';
  }
}

function titular(M, p, muds) {
  if (!muds.length) return `Sem correção automática para ${p.tipo.replace(/_/g, ' ')}${p.data ? ` em ${dm(p.data)}` : ''}`;
  if (p.tipo === 'cobertura_minima') {
    const quem = [...new Set(muds.filter((m) => m.para === 'trabalha' && m.data === p.data).map((m) => M.nome(m.colaborador)))];
    return `Cobrir ${dm(p.data)} com ${juntar(quem) || muds.map((m) => M.nome(m.colaborador))[0]}`;
  }
  return descrever(M, muds).join('; ');
}

function resolverPonto(M, p, base) {
  const alvo = chave(p);
  const c = p.colaborador ? M.porId.get(p.colaborador) : null;
  let muds = [];
  let t = M.trab0;

  if (p.tipo === 'cobertura_minima') {
    t = M.clonar(M.trab0);
    for (let i = 0; i < Math.ceil(p.faltam - 1e-9); i++) {
      const m = melhorCobertura(M, t, p.data, base);
      if (!m) break;
      M.aplicar(t, m.muds); muds.push(...m.muds);
      if (!M.avaliar(t).some((x) => chave(x) === alvo)) break;
    }
    completar(M, t, base, muds);
  } else if (p.tipo === 'regime_proibido') {
    muds = [];
  } else if (c) {
    let cands = [];
    if (p.tipo === 'folgas_semana') {
      const semana = M.semanaDe.get(p.data) ?? [];
      const meta = Math.min(regimePorId(c.regime)?.trabalho ?? 5, MAX_SEGUIDOS);
      const n = semana.filter((d) => M.trab0.get(d).has(c.id)).length;
      const liga = n < meta;
      const pool = semana.filter((d) => (liga
        ? !M.trab0.get(d).has(c.id) && M.podeLigar(c, d)
        : M.trab0.get(d).has(c.id) && M.podeDesligar(c, d)));
      for (const grupo of combinacoes(pool, Math.abs(meta - n))) cands.push(grupo.map((d) => M.mudanca(c, d, liga)));
    } else if (p.tipo === 'dias_seguidos') {
      for (let k = 0; k < MAX_SEGUIDOS + 1; k++) cands.push(...candidatosRemocao(M, c, somarDias(p.data, -k)));
    } else if (p.tipo === 'domingo_no_mes') {
      for (const d of M.dias.filter((x) => diaSemana(x) === 'dom')) cands.push(...candidatosRemocao(M, c, d));
    } else if (p.tipo === 'indisponivel' || p.tipo === 'folga_fixa') {
      cands = candidatosRemocao(M, c, p.data, { trocar: p.tipo === 'folga_fixa' });
    }
    cands = cands.filter((m) => m.every((x) => M.trab0.has(x.data)));
    const r = cands.length ? escolher(M, cands, base, alvo) : null;
    if (r) { muds = r.muds; t = r.t; }
  }

  const final = M.clonar(M.trab0); M.aplicar(final, muds);
  const pts = M.avaliar(final);
  const resolvido = !pts.some((x) => chave(x) === alvo);
  const novos = pontosNovos(pts, base);
  const avisos = [];
  if (p.tipo === 'regime_proibido') avisos.push({ codigo: 'regime_proibido', mensagem: 'Troque o regime do colaborador (cadastro); a grade não corrige isso.' });
  else if (!muds.length) avisos.push({ codigo: 'sem_candidato', mensagem: 'Nenhuma célula livre (sem travas, disponível e fora de folga fixa) resolve este ponto.' });
  else if (!resolvido) avisos.push({ codigo: 'nao_resolve', mensagem: 'A melhor tentativa não resolve o ponto por completo (travas, folgas fixas ou falta de pessoas disponíveis).' });
  if (muds.length && novos.length) {
    avisos.push({ codigo: 'cria_pontos', mensagem: `Aplicar esta correção criaria novos pontos: ${novos.map((x) => x.mensagem ?? x.tipo).slice(0, 3).join(' | ')}.` });
  }
  return {
    ponto: { tipo: p.tipo, data: p.data ?? null, colaborador: p.colaborador ?? null, mensagem: p.mensagem ?? '' },
    titulo: titular(M, p, muds),
    explicacao: explicar(M, p, muds).replace(/^./, (l) => l.toUpperCase()),
    mudancas: muds.sort((a, b) => a.data.localeCompare(b.data) || a.colaborador.localeCompare(b.colaborador)),
    inviavel: !muds.length || !resolvido || novos.length > 0,
    avisos,
  };
}

export function corrigir({ loja, colaboradores, escala, travas = {} }) {
  const M = criarModelo({ loja, colaboradores, escala, travas });
  const pontos = verificar(escala, loja, colaboradores);
  const base = new Map(pontos.map((p) => [chave(p), peso(p)]));
  const sugestoes = pontos.map((p, i) => ({ id: `S${i + 1}`, ...resolverPonto(M, p, base) }));
  return { sugestoes };
}
