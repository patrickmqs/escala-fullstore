// CLI: imprime SO o JSON dos pontos de atencao. Erros vao para stderr (codigo 1).
import { readFileSync } from 'node:fs';
import { carregarDados } from '../core/carregarDados.js';
import { verificar } from '../core/verificar.js';

try {
  const args = process.argv.slice(2);
  const completo = args.includes('--completo');
  const arquivo = args.find((a) => !a.startsWith('--'));
  if (!arquivo) throw new Error('Uso: verificar.cmd <escala.json> [--completo]');
  const escala = JSON.parse(readFileSync(arquivo, 'utf8'));
  const { loja, colaboradores } = carregarDados(escala.loja, { completo });
  process.stdout.write(JSON.stringify(verificar(escala, loja, colaboradores), null, 2) + '\n');
} catch (e) {
  process.stderr.write(`Erro: ${e.message}\n`);
  process.exit(1);
}
