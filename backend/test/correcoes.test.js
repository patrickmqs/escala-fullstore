import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { criarApp } from '../src/api/app.js';
import { RAIZ, carregarDados } from '../src/core/carregarDados.js';
import { corrigir } from '../src/core/corrigir.js';
import { sugerir } from '../src/core/sugerir.js';
import { verificar } from '../src/core/verificar.js';

const ARQ_OFICIAL = join(RAIZ, 'saida', 'escala.json');
const oficial = JSON.parse(readFileSync(ARQ_OFICIAL, 'utf8'));
const NOVO = { nome: 'Novo', cargo: 'vendedor', admissao: '2027-03-01', regime: '5x2', jornada: 'integral', folgasFixas: [] };

async function subir({ escalaOficial = true, cadastros = null } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'corr-'));
  if (escalaOficial) writeFileSync(join(dir, 'oficial.json'), JSON.stringify(oficial));
  if (cadastros) writeFileSync(join(dir, 'cad.json'), JSON.stringify(cadastros));
  const server = criarApp({ caminhoCadastros: join(dir, 'cad.json'), caminhoEscala: join(dir, 'oficial.json') }).listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const chama = async (metodo, rota, corpo) => {
    const r = await fetch(base + rota, { method: metodo, headers: { 'content-type': 'application/json' }, body: corpo ? JSON.stringify(corpo) : undefined });
    const txt = await r.text();
    return { status: r.status, corpo: txt ? JSON.parse(txt) : null };
  };
  return { chama, dir, base, fechar: () => server.close() };
}

const cadSemLinha = (n) => ({
  colaboradores: Array.from({ length: n }, (_, i) => ({
    id: `C900${i + 2}`, nome: `teste ${i + 1}`, cargo: 'vendedor', admissao: '2027-03-01', desligamento: null, anotacao: '',
    regime: '5x2', jornada: 'integral', folgasFixas: i === 0 ? ['ter'] : [], origem: 'cadastro', ferias: [],
  })),
  sobreposicoes: {}, ausencias: [],
});

test('T1 regressao: sugerir com cadastrados sem linha na base e rapido e sem pontos', () => {
  const cad = cadSemLinha(3);
  cad.colaboradores.push({ ...cad.colaboradores[2], id: 'C9005', nome: 'Novo', folgasFixas: [] });
  const { loja, colaboradores } = carregarDados('L004', { completo: true, cadastros: cad });
  const t = Date.now();
  const r = sugerir({ loja, colaboradores, base: oficial, travas: {}, colaboradorNovo: 'C9005' });
  assert.ok(Date.now() - t < 15000, 'deve respeitar o orcamento de tempo');
  assert.deepEqual(r.pontos, []);
  for (const id of ['C9002', 'C9003', 'C9004', 'C9005']) {
    assert.ok(Object.values(r.escala.trabalham).some((ids) => ids.includes(id)), `${id} com dias`);
  }
});

test('T1 regressao: POST /colaboradores, GET /escala e sugerir (fluxo do front) sem 500 e rapido', async () => {
  const s = await subir({ cadastros: cadSemLinha(3) });
  try {
    const t = Date.now();
    const c = await s.chama('POST', '/colaboradores', { ...NOVO, folgasFixas: ['sab'] });
    assert.equal(c.status, 201);
    const g = await s.chama('GET', '/escala');
    assert.equal(g.status, 200);
    const sg = await s.chama('POST', '/escala/sugerir', { colaboradorNovo: c.corpo.id, base: g.corpo, travas: {}, reescreverTudo: false });
    assert.equal(sg.status, 200);
    assert.deepEqual(sg.corpo.pontos, []);
    assert.ok(Date.now() - t < 15000);
  } finally { s.fechar(); }
});

test('T1: arquivo de escala vazio ou malformado nao causa 500', async () => {
  for (const conteudo of ['', '{"a":']) {
    const s = await subir({ escalaOficial: false });
    try {
      writeFileSync(join(s.dir, 'oficial.json'), conteudo);
      assert.equal((await s.chama('GET', '/escala')).status, 404);
      const c = await s.chama('POST', '/colaboradores', NOVO);
      assert.equal(c.status, 201);
    } finally { s.fechar(); }
  }
});

test('T1: corpo JSON invalido devolve 400 com mensagem util', async () => {
  const s = await subir();
  try {
    const url = s.base + '/escala/verificar';
    const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"a":' });
    assert.equal(r.status, 400);
    const c = await r.json();
    assert.equal(c.erro, 'json_invalido');
  } finally { s.fechar(); }
});

test('T2: colaborador novo entra na escala de trabalho com dias; a oficial nao muda', async () => {
  const s = await subir();
  const antes = readFileSync(ARQ_OFICIAL, 'utf8');
  try {
    const c = await s.chama('POST', '/colaboradores', { ...NOVO, regime: '4x3', folgasFixas: ['dom'] });
    const g = await s.chama('GET', '/escala');
    assert.equal(g.status, 200);
    const dias = Object.entries(g.corpo.trabalham).filter(([, ids]) => ids.includes(c.corpo.id)).map(([d]) => d);
    assert.ok(dias.length >= 12, `esperado 4 dias/semana, veio ${dias.length}`);
    assert.ok(!dias.some((d) => new Date(`${d}T00:00:00Z`).getUTCDay() === 0), 'folga fixa aos domingos');
    const v = await s.chama('POST', '/escala/verificar', { escala: g.corpo });
    assert.deepEqual(v.corpo, []);
    assert.ok(existsSync(join(s.dir, 'escala-trabalho.json')));
    assert.equal(readFileSync(ARQ_OFICIAL, 'utf8'), antes);
    assert.ok(!/C90(?!01)/.test(JSON.stringify(oficial)), 'oficial so com o Otavio (C9001), sem cadastrados');
  } finally { s.fechar(); }
});

test('T2: sugerir com colaboradorNovo nunca deixa 0 dias (admissao no meio do periodo)', () => {
  const cad = cadSemLinha(1);
  cad.colaboradores[0] = { ...cad.colaboradores[0], admissao: '2027-03-25', folgasFixas: [] };
  const { loja, colaboradores } = carregarDados('L004', { completo: true, cadastros: cad });
  const r = sugerir({ loja, colaboradores, base: oficial, travas: {}, colaboradorNovo: 'C9002' });
  const dias = Object.entries(r.escala.trabalham).filter(([, ids]) => ids.includes('C9002')).map(([d]) => d);
  assert.ok(dias.length > 0);
  assert.ok(dias.every((d) => d >= '2027-03-25'));
});

test('T3: POST /ausencias com escala devolve impacto e sugestao; sem escala segue igual', async () => {
  const s = await subir();
  try {
    const dia = '2027-03-10';
    const quem = oficial.trabalham[dia][0];
    const sem = await s.chama('POST', '/ausencias', { colaborador: quem, inicio: dia, fim: dia, motivo: 'atestado' });
    assert.equal(sem.status, 201);
    assert.equal(sem.corpo.impacto, undefined);
    const r = await s.chama('POST', '/ausencias', { colaborador: quem, inicio: '2027-03-11', fim: '2027-03-11', motivo: 'imprevisto', escala: oficial });
    assert.equal(r.status, 201);
    assert.equal(r.corpo.aviso, null);
    assert.ok(r.corpo.impacto.some((i) => i.tipo === 'indisponivel' && i.colaborador === quem && i.data === '2027-03-11'));
    assert.ok(r.corpo.sugestao.mudancas.some((m) => m.colaborador === quem && m.para === 'ausente'));
    assert.ok(Array.isArray(r.corpo.candidatos));
    const fora = await s.chama('POST', '/ausencias', { colaborador: quem, inicio: '2026-12-10', fim: '2026-12-11', motivo: 'atestado', escala: oficial });
    assert.equal(fora.corpo.aviso, 'fora_do_periodo');
    assert.deepEqual(fora.corpo.impacto.filter((i) => i.data < '2027-03-01'), []);
    const ruim = await s.chama('POST', '/ausencias', { colaborador: quem, inicio: dia, fim: dia, motivo: 'atestado', escala: { x: 1 } });
    assert.equal(ruim.status, 422);
  } finally { s.fechar(); }
});

// ---------- T4 ----------
const dados = carregarDados('L004');
const resolveSemPiorar = (escala, sug, travas = {}) => {
  const aplicada = structuredClone(escala);
  for (const m of sug.mudancas) {
    const ids = new Set(aplicada.trabalham[m.data] ?? []);
    if (m.para === 'trabalha') ids.add(m.colaborador); else ids.delete(m.colaborador);
    aplicada.trabalham[m.data] = [...ids];
  }
  const antes = verificar(escala, dados.loja, dados.colaboradores);
  const depois = verificar(aplicada, dados.loja, dados.colaboradores);
  const k = (p) => `${p.tipo}|${p.data}|${p.colaborador}`;
  assert.ok(!depois.some((p) => k(p) === k(sug.ponto)), `ponto ${k(sug.ponto)} resolvido`);
  const kb = new Set(antes.map(k));
  assert.deepEqual(depois.filter((p) => !kb.has(k(p))).map(k), [], 'sem pontos novos');
};

function quebrada() {
  const x = structuredClone(oficial);
  x.trabalham['2027-03-10'] = x.trabalham['2027-03-10'].slice(0, 2); // cobertura
  x.trabalham['2027-03-09'].push('C0035'); // Marcelo de ferias: indisponivel
  for (const d of ['2027-03-15', '2027-03-16', '2027-03-17', '2027-03-18', '2027-03-19', '2027-03-20', '2027-03-21']) {
    if (!x.trabalham[d].includes('C0032')) x.trabalham[d].push('C0032'); // dias seguidos + folgas_semana
  }
  return x;
}

test('T4: corrigir resolve cada ponto isoladamente sem criar novos', () => {
  const e = quebrada();
  const { sugestoes } = corrigir({ loja: dados.loja, colaboradores: dados.colaboradores, escala: e, travas: {} });
  const tipos = new Set(sugestoes.map((s) => s.ponto.tipo));
  for (const t of ['cobertura_minima', 'indisponivel', 'dias_seguidos', 'folgas_semana']) assert.ok(tipos.has(t), t);
  assert.equal(sugestoes.length, verificar(e, dados.loja, dados.colaboradores).length);
  for (const s of sugestoes) {
    assert.match(s.id, /^S\d+$/);
    assert.ok(s.titulo && s.explicacao);
    assert.equal(s.inviavel, false, s.titulo);
    resolveSemPiorar(e, s);
  }
});

test('T4: folga fixa e domingo_no_mes', () => {
  const colabs = dados.colaboradores.map((c) => (c.id === 'C0034' ? { ...c, folgasFixas: ['qua'] } : c));
  const e = structuredClone(oficial);
  if (!e.trabalham['2027-03-10'].includes('C0034')) e.trabalham['2027-03-10'].push('C0034');
  for (const d of ['2027-03-07', '2027-03-14', '2027-03-21', '2027-03-28']) if (!e.trabalham[d].includes('C0033')) e.trabalham[d].push('C0033');
  const { sugestoes } = corrigir({ loja: dados.loja, colaboradores: colabs, escala: e, travas: {} });
  const ff = sugestoes.find((s) => s.ponto.tipo === 'folga_fixa' && s.ponto.data === '2027-03-10');
  const dom = sugestoes.find((s) => s.ponto.tipo === 'domingo_no_mes');
  assert.ok(ff && dom);
  assert.ok(ff.mudancas.some((m) => m.colaborador === 'C0034' && m.data === '2027-03-10' && m.para === 'folga'));
  assert.ok(dom.mudancas.some((m) => m.colaborador === 'C0033' && m.para === 'folga' && m.data.slice(8) % 7 === 0));
  assert.ok(!dom.mudancas.some((m) => m.colaborador === 'C0033' && m.para === 'trabalha' && ['2027-03-07', '2027-03-14', '2027-03-21', '2027-03-28'].includes(m.data)));
});

test('T4: celulas travadas nao mudam; sem saida vira inviavel com avisos', () => {
  const e = quebrada();
  const travas = { C0032: Object.fromEntries(['2027-03-15', '2027-03-16', '2027-03-17', '2027-03-18', '2027-03-19', '2027-03-20', '2027-03-21'].map((d) => [d, 'trabalho'])) };
  const { sugestoes } = corrigir({ loja: dados.loja, colaboradores: dados.colaboradores, escala: e, travas });
  for (const s of sugestoes) for (const m of s.mudancas) assert.notEqual(travas[m.colaborador]?.[m.data], 'trabalho');
  const seg = sugestoes.find((s) => s.ponto.tipo === 'dias_seguidos');
  assert.equal(seg.inviavel, true);
  assert.ok(seg.avisos.length > 0);
});

test('T4: POST /escala/corrigir (200, 422) e nao grava nada', async () => {
  const s = await subir();
  try {
    const r = await s.chama('POST', '/escala/corrigir', { escala: quebrada(), travas: {} });
    assert.equal(r.status, 200);
    assert.ok(r.corpo.sugestoes.length >= 4);
    assert.ok(!existsSync(join(s.dir, 'escala-trabalho.json')));
    const ok = await s.chama('POST', '/escala/corrigir', { escala: oficial });
    assert.deepEqual(ok.corpo, { sugestoes: [] });
    assert.equal((await s.chama('POST', '/escala/corrigir', { escala: 1 })).status, 422);
  } finally { s.fechar(); }
});

test('PUT /escala grava so na escala de trabalho e nunca na oficial (P3)', async () => {
  const s = await subir();
  try {
    const arqOficial = join(s.dir, 'oficial.json');
    const antes = readFileSync(arqOficial, 'utf8');
    const editada = { ...oficial, trabalham: { ...oficial.trabalham, '2027-03-01': [...oficial.trabalham['2027-03-01'], 'C9999'] } };
    const r = await s.chama('PUT', '/escala', editada);
    assert.equal(r.status, 200);
    assert.equal(readFileSync(arqOficial, 'utf8'), antes, 'oficial intacta');
    assert.deepEqual(JSON.parse(readFileSync(join(s.dir, 'escala-trabalho.json'), 'utf8')), editada);
    assert.deepEqual((await s.chama('GET', '/escala')).corpo, editada);
  } finally { s.fechar(); }
});

test('DELETE /colaboradores/:id exclui cadastrado (e sua linha/ausencias); recusa os de dados/', async () => {
  const s = await subir();
  try {
    const c = await s.chama('POST', '/colaboradores', NOVO);
    const id = c.corpo.id;
    await s.chama('POST', '/ausencias', { colaborador: id, inicio: '2027-03-10', fim: '2027-03-11', motivo: 'atestado' });
    const antes = (await s.chama('GET', '/escala')).corpo;
    assert.ok(Object.values(antes.trabalham).some((l) => l.includes(id)), 'tem linha antes');
    const r = await s.chama('DELETE', `/colaboradores/${id}`);
    assert.equal(r.status, 204);
    assert.ok(!(await s.chama('GET', '/colaboradores')).corpo.some((x) => x.id === id));
    assert.ok(!Object.values((await s.chama('GET', '/escala')).corpo.trabalham).some((l) => l.includes(id)), 'linha removida');
    assert.ok(!(await s.chama('GET', '/ausencias')).corpo.some((a) => a.colaborador === id), 'ausencias removidas');
    assert.equal((await s.chama('DELETE', `/colaboradores/${id}`)).status, 404);
    const csv = await s.chama('DELETE', '/colaboradores/C0030');
    assert.equal(csv.status, 409);
    assert.equal(csv.corpo.erro, 'colaborador_oficial');
    assert.equal(readFileSync(join(s.dir, 'oficial.json'), 'utf8'), JSON.stringify(oficial));
  } finally { s.fechar(); }
});

test('toda resposta da API vem com Cache-Control: no-store', async () => {
  const s = await subir();
  try {
    for (const rota of ['/loja', '/colaboradores', '/escala', '/ausencias', '/regimes']) {
      const r = await fetch(s.base + rota);
      assert.equal(r.headers.get('cache-control'), 'no-store', rota);
    }
    const nf = await fetch(s.base + '/nao-existe');
    assert.equal(nf.headers.get('cache-control'), 'no-store');
  } finally { s.fechar(); }
});
