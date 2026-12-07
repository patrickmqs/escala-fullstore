import express from 'express';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { CAMINHO_CADASTROS, RAIZ, carregarDados } from '../core/carregarDados.js';
import { cobrir } from '../core/cobrir.js';
import { dataValida, ORDEM_SEMANA } from '../core/datas.js';
import { regimePorId, regimesPublicos, validarRegime } from '../core/regimes.js';
import { sugerir } from '../core/sugerir.js';
import { verificar } from '../core/verificar.js';
import { gravarCadastros, lerCadastros, proximoId } from '../store/cadastros.js';

const LOJA = 'L004';
const erro = (res, status, codigo, mensagem, campos) =>
  res.status(status).json({ erro: codigo, mensagem, ...(campos ? { campos } : {}) });

function validarEscala(e) {
  if (!e || typeof e !== 'object') return 'A escala deve ser um objeto.';
  if (typeof e.loja !== 'string' || !dataValida(e.inicio) || !dataValida(e.fim)) return 'Campos loja, inicio e fim são obrigatórios (datas AAAA-MM-DD).';
  if (!e.trabalham || typeof e.trabalham !== 'object' || Array.isArray(e.trabalham)) return 'O campo trabalham deve ser um objeto data -> ids.';
  for (const [d, ids] of Object.entries(e.trabalham)) {
    if (!dataValida(d) || !Array.isArray(ids) || ids.some((x) => typeof x !== 'string')) return `Entrada inválida em trabalham: ${d}.`;
  }
  return null;
}

export function criarApp({ caminhoCadastros = CAMINHO_CADASTROS, caminhoEscala = join(RAIZ, 'saida', 'escala.json') } = {}) {
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  const dados = () => carregarDados(LOJA, { completo: true, cadastros: lerCadastros(caminhoCadastros) });
  const publico = ({ ausencias, ...c }) => ({ ...c, ausencias });

  app.get('/api/loja', (req, res) => res.json(dados().loja));
  app.get('/api/regimes', (req, res) => res.json(regimesPublicos()));
  app.get('/api/colaboradores', (req, res) => res.json(dados().colaboradores.map(publico)));

  function validarColaborador(b, parcial = false) {
    const campos = {};
    if (!parcial || 'nome' in b) if (!String(b.nome ?? '').trim()) campos.nome = 'obrigatório';
    if (!parcial || 'cargo' in b) if (!['gerente', 'vendedor'].includes(b.cargo)) campos.cargo = 'cargo inválido';
    if (!parcial || 'admissao' in b) if (!dataValida(b.admissao)) campos.admissao = 'data inválida (AAAA-MM-DD)';
    if ('desligamento' in b && b.desligamento != null && !dataValida(b.desligamento)) campos.desligamento = 'data inválida (AAAA-MM-DD)';
    if ('jornada' in b && !['integral', 'meio'].includes(b.jornada)) campos.jornada = 'jornada inválida';
    const fixas = b.folgasFixas ?? [];
    if (!Array.isArray(fixas) || fixas.some((d) => !ORDEM_SEMANA.includes(d))) campos.folgasFixas = 'dias inválidos';
    else if (new Set(fixas).size !== fixas.length) campos.folgasFixas = 'dias repetidos';
    const idRegime = b.regime ?? '5x2';
    const re = validarRegime(idRegime);
    if (re) return { status: 422, erro: re.erro, mensagem: re.mensagem, campos: { regime: re.mensagem } };
    if (!campos.folgasFixas && fixas.length > regimePorId(idRegime).folga) {
      campos.folgasFixas = `no máximo ${regimePorId(idRegime).folga} folgas fixas para o regime ${idRegime}`;
    }
    return Object.keys(campos).length ? { status: 422, erro: 'validacao', mensagem: 'Dados inválidos.', campos } : null;
  }

  app.post('/api/colaboradores', (req, res) => {
    const b = req.body ?? {};
    const v = validarColaborador(b);
    if (v) return erro(res, v.status, v.erro, v.mensagem, v.campos);
    const cad = lerCadastros(caminhoCadastros);
    const ids = dados().colaboradores.map((c) => c.id);
    const novo = {
      id: proximoId('C', ids.filter((i) => i.startsWith('C9')), 9001, 4),
      nome: String(b.nome).trim(), cargo: b.cargo, admissao: b.admissao, desligamento: b.desligamento ?? null,
      anotacao: b.anotacao ?? '', regime: b.regime ?? '5x2', jornada: b.jornada ?? 'integral',
      folgasFixas: b.folgasFixas ?? [], origem: 'cadastro', ferias: [],
    };
    cad.colaboradores.push(novo);
    gravarCadastros(cad, caminhoCadastros);
    res.status(201).json({ ...novo, ausencias: [] });
  });

  app.put('/api/colaboradores/:id', (req, res) => {
    const atual = dados().colaboradores.find((c) => c.id === req.params.id);
    if (!atual) return erro(res, 404, 'nao_encontrado', 'Colaborador não encontrado.');
    const b = req.body ?? {};
    const campos = {};
    for (const k of ['regime', 'jornada', 'folgasFixas', 'anotacao', 'desligamento']) if (k in b) campos[k] = b[k];
    const v = validarColaborador({ ...atual, ...campos }, true);
    if (v) return erro(res, v.status, v.erro, v.mensagem, v.campos);
    const cad = lerCadastros(caminhoCadastros);
    cad.sobreposicoes[atual.id] = { ...(cad.sobreposicoes[atual.id] ?? {}), ...campos };
    gravarCadastros(cad, caminhoCadastros);
    res.json(publico(dados().colaboradores.find((c) => c.id === atual.id)));
  });

  const lerEscalaCorpo = (req, res) => {
    const e = req.body?.escala;
    const msg = validarEscala(e);
    if (msg) { erro(res, 422, 'escala_invalida', msg); return null; }
    return e;
  };

  app.post('/api/escala/verificar', (req, res) => {
    const e = lerEscalaCorpo(req, res); if (!e) return;
    const { loja, colaboradores } = dados();
    res.json(verificar(e, loja, colaboradores));
  });

  app.post('/api/escala/sugerir', (req, res) => {
    const { colaboradorNovo = null, base = null, travas = {}, reescreverTudo = false } = req.body ?? {};
    if (base) { const m = validarEscala(base); if (m) return erro(res, 422, 'escala_invalida', m); }
    const { loja, colaboradores } = dados();
    if (colaboradorNovo && !colaboradores.some((c) => c.id === colaboradorNovo)) return erro(res, 422, 'colaborador_inexistente', 'colaboradorNovo não existe.');
    res.json(sugerir({ loja, colaboradores, base, travas, colaboradorNovo, reescreverTudo }));
  });

  app.get('/api/escala', (req, res) => {
    if (!existsSync(caminhoEscala)) return erro(res, 404, 'sem_escala', 'Nenhuma escala salva.');
    res.json(JSON.parse(readFileSync(caminhoEscala, 'utf8')));
  });

  app.put('/api/escala', (req, res) => {
    const msg = validarEscala(req.body);
    if (msg) return erro(res, 422, 'escala_invalida', msg);
    mkdirSync(dirname(caminhoEscala), { recursive: true });
    writeFileSync(caminhoEscala, JSON.stringify(req.body, null, 2) + '\n');
    const { loja, colaboradores } = dados();
    res.json({ salvo: true, pontos: verificar(req.body, loja, colaboradores) });
  });

  // Ausencias
  app.get('/api/ausencias', (req, res) => res.json(lerCadastros(caminhoCadastros).ausencias));

  app.post('/api/ausencias', (req, res) => {
    const { colaborador, inicio, fim, motivo, observacao } = req.body ?? {};
    const { loja, colaboradores } = dados();
    const campos = {};
    if (!colaboradores.some((c) => c.id === colaborador)) campos.colaborador = 'colaborador não existe';
    if (!dataValida(inicio)) campos.inicio = 'data inválida (AAAA-MM-DD)';
    if (!dataValida(fim)) campos.fim = 'data inválida (AAAA-MM-DD)';
    if (!campos.inicio && !campos.fim && inicio > fim) campos.fim = 'deve ser igual ou posterior ao início';
    if (!['atestado', 'imprevisto'].includes(motivo)) campos.motivo = 'use atestado ou imprevisto';
    if (Object.keys(campos).length) return erro(res, 422, 'validacao', 'Dados inválidos.', campos);
    const cad = lerCadastros(caminhoCadastros);
    const ausencia = { id: proximoId('AU', cad.ausencias.map((a) => a.id), 1, 3), colaborador, inicio, fim, motivo, ...(observacao ? { observacao } : {}) };
    cad.ausencias.push(ausencia);
    gravarCadastros(cad, caminhoCadastros);
    const fora = fim < loja.periodo.inicio || inicio > loja.periodo.fim;
    res.status(201).json({ ausencia, aviso: fora ? 'fora_do_periodo' : null });
  });

  app.delete('/api/ausencias/:id', (req, res) => {
    const cad = lerCadastros(caminhoCadastros);
    cad.ausencias = cad.ausencias.filter((a) => a.id !== req.params.id);
    gravarCadastros(cad, caminhoCadastros);
    res.status(204).end();
  });

  app.post('/api/escala/cobrir', (req, res) => {
    const e = lerEscalaCorpo(req, res); if (!e) return;
    const { loja, colaboradores } = dados();
    res.json(cobrir({ loja, colaboradores, escala: e, travas: req.body.travas ?? {} }));
  });

  app.use((req, res) => erro(res, 404, 'nao_encontrado', 'Rota não encontrada.'));
  app.use((err, req, res, next) => erro(res, err.status ?? 500, 'erro_interno', err.message)); // eslint-disable-line no-unused-vars
  return app;
}
