// Gera saida/escala.json oficial: so colaboradores de dados/, sem ausencias (premissa P3).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAIZ, carregarDados } from '../core/carregarDados.js';
import { sugerir } from '../core/sugerir.js';
import { verificar } from '../core/verificar.js';

const { loja, colaboradores } = carregarDados('L004');
const r = sugerir({ loja, colaboradores });
const pontos = verificar(r.escala, loja, colaboradores);
if (pontos.length) {
  process.stderr.write(`Escala gerada ainda tem ${pontos.length} pontos de atenção.\n`);
  process.exit(1);
}
mkdirSync(join(RAIZ, 'saida'), { recursive: true });
writeFileSync(join(RAIZ, 'saida', 'escala.json'), JSON.stringify(r.escala, null, 2) + '\n');
process.stdout.write('saida/escala.json gerado.\n');
