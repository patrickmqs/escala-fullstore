import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RAIZ, carregarDados } from '../src/core/carregarDados.js';
import { cobrir } from '../src/core/cobrir.js';
import { criarApp } from '../src/api/app.js';
import { CONTA_GERENTE, PESO_MEIO_PERIODO, pesoCobertura, verificar } from '../src/core/verificar.js';
import { semanasDoPeriodo } from '../src/core/datas.js';

const oficial = JSON.parse(readFileSync(join(RAIZ, 'saida', 'escala.json'), 'utf8'));
const { loja, colaboradores } = carregarDados('L004', { oficiais: [] }); // 11 do CSV, todos integrais
const SEG = '2027-03-01'; // minimo 5

test('peso: integral 1, meio periodo 0,5, gerente conta (P1/P2)', () => {
  assert.equal(CONTA_GERENTE, true);
  assert.equal(PESO_MEIO_PERIODO, 0.5);
  assert.equal(pesoCobertura({ cargo: 'vendedor', jornada: 'integral' }), 1);
  assert.equal(pesoCobertura({ cargo: 'vendedor', jornada: 'meio' }), 0.5);
  assert.equal(pesoCobertura({ cargo: 'gerente', jornada: 'integral' }), 1);
});

test('cobertura fracionaria: 1 meio periodo + 4 integrais para minimo 5 => atual 4,5 e faltam 0,5', () => {
  const cols = colaboradores.map((c) => (c.id === 'C0031' ? { ...c, jornada: 'meio' } : c));
  const escala = { loja: 'L004', inicio: '2027-03-01', fim: '2027-03-28', trabalham: { [SEG]: ['C0031', 'C0032', 'C0033', 'C0034', 'C0039'] } };
  const p = verificar(escala, loja, cols).find((x) => x.tipo === 'cobertura_minima' && x.data === SEG);
  assert.equal(p.atual, 4.5);
  assert.equal(p.faltam, 0.5);
  assert.equal(p.minimo, 5);
  assert.equal(p.mensagem, `Cobertura 4,5/5 em ${SEG}.`);
  // com 5 integrais fecha
  const ok = { ...escala, trabalham: { [SEG]: ['C0032', 'C0033', 'C0034', 'C0039', 'C0035'] } };
  assert.ok(!verificar(ok, loja, cols).some((x) => x.tipo === 'cobertura_minima' && x.data === SEG));
});

test('cobrir: ausencia do Otavio (meio periodo) pesa 0,5 no impacto', () => {
  const dia = '2027-03-02'; // terca, minimo 5; todos os do CSV disponiveis exceto Paula (admitida em 17/03) e Marcelo (so a partir de 15/03 volta; aqui disponivel)
  const base = carregarDados('L004');
  const cols = base.colaboradores.map((c) => (c.id === 'C9001' ? { ...c, ausencias: [{ id: 'AU1', inicio: dia, fim: dia, motivo: 'atestado' }] }
    : c.id === 'C0031' ? { ...c, jornada: 'meio' } : c));
  // 0,5 (Otavio) + 0,5 (Bianca, meio) + 4 integrais = 5
  const escala = { ...oficial, trabalham: { ...oficial.trabalham, [dia]: ['C9001', 'C0031', 'C0032', 'C0033', 'C0034', 'C0039'] } };
  assert.ok(!verificar(escala, base.loja, base.colaboradores.map((c) => (c.id === 'C0031' ? { ...c, jornada: 'meio' } : c))).some((p) => p.tipo === 'cobertura_minima' && p.data === dia));
  const r = cobrir({ loja: base.loja, colaboradores: cols, escala });
  const i = r.impacto.find((x) => x.tipo === 'cobertura_minima' && x.data === dia);
  assert.equal(i.atual, 4.5);
  assert.equal(i.faltam, 0.5);
});

test('Otavio oficial: carregado no modo padrao, 4x3 meio periodo, e a escala oficial passa em [] sem cadastros', () => {
  const d = carregarDados('L004');
  const o = d.colaboradores.find((c) => c.id === 'C9001');
  assert.equal(o.nome, 'Otávio');
  assert.equal(o.origem, 'oficial');
  assert.equal(o.regime, '4x3');
  assert.equal(o.jornada, 'meio');
  assert.deepEqual(o.folgasFixas, []);
  assert.deepEqual(verificar(oficial, d.loja, d.colaboradores), []);
  const limpo = carregarDados('L004', { completo: true, cadastros: { colaboradores: [], sobreposicoes: {}, ausencias: [] } });
  assert.deepEqual(verificar(oficial, limpo.loja, limpo.colaboradores), []);
  for (const s of semanasDoPeriodo('2027-03-01', '2027-03-28')) {
    assert.equal(s.dias.filter((x) => (oficial.trabalham[x] ?? []).includes('C9001')).length, 4);
  }
});

async function subir(opcoes = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'peso-'));
  const caminhoOficial = join(dir, 'oficial.json');
  writeFileSync(caminhoOficial, JSON.stringify(oficial));
  const caminhoTrabalho = join(dir, 'escala-trabalho.json');
  if (opcoes.trabalho) writeFileSync(caminhoTrabalho, JSON.stringify(opcoes.trabalho));
  const server = criarApp({ caminhoCadastros: join(dir, 'cad.json'), caminhoEscala: caminhoOficial, caminhoTrabalho }).listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const chama = async (m, rota, corpo) => {
    const r = await fetch(base + rota, { method: m, headers: { 'content-type': 'application/json' }, body: corpo ? JSON.stringify(corpo) : undefined });
    const t = await r.text();
    return { status: r.status, corpo: t ? JSON.parse(t) : null };
  };
  return { chama, dir, caminhoTrabalho, fechar: () => server.close() };
}

test('API: /loja expoe contaGerente e pesoMeioPeriodo; Otavio listado, sem exclusao (409), sem duplicar na edicao', async () => {
  const s = await subir();
  try {
    const l = (await s.chama('GET', '/loja')).corpo;
    assert.equal(l.contaGerente, true);
    assert.equal(l.pesoMeioPeriodo, 0.5);
    const lista = (await s.chama('GET', '/colaboradores')).corpo;
    assert.equal(lista.filter((c) => c.id === 'C9001').length, 1);
    const del = await s.chama('DELETE', '/colaboradores/C9001');
    assert.equal(del.status, 409);
    assert.equal(del.corpo.erro, 'colaborador_oficial');
    const ed = await s.chama('PUT', '/colaboradores/C9001', { folgasFixas: ['seg'] });
    assert.equal(ed.status, 200);
    const lista2 = (await s.chama('GET', '/colaboradores')).corpo;
    assert.equal(lista2.filter((c) => c.id === 'C9001').length, 1);
    assert.deepEqual(lista2.find((c) => c.id === 'C9001').folgasFixas, ['seg']);
    const novo = await s.chama('POST', '/colaboradores', { nome: 'N', cargo: 'vendedor', admissao: '2027-01-01' });
    assert.equal(novo.corpo.id, 'C9002');
  } finally { s.fechar(); }
});

test('garantir linhas: escala de trabalho sem o Otavio ganha a linha dele (4x3) e preserva as demais; oficial intacta', async () => {
  const semOtavio = structuredClone(oficial);
  for (const d of Object.keys(semOtavio.trabalham)) semOtavio.trabalham[d] = semOtavio.trabalham[d].filter((i) => i !== 'C9001');
  const s = await subir({ trabalho: semOtavio });
  try {
    const g = await s.chama('GET', '/escala');
    assert.equal(g.status, 200);
    for (const sem of semanasDoPeriodo('2027-03-01', '2027-03-28')) {
      assert.equal(sem.dias.filter((x) => (g.corpo.trabalham[x] ?? []).includes('C9001')).length, 4);
    }
    for (const d of Object.keys(semOtavio.trabalham)) {
      assert.deepEqual((g.corpo.trabalham[d] ?? []).filter((i) => i !== 'C9001').sort(), semOtavio.trabalham[d].slice().sort());
    }
    assert.deepEqual(JSON.parse(readFileSync(s.caminhoTrabalho, 'utf8')), g.corpo, 'gravado na escala de trabalho');
    assert.equal(readFileSync(join(s.dir, 'oficial.json'), 'utf8'), JSON.stringify(oficial), 'oficial intacta');
    const v = await s.chama('POST', '/escala/verificar', { escala: g.corpo });
    assert.deepEqual(v.corpo, []);
  } finally { s.fechar(); }
});
