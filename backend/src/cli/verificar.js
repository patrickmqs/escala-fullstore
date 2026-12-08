// CLI: imprime SO o JSON dos pontos de atencao. Erros vao para stderr (codigo 1).
import { readFileSync } from 'node:fs';
import { carregarDados, lerCadastros } from '../core/carregarDados.js';
import { verificar } from '../core/verificar.js';

try {
  const args = process.argv.slice(2);
  const completo = args.includes('--completo');
  const iCad = args.indexOf('--cadastros'); // opcional: usa outro cadastros.json no modo completo
  const arqCad = iCad >= 0 ? args[iCad + 1] : null;
  const arquivo = args.find((a, i) => !a.startsWith('--') && (iCad < 0 || i !== iCad + 1));
  if (!arquivo) throw new Error('Uso: verificar.cmd <escala.json> [--completo [--cadastros arquivo.json]]');
  const escala = JSON.parse(readFileSync(arquivo, 'utf8'));
  const { loja, colaboradores } = carregarDados(escala.loja, { completo, cadastros: arqCad ? lerCadastros(arqCad) : null });
  process.stdout.write(JSON.stringify(verificar(escala, loja, colaboradores), null, 2) + '\n');
} catch (e) {
  process.stderr.write(`Erro: ${e.message}\n`);
  process.exit(1);
}
