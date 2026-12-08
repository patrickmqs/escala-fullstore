import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarDados } from '../src/core/carregarDados.js';
import { sugerir } from '../src/core/sugerir.js';
import { verificar } from '../src/core/verificar.js';

const { loja, colaboradores } = carregarDados('L004');

test('A13 sugestao da L004 sem travas passa em verificar com []', () => {
  const t = Date.now();
  const r = sugerir({ loja, colaboradores });
  console.log('tempo sugerir ms', Date.now() - t);
  assert.deepEqual(verificar(r.escala, loja, colaboradores), []);
  assert.equal(r.inviavel, false);
});

test('A12 folga fixa na segunda: ninguem com fixa aparece na segunda; sem folga_fixa', () => {
  const cols = colaboradores.map((c) => (['C0031', 'C0032'].includes(c.id) ? { ...c, folgasFixas: ['seg'] } : c));
  const r = sugerir({ loja, colaboradores: cols });
  for (const d of ['2027-03-01', '2027-03-08', '2027-03-15', '2027-03-22']) {
    const ids = r.escala.trabalham[d] ?? [];
    assert.ok(!ids.includes('C0031') && !ids.includes('C0032'));
  }
  assert.equal(r.pontos.filter((p) => p.tipo === 'folga_fixa').length, 0);
  assert.equal(r.inviavel, false);
});

test('A14 travas impossiveis: inviavel=true com avisos, nunca quebra calado', () => {
  const travas = {};
  for (const c of colaboradores) travas[c.id] = { '2027-03-06': 'folga' };
  const r = sugerir({ loja, colaboradores, travas });
  assert.equal(r.inviavel, true);
  const av = r.avisos.find((a) => a.data === '2027-03-06');
  assert.ok(av);
  assert.equal(av.codigo, 'trava_conflita_cobertura');
  assert.ok(!(r.escala.trabalham['2027-03-06'] ?? []).length);
});

test('B8 novo colaborador: preserva as outras linhas', () => {
  const base = sugerir({ loja, colaboradores }).escala;
  const novo = { id: 'C9005', nome: 'Otavio', cargo: 'vendedor', admissao: '2027-01-01', desligamento: null, anotacao: '', regime: '4x3', jornada: 'meio', folgasFixas: ['dom'], origem: 'cadastro', ferias: [], ausencias: [] };
  const cols = [...colaboradores, novo];
  const r = sugerir({ loja, colaboradores: cols, base, colaboradorNovo: 'C9005' });
  for (const d of Object.keys(base.trabalham)) {
    assert.deepEqual((r.escala.trabalham[d] ?? []).filter((x) => x !== 'C9005'), base.trabalham[d]);
  }
  assert.deepEqual(r.pontos, []);
  assert.ok(Object.entries(r.escala.trabalham).some(([, v]) => v.includes('C9005')));
});
