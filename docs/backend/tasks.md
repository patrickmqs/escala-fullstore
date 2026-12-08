# Backend (Agente A): Tasks

Uma tarefa = um commit pequeno, em português. Marque `[x]` ao concluir. Tempo é teto, não meta. Se estourar, corte conforme `docs/README.md`.

**Regra de ouro:** teste do caso de ouro (A1 a A14 de `spec/01-dominio.md`) antes do código que o satisfaz.

## Fase 0: Scaffold (0:00 a 0:10) · marco M0

- [x] **B-01** Criar `backend/package.json` (`type: module`, scripts `start`, `dev`, `test`, `gerar`; dependência `express`). `npm install`.
  *Pronto quando:* `npm test` roda (mesmo vazio). *(Dependência `express`; scripts reais: `start`, `test`, `gerar`; não há `dev`.)*
- [x] **B-02** `core/datas.js` + `test/datas.test.js`: `parseData` (ISO e `DD/MM/AAAA`), `somarDias`, `diaSemana`, `semanasDoPeriodo`. 01/03/2027 é `seg`; 07, 14, 21 e 28 são `dom`.
  *Pronto quando:* testes verdes.
- [x] **B-03** `core/csv.js`: parser com aspas e vírgula dentro do campo (a anotação da Bianca tem vírgula).
  *Pronto quando:* a linha da Bianca vira 7 colunas.
- [x] **B-04** Publicar mocks em `docs/spec/mocks/*.json` (um por endpoint) para o frontend.
  *Pronto quando:* arquivos existem e seguem `02-contrato-api.md`. **Avisar o humano para liberar o Agente B.**

## Fase 1: Dados e disponibilidade (0:10 a 0:30) · marco M1

- [x] **B-05** `core/carregarDados.js`: lê `lojas.csv`, `colaboradores.csv`, `cobertura_minima.csv` e `ferias.csv`; dedup de `C0033`; datas normalizadas; cargo normalizado; anexa `ferias` a cada colaborador.
  *Pronto quando:* `carregar("L004")` devolve 11 colaboradores, Paula admitida em `2027-03-17`, Renata de férias `2027-03-17` a `2027-03-23`.
- [x] **B-06** `core/regimes.js`: catálogo `5x2` e `4x3`; `validarRegime(id)` recusa `6x1` e qualquer `trabalho >= 6`.
  *Pronto quando:* teste A11 (unidade).
- [x] **B-07** `core/disponibilidade.js`: `disponivel(colab, data)`.
  *Pronto quando:* Marcelo indisponível 08 a 14/03; Vanessa disponível em 19/03 e indisponível em 20/03; Paula indisponível em 16/03.
- [x] **B-08** `store/cadastros.js` + `api/server.js` com `GET /api/loja`, `GET /api/regimes`, `GET /api/colaboradores`.
  *Pronto quando:* `curl localhost:3001/api/colaboradores` devolve 11. **Avisar: frontend pode trocar de mock para API real na lista.**

## Fase 2: Motor de regras e verificar (0:30 a 1:00) · marco M2

- [x] **B-09** Escrever os testes A1 a A10 em `test/regras.test.js` (falhando).
- [x] **B-10** `regraIndisponivel` (regra 5) e `regraCoberturaMinima` (regra 4).
  *Pronto quando:* A1, A2, A6, A7 verdes.
- [x] **B-11** `regraDiasSeguidos` (regra 2) com virada de semana e um item por sequência.
  *Pronto quando:* A3 e A4 verdes.
- [x] **B-12** `regraFolgasSemana` (regra 1, pelo regime, pulando semana parcial) e `regraDomingoNoMes` (regra 3).
  *Pronto quando:* A5, A8, A9, A10 verdes.
- [x] **B-13** `regraFolgaFixa` (tipo novo) e `core/verificar.js` agregando tudo.
  *Pronto quando:* `verificar` devolve itens com `tipo`, `data`, `colaborador` e `mensagem`.
- [x] **B-14** `cli/verificar.js` + `verificar.cmd` na raiz + `test/cli.test.js`.
  *Pronto quando:* `verificar.cmd saida\escala-teste.json` imprime só JSON válido. Rodar em shell limpo, sem `npm install`.
- [x] **B-15** `POST /api/escala/verificar`, `GET` e `PUT /api/escala`.
  *Pronto quando:* a resposta bate com a do CLI. **Avisar o frontend (M2).**

## Fase 3: Sugestão (1:00 a 1:30) · marco M3

- [x] **B-16** `sugerir.js`: tabuleiro (indisponível, travas, folgas fixas) e atribuição inicial (passos 1 a 3 do plan).
  *Pronto quando:* gera uma escala completa sem exceção.
- [x] **B-17** Domingos em rodízio + reparo local (passos 4 e 5).
  *Pronto quando:* **A13**: `verificar(sugerir(L004))` retorna `[]`.
- [x] **B-18** Folgas fixas e travas por célula.
  *Pronto quando:* **A12** e **A14** (`inviavel=true` com `avisos`).
- [x] **B-19** Modo "só o novo colaborador" (`base` + `colaboradorNovo`).
  *Pronto quando:* linhas existentes e células travadas permanecem idênticas.
- [x] **B-20** `POST /api/escala/sugerir`, `POST` e `PUT /api/colaboradores` (com validações 422, incluindo `regime_proibido`).
  *Pronto quando:* cadastrar Otávio (4x3, meio período, folga fixa na segunda) e sugerir devolve `pontos: []`. **Avisar o frontend (M3).**

## Fase 4: Entrega (1:30 a 1:50) · marco M4

- [x] **B-21** `cli/gerarEscala.js`: gera `saida/escala.json` da L004 com os colaboradores de `dados/` **mais os oficiais** (Otávio, P3 atualizada em 07/12/2026), sem cadastrados nem ausências.
  *Pronto quando:* `verificar.cmd saida\escala.json` imprime `[]`.
- [x] **B-22** Seção "Como rodar o backend" no `README.md` da raiz (comandos exatos, portas). *O README do frontend é do Agente B.*
- [x] **B-23** Revisão final: `npm test` verde, `git status` limpo, nenhum arquivo de `dados/` alterado.

## Fase 5: Extras se sobrar tempo (nunca antes da Fase 4)

*Não implementados: não há preferências brandas no `sugerir.js` (a anotação do gerente só é exibida) nem exportação de CSV.*


- [ ] **B-24** Preferências brandas na sugestão (sábado da Bianca, terça e quinta da Tatiane, Lucas com alguém experiente) como desempate.
- [ ] **B-25** Exportar CSV da escala.

## Definição de pronto do backend

Estado em 07/12/2026. `[x]` = há teste ou código que comprova; `[ ]` = a confirmar pelo humano (rodar e conferir).

- [x] `npm test` verde: 45 testes em 07/12/2026; A1 a A14 cobertos, mais o peso 0,5 (A15) e as correções da sessão.
- [x] `verificar.cmd` roda sem `npm install` e imprime só JSON (`test/cli.test.js`; o CLI só usa módulos nativos).
- [x] `saida/escala.json` da L004 (com o Otávio) passa em `verificar` com `[]` (conferido em 07/12/2026).
- [x] A API responde conforme `02-contrato-api.md` (adendos de 07/12/2026).
- [x] 6x1 recusado em cadastro e ausente de `/api/regimes` (teste A11).
- [ ] Commits pequenos, em português, sem reescrever histórico. **A confirmar pelo humano** (histórico do git).

## Entregas adicionais (sessão de 07/12/2026)

Tarefas concluídas depois do plano original. Cada uma tem teste em `backend/test/` (T1 a T4 em `correcoes.test.js`), salvo onde indicado.

- [x] **B-26** `POST /api/ausencias` aceita `escala` e `travas` e devolve `impacto`, `candidatos`, `sugestao`, `inviavel` e `avisos` (T3).
- [x] **B-27** `GET/PUT /api/escala` usam a escala de trabalho (`backend/data/escala-trabalho.json`); a oficial só é lida (P3).
- [x] **B-28** `PUT /api/colaboradores/:id` com edição completa (nome, cargo, admissão, regime, jornada, folgas fixas, anotação, desligamento) via `sobreposicoes`, com `campos` no 422.
- [x] **B-29** `DELETE /api/colaboradores/:id`: 204, 409 `colaborador_oficial`, 404; remove a linha na escala de trabalho e as ausências.
- [x] **B-30** `POST /api/escala/corrigir` (`core/corrigir.js`), com títulos e explicações com dia da semana (T4).
- [x] **B-31** Erros 500 com `detalhe` (`rota`, `tipo`, `pilha`) e 400 `json_invalido` (T1).
- [x] **B-32** Orçamento de 8 s na sugestão (`ORCAMENTO_MS`) e correção da causa do 500 (cadastrados sem linha) (T1).
- [x] **B-33** Colaborador novo nunca fica com 0 dias (`garantirDias`) e cadastrados sem linha entram junto na sugestão (T2).
- [x] **B-34** Catálogo de regimes ampliado: 5x2, 4x3, 3x4, 2x5, 1x6; 6x1 segue proibido.
- [x] **B-35** P1: `CONTA_GERENTE = true`; `GET /api/loja` com `contaGerente` e `pesoMeioPeriodo`.
- [x] **B-36** P2: `PESO_MEIO_PERIODO = 0.5` em `core/verificar.js` (`pesoCobertura`); mensagens com vírgula (4,5).
- [x] **B-37** P3: `backend/config/colaboradores-oficiais.json` com o Otávio (`C9001`, `origem: "oficial"`), lido por `carregarDados` no modo padrão.
- [x] **B-38** Regenerar `saida/escala.json` com o Otávio (`npm run gerar`) e conferir `verificar.cmd saida\escala.json` = `[]`. Feito em 07/12/2026.
- [x] **B-39** Testes novos para o peso 0,5 (critério A15) e para o Otávio oficial na escala gerada, em `backend/test/peso.test.js`.
- [x] **B-40** "Garantir linhas": ao subir a API e no `GET /api/escala`, quem está ativo no período e não tem nenhum dia na escala de trabalho recebe uma linha sugerida (só a dele; as demais ficam idênticas), gravada apenas em `escala-trabalho.json`.
- [x] **B-41** `cli/gerarMocks.js` regenera `docs/spec/mocks/*.json` a partir da API real (arquivos temporários; não suja o cadastro).
