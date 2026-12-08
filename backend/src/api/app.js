import express from 'express';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { CAMINHO_CADASTROS, RAIZ, carregarDados } from '../core/carregarDados.js';
import { cobrir } from '../core/cobrir.js';
import { corrigir } from '../core/corrigir.js';
import { dataValida, intervalo, ORDEM_SEMANA } from '../core/datas.js';
import { regimePorId, regimesPublicos, validarRegime } from '../core/regimes.js';
import { sugerir } from '../core/sugerir.js';
import { CONTA_GERENTE, PESO_MEIO_PERIODO, disponivel, verificar } from '../core/verificar.js';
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

function lerEscalaArquivo(caminho) {
  if (!existsSync(caminho)) return null;
  try {
    const e = JSON.parse(readFileSync(caminho, 'utf8'));
    return validarEscala(e) ? null : e;
  } catch {
    return null; // arquivo vazio ou malformado: tratado como ausente
  }
}

// caminhoEscala = escala OFICIAL (saida/escala.json, so dados/, a API apenas le).
// caminhoTrabalho = escala editavel, inclui os cadastrados (a API le e grava aqui; P3).
export function criarApp({
  caminhoCadastros = CAMINHO_CADASTROS,
  caminhoEscala = join(RAIZ, 'saida', 'escala.json'),
  caminhoTrabalho = join(dirname(caminhoCadastros), 'escala-trabalho.json'),
} = {}) {
  const escalaAtual = () => lerEscalaArquivo(caminhoTrabalho) ?? lerEscalaArquivo(caminhoEscala);
  const gravarTrabalho = (e) => {
    mkdirSync(dirname(caminhoTrabalho), { recursive: true });
    writeFileSync(caminhoTrabalho, JSON.stringify(e, null, 2) + '\n');
  };
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  // Nada da API pode ser reaproveitado do cache do navegador: o estado muda a cada edição.
  app.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  const dados = () => carregarDados(LOJA, { completo: true, cadastros: lerCadastros(caminhoCadastros) });
  const publico = ({ ausencias, ...c }) => ({ ...c, ausencias });

  app.get('/api/loja', (req, res) => res.json({ ...dados().loja, contaGerente: CONTA_GERENTE, pesoMeioPeriodo: PESO_MEIO_PERIODO }));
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
    // T2: o novo entra na escala de trabalho com a linha sugerida (nunca com 0 dias).
    try {
      const { loja, colaboradores } = dados();
      const base = escalaAtual();
      gravarTrabalho(sugerir({ loja, colaboradores, base, travas: {}, colaboradorNovo: novo.id }).escala);
    } catch (e) {
      console.error('Falha ao incluir o novo colaborador na escala de trabalho:', e);
    }
    res.status(201).json({ ...novo, ausencias: [] });
  });

  app.put('/api/colaboradores/:id', (req, res) => {
    const atual = dados().colaboradores.find((c) => c.id === req.params.id);
    if (!atual) return erro(res, 404, 'nao_encontrado', 'Colaborador não encontrado.');
    const b = req.body ?? {};
    const campos = {};
    for (const k of ['nome', 'cargo', 'admissao', 'regime', 'jornada', 'folgasFixas', 'anotacao', 'desligamento']) if (k in b) campos[k] = b[k];
    if (typeof campos.nome === 'string') campos.nome = campos.nome.trim();
    const v = validarColaborador({ ...atual, ...campos }, true);
    if (v) return erro(res, v.status, v.erro, v.mensagem, v.campos);
    const cad = lerCadastros(caminhoCadastros);
    cad.sobreposicoes[atual.id] = { ...(cad.sobreposicoes[atual.id] ?? {}), ...campos };
    gravarCadastros(cad, caminhoCadastros);
    res.json(publico(dados().colaboradores.find((c) => c.id === atual.id)));
  });

  // Exclui um colaborador CADASTRADO pelo sistema. Os de dados/ (CSV, somente leitura) nao podem ser excluidos.
  app.delete('/api/colaboradores/:id', (req, res) => {
    const id = req.params.id;
    const cad = lerCadastros(caminhoCadastros);
    const i = cad.colaboradores.findIndex((c) => c.id === id);
    if (i < 0) {
      if (dados().colaboradores.some((c) => c.id === id)) {
        return erro(res, 409, 'colaborador_oficial', 'Colaboradores da base oficial (dados/) não podem ser excluídos. Para encerrar o vínculo, use a data de desligamento.');
      }
      return erro(res, 404, 'nao_encontrado', 'Colaborador não encontrado.');
    }
    cad.colaboradores.splice(i, 1);
    delete cad.sobreposicoes[id];
    cad.ausencias = cad.ausencias.filter((a) => a.colaborador !== id);
    gravarCadastros(cad, caminhoCadastros);
    const e = lerEscalaArquivo(caminhoTrabalho);
    if (e) {
      for (const d of Object.keys(e.trabalham)) e.trabalham[d] = e.trabalham[d].filter((x) => x !== id);
      gravarTrabalho(e); // nunca toca a escala oficial (P3)
    }
    res.status(204).end();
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

  // Garante linhas: quem esta ativo no periodo e nao tem nenhum dia na escala de trabalho recebe uma
  // linha sugerida (demais linhas preservadas). Grava so na escala de trabalho, nunca na oficial.
  const garantirLinhas = () => {
    try {
      const e = escalaAtual();
      if (!e) return;
      const { loja, colaboradores } = dados();
      const dias = intervalo(loja.periodo.inicio, loja.periodo.fim);
      const comLinha = new Set(Object.values(e.trabalham).flat());
      const faltando = colaboradores.filter((c) => !comLinha.has(c.id) && dias.some((d) => disponivel(c, d))).map((c) => c.id);
      if (!faltando.length) return;
      gravarTrabalho(sugerir({ loja, colaboradores, base: e, travas: {}, novos: faltando, preservar: true }).escala);
    } catch (err) {
      console.error('Falha ao garantir as linhas da escala de trabalho:', err);
    }
  };
  garantirLinhas();

  app.get('/api/escala', (req, res) => {
    garantirLinhas();
    const e = escalaAtual();
    if (!e) return erro(res, 404, 'sem_escala', 'Nenhuma escala salva.');
    res.json(e);
  });

  app.put('/api/escala', (req, res) => {
    const msg = validarEscala(req.body);
    if (msg) return erro(res, 422, 'escala_invalida', msg);
    gravarTrabalho(req.body); // nunca grava na escala oficial (P3)
    const { loja, colaboradores } = dados();
    res.json({ salvo: true, pontos: verificar(req.body, loja, colaboradores) });
  });

  // Ausencias
  app.get('/api/ausencias', (req, res) => res.json(lerCadastros(caminhoCadastros).ausencias));

  app.post('/api/ausencias', (req, res) => {
    const { colaborador, inicio, fim, motivo, observacao, escala, travas } = req.body ?? {};
    if (escala != null) { const m = validarEscala(escala); if (m) return erro(res, 422, 'escala_invalida', m); }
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
    const resposta = { ausencia, aviso: fora ? 'fora_do_periodo' : null };
    if (escala != null) {
      // Impacto e sugestao de cobertura ja com a ausencia registrada (compativel: so quando a escala e enviada).
      const d = dados();
      const { impacto, candidatos, sugestao, inviavel, avisos } = cobrir({ loja: d.loja, colaboradores: d.colaboradores, escala, travas: travas ?? {} });
      Object.assign(resposta, { impacto, candidatos, sugestao, inviavel, avisos });
    }
    res.status(201).json(resposta);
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

  app.post('/api/escala/corrigir', (req, res) => {
    const e = lerEscalaCorpo(req, res); if (!e) return;
    const { loja, colaboradores } = dados();
    res.json(corrigir({ loja, colaboradores, escala: e, travas: req.body.travas ?? {} }));
  });

  app.use((req, res) => erro(res, 404, 'nao_encontrado', 'Rota não encontrada.'));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    const status = err.status ?? err.statusCode ?? 500;
    if (status >= 500) console.error(`[erro] ${req.method} ${req.originalUrl}:`, err);
    const codigo = status === 400 ? 'json_invalido' : 'erro_interno';
    res.status(status).json({
      erro: codigo,
      mensagem: status === 400 ? `Corpo da requisição inválido: ${err.message}` : `Erro interno em ${req.method} ${req.originalUrl}: ${err.message}`,
      detalhe: { rota: `${req.method} ${req.originalUrl}`, tipo: err.name, ...(status >= 500 && err.stack ? { pilha: String(err.stack).split('\n').slice(0, 4).map((l) => l.trim()) } : {}) },
    });
  });
  return app;
}
