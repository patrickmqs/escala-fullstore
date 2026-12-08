import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsv } from './csv.js';
import { parseData } from './datas.js';
import { REGIME_PADRAO } from './regimes.js';

export const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
export const CAMINHO_CADASTROS = join(RAIZ, 'backend', 'data', 'cadastros.json');
export const CAMINHO_OFICIAIS = join(RAIZ, 'backend', 'config', 'colaboradores-oficiais.json');
const DIAS_CSV = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'];

const PERIODO = { inicio: '2027-03-01', fim: '2027-03-28' };

const lerCsv = (raiz, nome) => parseCsv(readFileSync(join(raiz, 'dados', nome), 'utf8'));

export function normalizarCargo(c) {
  const t = String(c ?? '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (t.startsWith('gerente')) return 'gerente';
  return 'vendedor';
}

export function lerCadastros(caminho = CAMINHO_CADASTROS) {
  const vazio = { colaboradores: [], sobreposicoes: {}, ausencias: [] };
  if (!existsSync(caminho)) return vazio;
  try {
    return { ...vazio, ...JSON.parse(readFileSync(caminho, 'utf8')) };
  } catch {
    return vazio;
  }
}

export function lerOficiais(caminho = CAMINHO_OFICIAIS) {
  if (!existsSync(caminho)) return [];
  return JSON.parse(readFileSync(caminho, 'utf8')).colaboradores ?? [];
}

export const ordenar = (lista) =>
  [...lista].sort((a, b) => (a.cargo === 'gerente' ? 0 : 1) - (b.cargo === 'gerente' ? 0 : 1) || a.nome.localeCompare(b.nome, 'pt-BR'));

/**
 * Le dados/ (somente leitura), limpa e devolve { loja, colaboradores, ausencias }.
 * Sempre soma os colaboradores oficiais versionados (backend/config/colaboradores-oficiais.json).
 * completo=true soma tambem backend/data/cadastros.json (cadastrados, sobreposicoes e ausencias).
 */
export function carregarDados(lojaId = 'L004', { completo = false, raiz = RAIZ, cadastros = null, oficiais = null } = {}) {
  const l = lerCsv(raiz, 'lojas.csv').find((x) => x.loja_id === lojaId);
  if (!l) throw new Error(`Loja "${lojaId}" não encontrada em dados/lojas.csv`);
  const cob = lerCsv(raiz, 'cobertura_minima.csv').find((x) => x.loja_id === lojaId);
  if (!cob) throw new Error(`Cobertura mínima da loja "${lojaId}" não encontrada`);
  const loja = {
    id: l.loja_id, nome: l.nome, cidade: l.cidade, uf: l.uf, gerente: l.gerente_loja,
    abreDomingo: l.abre_domingo.toLowerCase() === 'sim',
    periodo: { ...PERIODO },
    coberturaMinima: Object.fromEntries(DIAS_CSV.map((d) => [d, Number(cob[d])])),
  };

  const ferias = lerCsv(raiz, 'ferias.csv').filter((f) => f.loja_id === lojaId);
  const vistos = new Set();
  const colaboradores = [];
  for (const r of lerCsv(raiz, 'colaboradores.csv')) {
    if (r.loja_id !== lojaId || vistos.has(r.colaborador_id)) continue;
    vistos.add(r.colaborador_id);
    colaboradores.push({
      id: r.colaborador_id, nome: r.nome, cargo: normalizarCargo(r.cargo),
      admissao: parseData(r.data_admissao), desligamento: parseData(r.data_desligamento),
      anotacao: r.anotacao_do_gerente, regime: REGIME_PADRAO, jornada: 'integral', folgasFixas: [],
      origem: 'csv',
      ferias: ferias.filter((f) => f.colaborador_id === r.colaborador_id)
        .map((f) => ({ inicio: parseData(f.inicio), fim: parseData(f.fim) })),
      ausencias: [],
    });
  }

  for (const c of oficiais ?? lerOficiais()) {
    if (vistos.has(c.id)) continue;
    vistos.add(c.id);
    colaboradores.push({ ferias: [], folgasFixas: [], ...c, origem: 'oficial', ausencias: [] });
  }

  let ausencias = [];
  if (completo) {
    const cad = cadastros ?? lerCadastros();
    for (const c of cad.colaboradores) if (!vistos.has(c.id)) colaboradores.push({ ferias: [], ...c, origem: 'cadastro', ausencias: [] });
    for (const c of colaboradores) Object.assign(c, cad.sobreposicoes?.[c.id] ?? {});
    ausencias = cad.ausencias ?? [];
    for (const a of ausencias) {
      colaboradores.find((c) => c.id === a.colaborador)?.ausencias.push({ id: a.id, inicio: a.inicio, fim: a.fim, motivo: a.motivo });
    }
  }
  return { loja, colaboradores: ordenar(colaboradores), ausencias };
}
