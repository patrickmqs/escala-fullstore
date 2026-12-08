// Sugestao e reparo da escala: busca local deterministica (PRNG com semente) guiada pelos
// proprios pontos de atencao do motor de regras. Reaproveita verificar(), sem regra duplicada.
import { diaSemana, intervalo, semanasDoPeriodo } from './datas.js';
import { MAX_SEGUIDOS, regimePorId } from './regimes.js';
import { disponivel, fmtNum, pesoCobertura, verificar } from './verificar.js';

const LIVRE = 2;

function prng(semente) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const metaDe = (c) => Math.min(regimePorId(c.regime)?.trabalho ?? 5, MAX_SEGUIDOS);

export function travaDe(c, data, travas) {
  return travas?.[c.id]?.[data] ?? ((c.folgasFixas ?? []).includes(diaSemana(data)) ? 'folga' : null);
}

// Orcamento de tempo da busca local (ms). Evita requisicoes de minutos quando nao ha solucao perfeita.
export const ORCAMENTO_MS = 8000;

function montarContexto(loja, colaboradores, travas) {
  const dias = intervalo(loja.periodo.inicio, loja.periodo.fim);
  const semanas = semanasDoPeriodo(loja.periodo.inicio, loja.periodo.fim)
    .map((s) => s.dias.map((d) => dias.indexOf(d)));
  const semDe = new Array(dias.length);
  semanas.forEach((idx, k) => idx.forEach((i) => { semDe[i] = k; }));
  // tipo[id][i]: 0 = fixo folga/indisponivel, 1 = fixo trabalho, 2 = livre
  const tipo = new Map();
  const disp = new Map();
  for (const c of colaboradores) {
    const t = new Uint8Array(dias.length);
    const dp = new Uint8Array(dias.length);
    dias.forEach((d, i) => {
      dp[i] = disponivel(c, d) ? 1 : 0;
      const tr = travaDe(c, d, travas);
      t[i] = !dp[i] ? 0 : tr === 'folga' ? 0 : tr === 'trabalho' ? 1 : LIVRE;
    });
    tipo.set(c.id, t);
    disp.set(c.id, dp);
  }
  // limite inferior do custo: dias em que, mesmo com todos os possiveis, falta gente
  let lb = 0;
  dias.forEach((d, i) => {
    const possiveis = colaboradores.filter((c) => tipo.get(c.id)[i] !== 0).reduce((s, c) => s + pesoCobertura(c), 0);
    lb += Math.max(0, loja.coberturaMinima[diaSemana(d)] - possiveis);
  });
  return { loja, colaboradores, dias, semanas, semDe, tipo, disp, lb, prazo: Date.now() + ORCAMENTO_MS };
}

const paraEscala = (ctx, est) => {
  const trabalham = {};
  ctx.dias.forEach((d, i) => {
    const ids = ctx.colaboradores.filter((c) => est.get(c.id)[i]).map((c) => c.id);
    if (ids.length) trabalham[d] = ids;
  });
  return { loja: ctx.loja.id, inicio: ctx.loja.periodo.inicio, fim: ctx.loja.periodo.fim, trabalham };
};

export function estadoDeEscala(ctx, escala) {
  const est = new Map();
  for (const c of ctx.colaboradores) {
    est.set(c.id, Uint8Array.from(ctx.dias, (d) => ((escala?.trabalham?.[d] ?? []).includes(c.id) ? 1 : 0)));
  }
  return est;
}

function iniciarLinha(ctx, c, rand) {
  const t = ctx.tipo.get(c.id);
  const linha = new Uint8Array(ctx.dias.length);
  const meta = metaDe(c);
  for (const idx of ctx.semanas) {
    for (const i of idx) if (t[i] === 1) linha[i] = 1;
    const fixos = idx.filter((i) => t[i] === 1).length;
    const livres = idx.filter((i) => t[i] === LIVRE);
    for (let n = livres.length - 1; n > 0; n--) { const j = Math.floor(rand() * (n + 1)); [livres[n], livres[j]] = [livres[j], livres[n]]; }
    livres.slice(0, Math.max(0, meta - fixos)).forEach((i) => { linha[i] = 1; });
  }
  return linha;
}

function custoDe(ctx, est, penal, orig) {
  const pontos = verificar(paraEscala(ctx, est), ctx.loja, ctx.colaboradores);
  let custo = 0;
  for (const p of pontos) custo += p.tipo === 'cobertura_minima' ? p.faltam : 1;
  const base = custo;
  if (penal && orig) {
    for (const c of ctx.colaboradores) {
      const a = est.get(c.id); const b = orig.get(c.id);
      for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) custo += penal;
    }
  }
  return { custo, base, pontos };
}

/** Busca local. Muda so celulas livres (tipo LIVRE). Devolve { est, custo, pontos }. */
function buscar(ctx, est0, { semente = 1, maxIter = 12000, penal = 0, orig = null, livreExtra = null } = {}) {
  const rand = prng(semente);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const est = new Map([...est0].map(([k, v]) => [k, Uint8Array.from(v)]));
  const cols = ctx.colaboradores;
  const porId = new Map(cols.map((c) => [c.id, c]));
  const livre = (id, i) => ctx.tipo.get(id)[i] === LIVRE && (!livreExtra || livreExtra(id, i));
  const plena = (id, k) => ctx.semanas[k].every((i) => ctx.disp.get(id)[i]);
  const cont = (id, k) => ctx.semanas[k].reduce((s, i) => s + est.get(id)[i], 0);
  const idxDe = (d) => ctx.dias.indexOf(d);

  let atual = custoDe(ctx, est, penal, orig);
  let melhor = { est: new Map([...est].map(([k, v]) => [k, Uint8Array.from(v)])), ...atual };

  const trocaAleatoria = () => {
    const c = pick(cols); const k = Math.floor(rand() * ctx.semanas.length);
    const on = ctx.semanas[k].filter((i) => livre(c.id, i) && est.get(c.id)[i]);
    const off = ctx.semanas[k].filter((i) => livre(c.id, i) && !est.get(c.id)[i]);
    if (plena(c.id, k) && on.length && off.length) return [[c.id, pick(on)], [c.id, pick(off)]];
    const todos = ctx.semanas[k].filter((i) => livre(c.id, i));
    return todos.length ? [[c.id, pick(todos)]] : [];
  };
  const compensar = (id, j, flips, ligar) => {
    const k = ctx.semDe[j];
    if (!plena(id, k)) return;
    const alt = ctx.semanas[k].filter((i) => i !== j && livre(id, i) && !!est.get(id)[i] === ligar);
    if (alt.length) flips.push([id, pick(alt)]);
  };
  const propor = (pontos) => {
    if (!pontos.length || rand() < 0.15) return trocaAleatoria();
    const p = pick(pontos);
    const flips = [];
    if (p.tipo === 'cobertura_minima') {
      const i = idxDe(p.data);
      const cand = cols.filter((c) => livre(c.id, i) && !est.get(c.id)[i]);
      if (!cand.length) return trocaAleatoria();
      const c = pick(cand);
      flips.push([c.id, i]);
      if (cont(c.id, ctx.semDe[i]) >= metaDe(c)) compensar(c.id, i, flips, true);
    } else if (p.tipo === 'dias_seguidos') {
      const i = idxDe(p.data);
      const jan = [];
      for (let j = i - MAX_SEGUIDOS; j <= i; j++) if (j >= 0 && livre(p.colaborador, j) && est.get(p.colaborador)[j]) jan.push(j);
      if (!jan.length) return trocaAleatoria();
      const j = pick(jan);
      flips.push([p.colaborador, j]);
      compensar(p.colaborador, j, flips, false);
    } else if (p.tipo === 'folgas_semana') {
      const k = ctx.semDe[idxDe(p.data)]; const c = porId.get(p.colaborador);
      const quer = cont(c.id, k) < metaDe(c);
      const alt = ctx.semanas[k].filter((i) => livre(c.id, i) && !!est.get(c.id)[i] !== quer);
      if (!alt.length) return trocaAleatoria();
      flips.push([c.id, pick(alt)]);
    } else if (p.tipo === 'domingo_no_mes') {
      const dom = ctx.dias.map((d, i) => i).filter((i) => diaSemana(ctx.dias[i]) === 'dom' && livre(p.colaborador, i) && est.get(p.colaborador)[i]);
      if (!dom.length) return trocaAleatoria();
      const j = pick(dom);
      flips.push([p.colaborador, j]);
      compensar(p.colaborador, j, flips, false);
    } else return trocaAleatoria();
    return flips;
  };

  let ultimo = 0;
  for (let it = 0; it < maxIter && melhor.base > ctx.lb + 1e-9 && it - ultimo < 2500 && Date.now() < ctx.prazo; it++) {
    const flips = propor(atual.pontos);
    if (!flips.length) continue;
    for (const [id, i] of flips) est.get(id)[i] ^= 1;
    const novo = custoDe(ctx, est, penal, orig);
    if (novo.custo <= atual.custo || rand() < 0.004) {
      atual = novo;
      if (novo.custo < melhor.custo - 1e-9) ultimo = it;
      if (novo.custo < melhor.custo) melhor = { est: new Map([...est].map(([k, v]) => [k, Uint8Array.from(v)])), ...novo };
    } else for (const [id, i] of flips) est.get(id)[i] ^= 1;
  }
  return melhor;
}

function resolver(ctx, est0, opcoes, tentativas = 4) {
  let melhor = null;
  for (let s = 1; s <= tentativas; s++) {
    const r = buscar(ctx, est0, { ...opcoes, semente: s * 7919 });
    if (!melhor || r.custo < melhor.custo) melhor = r;
    if (melhor.base < ctx.lb + 1e-9 || Date.now() >= ctx.prazo) break;
  }
  return melhor;
}

function avisosDe(ctx, est, pontos, travas) {
  const avisos = [];
  for (const p of pontos) {
    if (p.tipo === 'cobertura_minima') {
      const i = ctx.dias.indexOf(p.data);
      const fora = ctx.colaboradores.filter((c) => ctx.disp.get(c.id)[i] && !est.get(c.id)[i]);
      const livres = fora.filter((c) => ctx.tipo.get(c.id)[i] === LIVRE);
      let codigo = 'cobertura_insuficiente';
      let mensagem = `Cobertura abaixo do mínimo em ${p.data} (${fmtNum(p.atual)}/${p.minimo}).`;
      if (!fora.length) { codigo = 'ninguem_disponivel'; mensagem = `Ninguém disponível para cobrir ${p.data}: todos os disponíveis já trabalham (${fmtNum(p.atual)}/${p.minimo}).`; }
      else if (!livres.length) { codigo = 'trava_conflita_cobertura'; mensagem = `As travas e folgas fixas impedem a cobertura de ${p.data} (${fmtNum(p.atual)}/${p.minimo}).`; }
      avisos.push({ codigo, mensagem, data: p.data, colaborador: null });
    } else avisos.push({ codigo: p.tipo, mensagem: p.mensagem ?? p.tipo, data: p.data, colaborador: p.colaborador });
  }
  return avisos;
}

/** Garante que o colaborador novo nunca fique com 0 dias: se ficou, escala os primeiros dias livres da semana. */
function garantirDias(ctx, est, c) {
  if (!c) return;
  const linha = est.get(c.id);
  if (linha.some(Boolean)) return;
  const t = ctx.tipo.get(c.id);
  for (const idx of ctx.semanas) {
    idx.filter((i) => t[i] !== 0).slice(0, metaDe(c)).forEach((i) => { linha[i] = 1; });
  }
}

/** `novos`: ids extras que entram sem linha; `preservar`: nunca mexe nas demais linhas. */
/** Gera a escala inteira ou so a linha do colaborador novo (preservando o resto). */
export function sugerir({ loja, colaboradores, base = null, travas = {}, colaboradorNovo = null, reescreverTudo = false, novos = [], preservar = false }) {
  const ctx = montarContexto(loja, colaboradores, travas);
  const rand = prng(12345);
  let est;
  let r;
  if (!base || reescreverTudo) {
    est = new Map(colaboradores.map((c) => [c.id, iniciarLinha(ctx, c, rand)]));
    r = resolver(ctx, est, {});
  } else {
    est = estadoDeEscala(ctx, base);
    const alvo = colaboradores.find((c) => c.id === colaboradorNovo);
    if (alvo) est.set(alvo.id, iniciarLinha(ctx, alvo, rand));
    // Cadastrados que ainda nao tem nenhum dia na base entram na escala junto com o novo (nunca ficam com 0 dias).
    const semLinha = new Set(colaboradores
      .filter((c) => (c.origem !== 'csv' || novos.includes(c.id)) && c.id !== colaboradorNovo && ctx.disp.get(c.id).some(Boolean)
        && !ctx.dias.some((d) => (base.trabalham?.[d] ?? []).includes(c.id)))
      .map((c) => c.id));
    for (const c of colaboradores) if (semLinha.has(c.id)) est.set(c.id, iniciarLinha(ctx, c, rand));
    const editavel = (id) => id === colaboradorNovo || semLinha.has(id);
    r = resolver(ctx, est, { livreExtra: editavel }, 4);
    if (!preservar && r.base > ctx.lb + 1e-9) {
      const orig = r.est;
      for (const c of colaboradores) { const l = orig.get(c.id); ctx.dias.forEach((d, i) => { if (!ctx.disp.get(c.id)[i]) l[i] = 0; }); }
      r = resolver(ctx, orig, { penal: 0.01, orig }, 6);
    }
    garantirDias(ctx, r.est, alvo);
  }
  const escala = paraEscala(ctx, r.est);
  const pontos = verificar(escala, loja, colaboradores);
  return { escala, pontos, inviavel: pontos.length > 0, avisos: avisosDe(ctx, r.est, pontos, travas) };
}

/** Modo reparo (ausencias): preserva o resto da escala, remove indisponiveis e cobre o minimo. */
export function reparar({ loja, colaboradores, escala, travas = {} }) {
  const ctx = montarContexto(loja, colaboradores, travas);
  const original = estadoDeEscala(ctx, escala);
  const est = new Map([...original].map(([k, v]) => [k, Uint8Array.from(v)]));
  for (const c of colaboradores) ctx.dias.forEach((d, i) => { if (!ctx.disp.get(c.id)[i]) est.get(c.id)[i] = 0; });
  const inicial = new Map([...est].map(([k, v]) => [k, Uint8Array.from(v)]));
  let r = resolver(ctx, est, { penal: 0.01, orig: inicial }, 8);
  // limpeza: desfaz mudancas desnecessarias
  const base = custoDe(ctx, r.est, 0, null).custo;
  for (const c of colaboradores) {
    ctx.dias.forEach((d, i) => {
      const l = r.est.get(c.id);
      if (l[i] === inicial.get(c.id)[i]) return;
      l[i] ^= 1;
      if (custoDe(ctx, r.est, 0, null).custo > base) l[i] ^= 1;
    });
  }
  const mudancas = [];
  for (const c of colaboradores) {
    ctx.dias.forEach((d, i) => {
      const antes = original.get(c.id)[i]; const depois = r.est.get(c.id)[i];
      if (antes === depois) return;
      mudancas.push({
        colaborador: c.id, data: d,
        de: antes ? 'trabalha' : 'folga',
        para: depois ? 'trabalha' : (ctx.disp.get(c.id)[i] ? 'folga' : 'ausente'),
      });
    });
  }
  const nova = paraEscala(ctx, r.est);
  const pontos = verificar(nova, loja, colaboradores);
  return { escala: nova, pontos, mudancas, inviavel: pontos.length > 0, avisos: avisosDe(ctx, r.est, pontos, travas), ctx };
}
