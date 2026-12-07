# Backend (Agente A): Tasks

Uma tarefa = um commit pequeno, em português. Marque `[x]` ao concluir. Tempo é teto, não meta. Se estourar, corte conforme `docs/README.md`.

**Regra de ouro:** teste do caso de ouro (A1 a A14 de `spec/01-dominio.md`) antes do código que o satisfaz.

## Fase 0: Scaffold (0:00 a 0:10) · marco M0

- [ ] **B-01** Criar `backend/package.json` (`type: module`, scripts `start`, `dev`, `test`, `gerar`; dependência `express`). `npm install`.
  *Pronto quando:* `npm test` roda (mesmo vazio).
- [ ] **B-02** `core/datas.js` + `test/datas.test.js`: `parseData` (ISO e `DD/MM/AAAA`), `somarDias`, `diaSemana`, `semanasDoPeriodo`. 01/03/2027 é `seg`; 07, 14, 21 e 28 são `dom`.
  *Pronto quando:* testes verdes.
- [ ] **B-03** `core/csv.js`: parser com aspas e vírgula dentro do campo (a anotação da Bianca tem vírgula).
  *Pronto quando:* a linha da Bianca vira 7 colunas.
- [ ] **B-04** Publicar mocks em `docs/spec/mocks/*.json` (um por endpoint) para o frontend.
  *Pronto quando:* arquivos existem e seguem `02-contrato-api.md`. **Avisar o humano para liberar o Agente B.**

## Fase 1: Dados e disponibilidade (0:10 a 0:30) · marco M1

- [ ] **B-05** `core/carregarDados.js`: lê `lojas.csv`, `colaboradores.csv`, `cobertura_minima.csv` e `ferias.csv`; dedup de `C0033`; datas normalizadas; cargo normalizado; anexa `ferias` a cada colaborador.
  *Pronto quando:* `carregar("L004")` devolve 11 colaboradores, Paula admitida em `2027-03-17`, Renata de férias `2027-03-17` a `2027-03-23`.
- [ ] **B-06** `core/regimes.js`: catálogo `5x2` e `4x3`; `validarRegime(id)` recusa `6x1` e qualquer `trabalho >= 6`.
  *Pronto quando:* teste A11 (unidade).
- [ ] **B-07** `core/disponibilidade.js`: `disponivel(colab, data)`.
  *Pronto quando:* Marcelo indisponível 08 a 14/03; Vanessa disponível em 19/03 e indisponível em 20/03; Paula indisponível em 16/03.
- [ ] **B-08** `store/cadastros.js` + `api/server.js` com `GET /api/loja`, `GET /api/regimes`, `GET /api/colaboradores`.
  *Pronto quando:* `curl localhost:3001/api/colaboradores` devolve 11. **Avisar: frontend pode trocar de mock para API real na lista.**

## Fase 2: Motor de regras e verificar (0:30 a 1:00) · marco M2

- [ ] **B-09** Escrever os testes A1 a A10 em `test/regras.test.js` (falhando).
- [ ] **B-10** `regraIndisponivel` (regra 5) e `regraCoberturaMinima` (regra 4).
  *Pronto quando:* A1, A2, A6, A7 verdes.
- [ ] **B-11** `regraDiasSeguidos` (regra 2) com virada de semana e um item por sequência.
  *Pronto quando:* A3 e A4 verdes.
- [ ] **B-12** `regraFolgasSemana` (regra 1, pelo regime, pulando semana parcial) e `regraDomingoNoMes` (regra 3).
  *Pronto quando:* A5, A8, A9, A10 verdes.
- [ ] **B-13** `regraFolgaFixa` (tipo novo) e `core/verificar.js` agregando tudo.
  *Pronto quando:* `verificar` devolve itens com `tipo`, `data`, `colaborador` e `mensagem`.
- [ ] **B-14** `cli/verificar.js` + `verificar.cmd` na raiz + `test/cli.test.js`.
  *Pronto quando:* `verificar.cmd saida\escala-teste.json` imprime só JSON válido. Rodar em shell limpo, sem `npm install`.
- [ ] **B-15** `POST /api/escala/verificar`, `GET` e `PUT /api/escala`.
  *Pronto quando:* a resposta bate com a do CLI. **Avisar o frontend (M2).**

## Fase 3: Sugestão (1:00 a 1:30) · marco M3

- [ ] **B-16** `sugerir.js`: tabuleiro (indisponível, travas, folgas fixas) e atribuição inicial (passos 1 a 3 do plan).
  *Pronto quando:* gera uma escala completa sem exceção.
- [ ] **B-17** Domingos em rodízio + reparo local (passos 4 e 5).
  *Pronto quando:* **A13**: `verificar(sugerir(L004))` retorna `[]`.
- [ ] **B-18** Folgas fixas e travas por célula.
  *Pronto quando:* **A12** e **A14** (`inviavel=true` com `avisos`).
- [ ] **B-19** Modo "só o novo colaborador" (`base` + `colaboradorNovo`).
  *Pronto quando:* linhas existentes e células travadas permanecem idênticas.
- [ ] **B-20** `POST /api/escala/sugerir`, `POST` e `PUT /api/colaboradores` (com validações 422, incluindo `regime_proibido`).
  *Pronto quando:* cadastrar Otávio (4x3, meio período, folga fixa na segunda) e sugerir devolve `pontos: []`. **Avisar o frontend (M3).**

## Fase 4: Entrega (1:30 a 1:50) · marco M4

- [ ] **B-21** `cli/gerarEscala.js`: gera `saida/escala.json` da L004 **só com os colaboradores de `dados/`** (P3).
  *Pronto quando:* `verificar.cmd saida\escala.json` imprime `[]`.
- [ ] **B-22** Seção "Como rodar o backend" no `README.md` da raiz (comandos exatos, portas). *O README do frontend é do Agente B.*
- [ ] **B-23** Revisão final: `npm test` verde, `git status` limpo, nenhum arquivo de `dados/` alterado.

## Fase 5: Extras se sobrar tempo (nunca antes da Fase 4)

- [ ] **B-24** Preferências brandas na sugestão (sábado da Bianca, terça e quinta da Tatiane, Lucas com alguém experiente) como desempate.
- [ ] **B-25** Exportar CSV da escala.

## Definição de pronto do backend

- [ ] `npm test` verde; A1 a A14 cobertos.
- [ ] `verificar.cmd` roda sem `npm install` e imprime só JSON.
- [ ] `saida/escala.json` da L004 passa em `verificar` com `[]`.
- [ ] A API responde conforme `02-contrato-api.md`.
- [ ] 6x1 recusado em cadastro e ausente de `/api/regimes`.
- [ ] Commits pequenos, em português, sem reescrever histórico.
