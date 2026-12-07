// Gera docs/spec/mocks/*.json a partir da API real, usando arquivos temporarios (nao suja o cadastro).
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { criarApp } from '../api/app.js';
import { RAIZ } from '../core/carregarDados.js';

const dir = mkdtempSync(join(tmpdir(), 'mocks-'));
const server = criarApp({ caminhoCadastros: join(dir, 'c.json'), caminhoEscala: join(dir, 'e.json') }).listen(0);
await new Promise((r) => server.once('listening', r));
const base = `http://127.0.0.1:${server.address().port}/api`;
const chama = async (m, rota, corpo) => {
  const r = await fetch(base + rota, { method: m, headers: { 'content-type': 'application/json' }, body: corpo ? JSON.stringify(corpo) : undefined });
  const t = await r.text();
  return t ? JSON.parse(t) : null;
};
const saida = join(RAIZ, 'docs', 'spec', 'mocks');
mkdirSync(saida, { recursive: true });
const gravar = (nome, v) => writeFileSync(join(saida, nome), JSON.stringify(v, null, 2) + '\n');
const oficial = JSON.parse(readFileSync(join(RAIZ, 'saida', 'escala.json'), 'utf8'));

gravar('loja.json', await chama('GET', '/loja'));
gravar('regimes.json', await chama('GET', '/regimes'));
gravar('colaboradores.json', await chama('GET', '/colaboradores'));
gravar('escala.json', oficial);
gravar('verificar.json', await chama('POST', '/escala/verificar', { escala: { ...oficial, trabalham: {} } }));
gravar('sugerir.json', await chama('POST', '/escala/sugerir', { travas: {} }));
const aus = await chama('POST', '/ausencias', { colaborador: 'C0032', inicio: '2027-03-10', fim: '2027-03-12', motivo: 'atestado' });
gravar('ausencias-post.json', aus);
gravar('ausencias.json', await chama('GET', '/ausencias'));
gravar('cobrir.json', await chama('POST', '/escala/cobrir', { escala: oficial, travas: {} }));
server.close();
