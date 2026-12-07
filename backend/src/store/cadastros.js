import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { CAMINHO_CADASTROS, lerCadastros } from '../core/carregarDados.js';

export { CAMINHO_CADASTROS, lerCadastros };

export function gravarCadastros(cad, caminho = CAMINHO_CADASTROS) {
  mkdirSync(dirname(caminho), { recursive: true });
  writeFileSync(caminho, JSON.stringify(cad, null, 2) + '\n');
}

export function proximoId(prefixo, ids, inicio, largura) {
  const nums = ids.filter((i) => i.startsWith(prefixo)).map((i) => Number(i.slice(prefixo.length))).filter(Number.isFinite);
  return prefixo + String(Math.max(inicio - 1, ...nums) + 1).padStart(largura, '0');
}
