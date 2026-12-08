# Backend (Agente A): Plan

Como cumprir `backend/spec.md`. Decisões técnicas fechadas aqui para não gastar tempo discutindo.

## Stack

- Node 18+ (o que estiver instalado), **JavaScript ESM** (`"type": "module"`), sem TypeScript e sem build.
- Núcleo e CLI: **só módulos nativos** (`node:fs`, `node:path`, `node:test`, `node:assert`).
- API: `express` (única dependência obrigatória). `cors` opcional.
- Testes: `node --test` (sem Jest nem Vitest).

## Estrutura de pastas

Estado real do código em 07/12/2026 (difere do desenho original: as regras e a disponibilidade ficaram dentro de `verificar.js`, e a API inteira está em `app.js`).

```text
verificar.cmd                      ← raiz do repositório
backend/
├── package.json                   ← scripts: start, test, gerar
├── config/
│   └── colaboradores-oficiais.json ← VERSIONADO: Otávio (C9001, origem "oficial"); lido no modo padrão
├── data/                          ← ESTADO do sistema, versionado de propósito (a API reescreve ao usar)
│   ├── cadastros.json             ← cadastrados, sobreposicoes e ausencias criados pelo sistema
│   └── escala-trabalho.json       ← escala EDITÁVEL (a API lê e grava aqui)
├── src/
│   ├── core/                      ← ZERO dependências, funções puras
│   │   ├── datas.js               ← parse DD/MM/AAAA e ISO, somar dias, dia da semana, semanas do período
│   │   ├── csv.js                 ← parser CSV (aspas, vírgulas dentro de campo)
│   │   ├── carregarDados.js       ← lê dados/, limpa; soma oficiais (sempre) e cadastros (modo completo)
│   │   ├── regimes.js             ← catálogo (5x2, 4x3, 3x4, 2x5, 1x6, 6x1 proibido); validarRegime()
│   │   ├── verificar.js           ← motor: as 5 regras + folga_fixa + regime_proibido, disponivel(), pesoCobertura()
│   │   ├── sugerir.js             ← geração e reparo da escala (busca local, ORCAMENTO_MS = 8000)
│   │   ├── cobrir.js              ← impacto de ausências e sugestão de cobertura (modo reparo)
│   │   └── corrigir.js            ← uma sugestão de correção por ponto de atenção
│   ├── cli/
│   │   ├── verificar.js           ← lê o JSON, chama core, imprime SÓ o JSON (--completo soma cadastros)
│   │   ├── gerarEscala.js         ← gera saida/escala.json (dados/ + oficiais, sem cadastros nem ausências)
│   │   └── gerarMocks.js          ← gera docs/spec/mocks/*.json a partir da API real
│   ├── api/
│   │   ├── server.js              ← porta 3001 (PORT)
│   │   └── app.js                 ← express: todas as rotas, validações e tratamento de erro
│   └── store/
│       └── cadastros.js           ← lê e grava data/cadastros.json; proximoId()
└── test/
    ├── carregarDados.test.js      ← datas e limpeza dos CSV
    ├── regras.test.js             ← casos A1 a A10, folga_fixa, regime_proibido, AU1
    ├── sugerir.test.js            ← A12 a A14 e B8
    ├── cli.test.js                ← roda o .cmd e faz JSON.parse
    ├── api.test.js                ← A11, ausências (AU1 a AU4), PUT escala, PUT colaborador, sugerir com id existente
    └── correcoes.test.js          ← T1 a T4: desempenho/500, colaborador novo, ausência com escala, corrigir, DELETE, PUT escala só no trabalho
```

## Decisões de design

**Datas.** Trabalhar com strings `AAAA-MM-DD` e `Date` em UTC (`Date.UTC`) para evitar fuso. Funções: `somarDias`, `diaSemana(data) -> "seg".."dom"`, `semanasDoPeriodo(inicio, fim) -> [{segunda, dias[7]}]`.

**Modelo interno da escala.** Estrutura densa `Map<colabId, Map<data, boolean>>` (trabalha ou não), convertida de e para `trabalham` do contrato. A conversão é a única fronteira com o formato de arquivo.

**Regras como funções puras.** Cada uma tem a assinatura `(ctx) -> PontoAtencao[]`, em que `ctx = { loja, colaboradores, escala, dias, semanas, disponivel }`:

| Função | Regra | Observação |
| --- | --- | --- |
| `regraFolgasSemana` | 1 | Pula a semana se há algum dia indisponível. Meta = `regime.trabalho` |
| `regraDiasSeguidos` | 2 | Percorre os dias do período em sequência (virada de semana incluída); dia indisponível zera a contagem; emite **um** item no 6º dia e só emite de novo após a sequência quebrar |
| `regraDomingoNoMes` | 3 | Se não há domingo do período em que a pessoa não trabalhe (ou esteja indisponível), emite `data:null`. Ignora quem está indisponível o período inteiro |
| `regraCoberturaMinima` | 4 | Conta quem está na escala **e** disponível, com peso por jornada; compara com `loja.coberturaMinima[diaSemana]` |
| `regraIndisponivel` | 5 | Escalado em dia indisponível |
| `regraFolgaFixa` | extra | Escalado em dia da semana de folga fixa |

Constantes: `CONTA_GERENTE = true` e `PESO_MEIO_PERIODO = 0.5` em `core/verificar.js` (com `pesoCobertura(c)`, a única fonte do peso), `MAX_SEGUIDOS = 5` em `core/regimes.js`. A cobertura de um dia é a **soma dos pesos** de quem está na escala e disponível; por isso pode ser fracionária (4,5).

**Ordem do CLI.** `verificar.cmd` chama `node backend\src\cli\verificar.js %*`. O CLI resolve a raiz do repositório a partir de `import.meta.url` (não do cwd), lê o `loja` da escala, carrega `dados/` e `config/colaboradores-oficiais.json` (e `data/cadastros.json` só com `--completo`), imprime `JSON.stringify(pontos, null, 2)`. Em erro: mensagem em `stderr` e código de saída 1.

```bat
@echo off
node "%~dp0backend\src\cli\verificar.js" %*
```

### Algoritmo de sugestão (`sugerir.js`)

Objetivo: escala **válida** primeiro, bonita depois. Busca com reparo, determinística (sem aleatoriedade, para os testes serem estáveis).

1. **Montar o tabuleiro.** Para cada (colaborador, dia): `indisponivel`, `travado-folga`, `travado-trabalho` ou `livre`. Folgas fixas viram `travado-folga`. As travas do lojista também.
2. **Alvo por colaborador e semana.** Se a semana é totalmente disponível: `regime.trabalho` dias. Se é parcial: quantos dias sobrarem sem estourar o limite de 5 seguidos (alvo = disponíveis, limitado por 5 seguidos; preferir deixar folgas).
3. **Atribuição inicial por dia, do mais difícil ao mais fácil.** Ordem dos dias pela folga de capacidade (`disponíveis − mínimo`), do menor para o maior: sáb, dom, sex, depois o resto. Em cada dia, escolher quem trabalha pela **maior necessidade restante** (dias que ainda faltam na semana, descontadas folgas travadas), respeitando seguidos < 5.
4. **Domingos.** Garantir 1 domingo de folga por pessoa distribuindo as folgas de domingo em rodízio (cada domingo tem mínimo 7 de 11; sobra 4 de folga por domingo, que cobre os 11 em 3 domingos, e o 4º é reserva).
5. **Reparo local.** Enquanto houver ponto de atenção (`verificar`): tentar **trocas** de dia de folga dentro da mesma semana (mover folga do dia A para o dia B) e aceitar a troca se a quantidade de pontos diminuir. Limite de iterações (por exemplo 2000). Nunca trocar célula travada.
6. **Preferências brandas (desempate, nunca quebram regra).** Preferir dar folga no sábado a quem tem `anotacao` com "sábado" quando houver folga de sobra, e agrupar folgas contíguas (sáb+dom ou dom+seg) para quem tem regime 5x2.
7. **Resultado.** Rodar `verificar`. Se sobrar ponto: `inviavel=true`, `avisos` explicando (por exemplo `trava_conflita_cobertura` com a data) e a melhor tentativa em `escala`.

**Modo "só o novo colaborador" (B8).** Fixar todas as linhas existentes como `travado-*` implícito, rodar passos 3 a 5 apenas na linha nova; se a cobertura ou outra regra continuar quebrada por causa da entrada dele, **liberar** células não travadas das outras linhas, uma de cada vez, só até corrigir (reparo local).

**Meio período.** Trabalha os mesmos dias do regime e conta **peso 0,5** na cobertura (P2, mudou de 1 em 07/12/2026). Na busca, o limite inferior do custo e o custo de cada dia usam `pesoCobertura`. A grade do frontend mostra um selo.

## API (`rotas.js`)

Mapeamento 1:1 com `docs/spec/02-contrato-api.md`.

- Validação do cadastro devolve `422` com `{erro, mensagem, campos}`.
- Persistência: `store/cadastros.js` lê e grava `backend/data/cadastros.json` (`{ colaboradores: [], sobreposicoes: { C0031: {...} }, ausencias: [] }`). Os ids novos vêm de `proximoId` (`C9xxx` a partir de `C9001`; `AU001` para ausências). Gravação síncrona.
- Escalas: `saida/escala.json` é a **oficial** (a API só lê). `PUT /api/escala` e as mudanças de colaborador gravam em `backend/data/escala-trabalho.json` com `JSON.stringify(..., null, 2)`. `GET /api/escala` devolve a de trabalho e, se não houver, a oficial; arquivo vazio ou malformado conta como inexistente.
- `GET /api/loja` soma `contaGerente` e `pesoMeioPeriodo` à loja lida de `dados/`.
- CORS não é usado: o frontend usa o rewrite do Next (`/api/*` para a 3001).
- Erros: `422` com `{erro, mensagem, campos}`; `404 nao_encontrado`; `409 colaborador_oficial`; `400 json_invalido`; `500 erro_interno` com `detalhe { rota, tipo, pilha }`.

## Estratégia de testes

Testes primeiro para o núcleo: **escrever o teste do caso de ouro e depois a regra**.

- Helper `fabricarEscala({ "C0031": ["2027-03-01", ...] })` e `fabricarCtx()` com a L004 real.
- Cada caso A1 a A10 vira um `test(...)` com asserção exata em `tipo`, `data` e `colaborador`.
- `cli.test.js`: roda `verificar.cmd` com `child_process.execFileSync` e garante `JSON.parse(stdout)` e `stdout` sem texto extra.
- `sugerir.test.js`: sugestão da L004 completa dá `[]`; com folga fixa na segunda, ninguém fixo escalado nela; com travas impossíveis, `inviavel=true`.

## Entregas adicionais (07/12/2026): decisões técnicas

- **Colaboradores oficiais.** `carregarDados` lê `backend/config/colaboradores-oficiais.json` sempre (ignora ids já vistos) e marca `origem: "oficial"`. Cadastros (`backend/data/cadastros.json`) só entram no modo completo (API e `--completo`). `sobreposicoes` valem para todos, inclusive oficiais.
- **Exclusão.** Só `origem: "cadastro"`. Remove também `sobreposicoes`, ausências e a linha na escala de trabalho. CSV e oficiais voltam 409.
- **Edição.** `PUT /api/colaboradores/:id` valida o colaborador **já mesclado** com os campos enviados (`validarColaborador(..., parcial)`); regime proibido volta 422 com `campos.regime`; trocar para regime com menos folgas sem cortar as fixas dá 422 em `campos.folgasFixas`.
- **Sugestão com orçamento.** `montarContexto` fixa `prazo = agora + ORCAMENTO_MS (8 s)`; a busca local e o laço de tentativas (`resolver`) param no prazo e devolvem a melhor tentativa. Causa do 500 original: cadastrados **sem linha** na escala faziam a busca rodar ~76 s e o proxy do Next cortava a requisição.
- **Cadastrados sem linha.** No modo "só o novo", quem é `origem !== "csv"`, está disponível em algum dia e não tem nenhum dia na `base` entra na busca junto com o `colaboradorNovo` (`editavel`). Se ainda assim o novo ficar com 0 dias, `garantirDias` escala os primeiros dias livres de cada semana (até `regime.trabalho`).
- **Ajuste de linhas de outros.** Se a cobertura não fecha só com a linha nova, uma segunda busca libera as demais linhas com penalidade por mudança (`penal: 0.01`), nunca em célula travada ou indisponível. O front mostra o diff e pede aceite.
- **Corrigir.** `core/corrigir.js` gera mudanças candidatas por tipo de ponto (virar célula, trocar o dia na mesma semana, combinar folgas), avalia com `verificar` e fica com a que resolve o ponto sem criar novos. Títulos e explicações citam o dia da semana ("passa o dia de segunda 01/03 para terça 02/03").
- **Cobrir.** `core/cobrir.js` calcula o `impacto` comparando `verificar` com e sem as ausências e usa `reparar` (modo reparo de `sugerir.js`).
- **Peso 0,5.** `pesoCobertura` é usado em `verificar.js` (regra 4) e em `sugerir.js` (limite inferior e custo). Mensagens formatam com `fmtNum` (vírgula).
