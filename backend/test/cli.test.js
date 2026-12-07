import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RAIZ } from '../src/core/carregarDados.js';

const rodar = (...args) => spawnSync('cmd.exe', ['/c', join(RAIZ, 'verificar.cmd'), ...args], { cwd: RAIZ, encoding: 'utf8' });

test('verificar.cmd imprime so JSON valido', () => {
  const f = join(mkdtempSync(join(tmpdir(), 'esc-')), 'e.json');
  writeFileSync(f, JSON.stringify({ loja: 'L004', inicio: '2027-03-01', fim: '2027-03-28', trabalham: { '2027-03-09': ['C0035'] } }));
  const r = rodar(f);
  assert.equal(r.status, 0);
  const p = JSON.parse(r.stdout);
  assert.ok(p.some((x) => x.tipo === 'indisponivel' && x.colaborador === 'C0035'));
});
test('verificar.cmd: erro vai para stderr', () => {
  const r = rodar('nao-existe.json');
  assert.notEqual(r.status, 0);
  assert.equal(r.stdout, '');
  assert.ok(r.stderr.length > 0);
});
