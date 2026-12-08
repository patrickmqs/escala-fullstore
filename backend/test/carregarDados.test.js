import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarDados } from '../src/core/carregarDados.js';
import { diaSemana, parseData, semanasDoPeriodo } from '../src/core/datas.js';

test('datas: DD/MM/AAAA, dia da semana e semanas', () => {
  assert.equal(parseData('17/03/2027'), '2027-03-17');
  assert.equal(diaSemana('2027-03-01'), 'seg');
  assert.equal(diaSemana('2027-03-28'), 'dom');
  assert.equal(semanasDoPeriodo('2027-03-01', '2027-03-28').length, 4);
});

test('carregarDados: 11 do CSV + Otavio oficial, dedup, datas, cargo, ferias', () => {
  const { loja, colaboradores: cs } = carregarDados('L004');
  assert.equal(cs.length, 12);
  assert.equal(cs.find((c) => c.id === 'C9001').origem, 'oficial');
  assert.equal(carregarDados('L004', { oficiais: [] }).colaboradores.length, 11);
  assert.equal(cs[0].id, 'C0030');
  assert.equal(cs.filter((c) => c.id === 'C0033').length, 1);
  const por = Object.fromEntries(cs.map((c) => [c.id, c]));
  assert.equal(por.C1203.admissao, '2027-03-17');
  assert.equal(por.C0036.cargo, 'vendedor');
  assert.deepEqual(por.C0036.ferias, [{ inicio: '2027-03-17', fim: '2027-03-23' }]);
  assert.equal(por.C0038.desligamento, '2027-03-19');
  assert.equal(loja.coberturaMinima.sab, 8);
});
