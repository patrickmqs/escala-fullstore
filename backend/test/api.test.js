import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { criarApp } from '../src/api/app.js';
import { RAIZ } from '../src/core/carregarDados.js';

const oficial = JSON.parse(readFileSync(join(RAIZ, 'saida', 'escala.json'), 'utf8'));

async function subir() {
  const dir = mkdtempSync(join(tmpdir(), 'api-'));
  const server = criarApp({ caminhoCadastros: join(dir, 'cad.json'), caminhoEscala: join(dir, 'escala.json') }).listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const chama = async (metodo, rota, corpo) => {
    const r = await fetch(base + rota, { method: metodo, headers: { 'content-type': 'application/json' }, body: corpo ? JSON.stringify(corpo) : undefined });
    const txt = await r.text();
    return { status: r.status, corpo: txt ? JSON.parse(txt) : null };
  };
  return { chama, fechar: () => server.close(), dir };
}

test('A11 regime 6x1 recusado (422) e sem gravar; regimes nao lista 6x1', async () => {
  const s = await subir();
  try {
    const novo = { nome: 'Teste', cargo: 'vendedor', admissao: '2027-01-01', regime: '6x1' };
    const r = await s.chama('POST', '/colaboradores', novo);
    assert.equal(r.status, 422);
    assert.equal(r.corpo.erro, 'regime_proibido');
    assert.equal((await s.chama('GET', '/colaboradores')).corpo.length, 12);
    assert.deepEqual((await s.chama('GET', '/regimes')).corpo.map((x) => x.id), ['5x2', '4x3', '3x4', '2x5', '1x6']);
    const ok = await s.chama('POST', '/colaboradores', { ...novo, regime: '4x3', jornada: 'meio', folgasFixas: ['dom'] });
    assert.equal(ok.status, 201);
    assert.equal(ok.corpo.id, 'C9002'); // C9001 e o Otavio oficial
    assert.equal((await s.chama('GET', '/colaboradores')).corpo.length, 13);
  } finally { s.fechar(); }
});

test('ausencias: validacao, aviso fora_do_periodo, AU1 a AU3', async () => {
  const s = await subir();
  try {
    const ruim = await s.chama('POST', '/ausencias', { colaborador: 'X', inicio: '2027-03-12', fim: '2027-03-10', motivo: 'ferias' });
    assert.equal(ruim.status, 422);
    const fora = await s.chama('POST', '/ausencias', { colaborador: 'C0032', inicio: '2026-12-10', fim: '2026-12-12', motivo: 'imprevisto' });
    assert.equal(fora.corpo.aviso, 'fora_do_periodo');
    assert.equal((await s.chama('DELETE', `/ausencias/${fora.corpo.ausencia.id}`)).status, 204);

    const r = await s.chama('POST', '/ausencias', { colaborador: 'C0032', inicio: '2027-03-10', fim: '2027-03-12', motivo: 'atestado' });
    assert.equal(r.status, 201);
    assert.equal(r.corpo.aviso, null);
    // AU1
    const v = await s.chama('POST', '/escala/verificar', { escala: oficial });
    const ind = v.corpo.filter((p) => p.tipo === 'indisponivel' && p.colaborador === 'C0032').map((p) => p.data);
    assert.deepEqual(ind.sort(), ['2027-03-10', '2027-03-11', '2027-03-12'].filter((d) => (oficial.trabalham[d] ?? []).includes('C0032')));
    // AU2 e AU3
    const c = await s.chama('POST', '/escala/cobrir', { escala: oficial, travas: {} });
    assert.equal(c.status, 200);
    assert.ok(c.corpo.impacto.length > 0);
    assert.deepEqual(c.corpo.sugestao.pontos, []);
    assert.equal(c.corpo.inviavel, false);
    for (const m of c.corpo.sugestao.mudancas) assert.notEqual(m.colaborador, undefined);
    const aposta = c.corpo.sugestao.escala;
    const v2 = await s.chama('POST', '/escala/verificar', { escala: aposta });
    assert.equal(v2.corpo.filter((p) => p.tipo === 'dias_seguidos').length, 0);
    // AU3 com trava: a celula travada nao muda
    const dia = Object.keys(c.corpo.sugestao.escala.trabalham)[2];
    const travas = { C0031: { [dia]: (oficial.trabalham[dia] ?? []).includes('C0031') ? 'trabalho' : 'folga' } };
    const c2 = await s.chama('POST', '/escala/cobrir', { escala: oficial, travas });
    assert.ok(!c2.corpo.sugestao.mudancas.some((m) => m.colaborador === 'C0031' && m.data === dia));
  } finally { s.fechar(); }
});

test('AU4 ninguem disponivel: inviavel com ninguem_disponivel e a data', async () => {
  const s = await subir();
  try {
    // todos escalados no dia 10; 4 ausentes (atestado) => impossivel chegar a 5
    for (const id of ['C0031', 'C0032', 'C0033', 'C0034', 'C0037', 'C0039']) {
      await s.chama('POST', '/ausencias', { colaborador: id, inicio: '2027-03-10', fim: '2027-03-10', motivo: 'atestado' });
    }
    const e = { ...oficial, trabalham: { ...oficial.trabalham, '2027-03-10': ['C0030', 'C0031', 'C0032', 'C0033', 'C0034', 'C0037', 'C0039', 'C0035', 'C0036', 'C0038', 'C1203'] } };
    const c = await s.chama('POST', '/escala/cobrir', { escala: e, travas: {} });
    assert.equal(c.corpo.inviavel, true);
    assert.ok(c.corpo.avisos.some((a) => a.codigo === 'ninguem_disponivel' && a.data === '2027-03-10'));
  } finally { s.fechar(); }
});

test('PUT/GET escala', async () => {
  const s = await subir();
  try {
    assert.equal((await s.chama('GET', '/escala')).status, 404);
    assert.equal((await s.chama('PUT', '/escala', { loja: 'L004' })).status, 422);
    const r = await s.chama('PUT', '/escala', oficial);
    assert.equal(r.status, 200);
    assert.equal(r.corpo.salvo, true);
    assert.deepEqual((await s.chama('GET', '/escala')).corpo, oficial);
  } finally { s.fechar(); }
});

test('PUT /colaboradores/:id edita nome, cargo e admissao; valida 422 por campo', async () => {
  const s = await subir();
  try {
    const csv = (await s.chama('GET', '/colaboradores')).corpo.find((c) => c.origem === 'csv' && c.cargo === 'vendedor');
    const r = await s.chama('PUT', `/colaboradores/${csv.id}`, { nome: '  Novo Nome ', cargo: 'gerente', admissao: '2020-05-01', regime: '4x3', folgasFixas: ['dom', 'seg', 'ter'] });
    assert.equal(r.status, 200);
    assert.equal(r.corpo.id, csv.id);
    assert.equal(r.corpo.nome, 'Novo Nome');
    assert.equal(r.corpo.cargo, 'gerente');
    assert.equal(r.corpo.origem, 'csv');
    const g = (await s.chama('GET', '/colaboradores')).corpo.find((c) => c.id === csv.id);
    assert.equal(g.admissao, '2020-05-01');
    assert.equal(g.regime, '4x3');
    // erros por campo
    const e1 = await s.chama('PUT', `/colaboradores/${csv.id}`, { nome: ' ', cargo: 'x', admissao: 'ontem' });
    assert.equal(e1.status, 422);
    assert.deepEqual(Object.keys(e1.corpo.campos).sort(), ['admissao', 'cargo', 'nome']);
    const e2 = await s.chama('PUT', `/colaboradores/${csv.id}`, { regime: '5x2' });
    assert.equal(e2.status, 422);
    assert.ok(e2.corpo.campos.folgasFixas);
    assert.equal((await s.chama('PUT', `/colaboradores/${csv.id}`, { regime: '6x1' })).corpo.erro, 'regime_proibido');
    assert.equal((await s.chama('PUT', `/colaboradores/${csv.id}`, { folgasFixas: ['dom', 'dom'] })).status, 422);
    assert.equal((await s.chama('PUT', '/colaboradores/NAO', { nome: 'x' })).status, 404);
    // cadastrado
    const novo = await s.chama('POST', '/colaboradores', { nome: 'Cad', cargo: 'vendedor', admissao: '2027-01-01' });
    const ed = await s.chama('PUT', `/colaboradores/${novo.corpo.id}`, { nome: 'Cad 2', admissao: '2027-02-01' });
    assert.equal(ed.status, 200);
    assert.equal(ed.corpo.nome, 'Cad 2');
    assert.equal(ed.corpo.origem, 'cadastro');
    assert.equal((await s.chama('GET', '/colaboradores')).corpo.length, 13);
  } finally { s.fechar(); }
});

test('sugerir com colaboradorNovo existente recalcula so a linha dele (novo regime/folga fixa)', async () => {
  const s = await subir();
  try {
    const alvo = 'C0031';
    const ed = await s.chama('PUT', `/colaboradores/${alvo}`, { regime: '4x3', folgasFixas: ['qua'] });
    assert.equal(ed.status, 200);
    const r = await s.chama('POST', '/escala/sugerir', { colaboradorNovo: alvo, base: oficial, travas: {} });
    assert.equal(r.status, 200);
    const t = r.corpo.escala.trabalham;
    const quartas = Object.keys(t).filter((d) => new Date(d + 'T12:00:00Z').getUTCDay() === 3);
    for (const d of quartas) assert.ok(!t[d].includes(alvo), `folga fixa violada em ${d}`);
    assert.ok(Object.values(t).some((ids) => ids.includes(alvo)));
    // demais linhas preservadas (a base oficial ja cobre o minimo; so o alvo muda)
    let alteradas = 0;
    for (const d of Object.keys(oficial.trabalham)) {
      const a = oficial.trabalham[d].filter((i) => i !== alvo).sort().join();
      const b = t[d].filter((i) => i !== alvo).sort().join();
      if (a !== b) alteradas++;
    }
    assert.deepEqual(r.corpo.pontos, []);
    assert.ok(alteradas <= 6, `muitas linhas alheias alteradas: ${alteradas}`); // so ajusta as demais se a cobertura exigir
    // trava respeitada
    const dia = Object.keys(t).find((d) => !quartas.includes(d) && t[d].includes(alvo));
    const r2 = await s.chama('POST', '/escala/sugerir', { colaboradorNovo: alvo, base: oficial, travas: { [alvo]: { [dia]: 'folga' } } });
    assert.ok(!r2.corpo.escala.trabalham[dia].includes(alvo));
  } finally { s.fechar(); }
});
