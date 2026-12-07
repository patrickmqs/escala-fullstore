import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarDados } from '../src/core/carregarDados.js';
import { verificar } from '../src/core/verificar.js';
import { intervalo } from '../src/core/datas.js';

const { loja, colaboradores } = carregarDados('L004');
const DIAS = intervalo('2027-03-01', '2027-03-28');

// escala so com as linhas informadas: { id: [datas] }
function escala(linhas) {
  const trabalham = {};
  for (const [id, datas] of Object.entries(linhas)) for (const d of datas) (trabalham[d] ||= []).push(id);
  return { loja: 'L004', inicio: '2027-03-01', fim: '2027-03-28', trabalham };
}
const pts = (e, cols = colaboradores) => verificar(e, loja, cols);
const acha = (p, tipo, extra = {}) => p.filter((x) => x.tipo === tipo && Object.entries(extra).every(([k, v]) => x[k] === v));
const d = (n) => `2027-03-${String(n).padStart(2, '0')}`;

test('A1 escala vazia: cobertura nos 28 dias; sem folgas_semana para semana indisponivel', () => {
  const p = pts(escala({}));
  assert.equal(acha(p, 'cobertura_minima').length, 28);
  assert.equal(acha(p, 'folgas_semana', { colaborador: 'C0035', data: d(8) }).length, 0);
});
test('A2 Marcelo escalado em 09/03', () => {
  assert.equal(acha(pts(escala({ C0035: [d(9)] })), 'indisponivel', { data: d(9), colaborador: 'C0035' }).length, 1);
});
test('A3 seis dias seguidos 01 a 06/03 gera 1 item em 06/03', () => {
  const p = pts(escala({ C0031: [1, 2, 3, 4, 5, 6, 7].map(d) }));
  assert.equal(acha(p, 'dias_seguidos', { colaborador: 'C0031' }).length, 1);
  assert.equal(acha(p, 'dias_seguidos', { colaborador: 'C0031', data: d(6) }).length, 1);
});
test('A4 virada de semana: qui 04 a ter 09 gera item em 09/03', () => {
  const p = pts(escala({ C0031: [4, 5, 6, 7, 8, 9].map(d) }));
  assert.equal(acha(p, 'dias_seguidos', { colaborador: 'C0031', data: d(9) }).length, 1);
});
test('A5 todos os domingos trabalhados', () => {
  const p = pts(escala({ C0031: [7, 14, 21, 28].map(d) }));
  assert.equal(acha(p, 'domingo_no_mes', { colaborador: 'C0031', data: null }).length, 1);
  assert.equal(acha(p, 'domingo_no_mes', { colaborador: 'C0032' }).length, 0);
});
test('A6 Vanessa em 20/03 (desligada em 19/03)', () => {
  assert.equal(acha(pts(escala({ C0038: [d(20)] })), 'indisponivel', { colaborador: 'C0038', data: d(20) }).length, 1);
});
test('A7 Paula em 16/03 (admitida em 17/03)', () => {
  assert.equal(acha(pts(escala({ C1203: [d(16)] })), 'indisponivel', { colaborador: 'C1203', data: d(16) }).length, 1);
});
test('A8 semana S2 de Marcelo com 0 dias nao gera folgas_semana', () => {
  assert.equal(acha(pts(escala({ C0035: [] })), 'folgas_semana', { colaborador: 'C0035', data: d(8) }).length, 0);
});
test('A9 seis dias na S1 para 5x2', () => {
  const p = pts(escala({ C0031: [1, 2, 3, 4, 5, 6].map(d) }));
  assert.equal(acha(p, 'folgas_semana', { colaborador: 'C0031', data: d(1) }).length, 1);
});
test('A10 4x3 com 4 dias na semana nao gera folgas_semana; com 5 gera', () => {
  const cols = colaboradores.map((c) => (c.id === 'C0034' ? { ...c, regime: '4x3', jornada: 'meio' } : c));
  assert.equal(acha(pts(escala({ C0034: [1, 2, 3, 4].map(d) }), cols), 'folgas_semana', { colaborador: 'C0034', data: d(1) }).length, 0);
  assert.equal(acha(pts(escala({ C0034: [1, 2, 3, 4, 5].map(d) }), cols), 'folgas_semana', { colaborador: 'C0034', data: d(1) }).length, 1);
});
test('folga_fixa e regime_proibido', () => {
  const cols = colaboradores.map((c) => (c.id === 'C0031' ? { ...c, folgasFixas: ['sab'] } : c.id === 'C0032' ? { ...c, regime: '6x1' } : c));
  const p = pts(escala({ C0031: [d(6)] }), cols);
  assert.equal(acha(p, 'folga_fixa', { colaborador: 'C0031', data: d(6) }).length, 1);
  assert.equal(acha(p, 'regime_proibido', { colaborador: 'C0032' }).length, 1);
});
test('ausencia (AU1): indisponivel de Sabrina em 10, 11 e 12/03 e nao cobra regra 1', () => {
  const cols = colaboradores.map((c) => (c.id === 'C0032' ? { ...c, ausencias: [{ inicio: d(10), fim: d(12), motivo: 'atestado' }] } : c));
  const p = pts(escala({ C0032: [10, 11, 12].map(d) }), cols);
  assert.equal(acha(p, 'indisponivel', { colaborador: 'C0032' }).length, 3);
  assert.equal(acha(p, 'folgas_semana', { colaborador: 'C0032', data: d(8) }).length, 0);
});
