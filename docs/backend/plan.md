# Backend (Agente A): Plan

Como cumprir `backend/spec.md`. Decisões técnicas fechadas aqui para não gastar tempo discutindo.

## Stack

- Node 18+ (o que estiver instalado), **JavaScript ESM** (`"type": "module"`), sem TypeScript e sem build.
- Núcleo e CLI: **só módulos nativos** (`node:fs`, `node:path`, `node:test`, `node:assert`).
- API: `express` (única dependência obrigatória). `cors` opcional.
- Testes: `node --test` (sem Jest nem Vitest).

## Estrutura de pastas

```text
verificar.cmd                      ← raiz do repositório
backend/
├── package.json                   ← scripts: start, dev, test, gerar
├── data/
│   └── cadastros.json             ← colaboradores e sobreposições criados pelo sistema
├── src/
│   ├── core/                      ← ZERO dependências, funções puras
│   │   ├── datas.js               ← parse DD/MM/AAAA e ISO, somar dias, dia da semana, semanas do período
│   │   ├── csv.js                 ← parser CSV (aspas, vírgulas dentro de campo)
│   │   ├── carregarDados.js       ← lê dados/, limpa, devolve {loja, colaboradores, ferias}
│   │   ├── regimes.js             ← catálogo; validarRegime() recusa 6x1
│   │   ├── disponibilidade.js     ← disponivel(colab, data)
│   │   ├── regras.js              ← uma função por regra, cada uma devolve PontoAtencao[]
│   │   ├── verificar.js           ← orquestra as regras e agrega
│   │   └── sugerir.js             ← geração e reparo da escala
│   ├── cli/
│   │   ├── verificar.js           ← lê o JSON, chama core, imprime SÓ o JSON
│   │   └── gerarEscala.js         ← gera saida/escala.json
│   ├── api/
│   │   ├── server.js              ← express, porta 3001
│   │   └── rotas.js               ← liga as rotas ao core
│   └── store/
│       └── cadastros.js           ← lê e grava data/cadastros.json
└── test/
    ├── datas.test.js
    ├── carregarDados.test.js
    ├── regras.test.js             ← casos A1 a A10
    ├── sugerir.test.js            ← A12 a A14
    ├── cli.test.js                ← roda o .cmd e faz JSON.parse
    └── api.test.js                ← validações do cadastro (A11)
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

Constantes no topo de `regras.js`: `CONTA_GERENTE`, `PESO_MEIO_PERIODO`, `MAX_SEGUIDOS = 5`.

**Ordem do CLI.** `verificar.cmd` chama `node backend\src\cli\verificar.js %*`. O CLI resolve a raiz do repositório a partir de `import.meta.url` (não do cwd), lê o `loja` da escala, carrega `dados/` e `data/cadastros.json`, imprime `JSON.stringify(pontos, null, 2)`. Em erro: mensagem em `stderr` e código de saída 1.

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

**Meio período.** Trabalha os mesmos dias do regime e conta peso 1 (P2). A jornada é só atributo de cadastro nesta versão. A grade do frontend mostra um selo.

## API (`rotas.js`)

Mapeamento 1:1 com `docs/spec/02-contrato-api.md`.

- Validação do cadastro devolve `422` com `{erro, mensagem, campos}`.
- Persistência: `store/cadastros.js` lê e grava `backend/data/cadastros.json` (`{ proximoId, colaboradores: [], sobreposicoes: { C0031: {...} } }`). Gravação síncrona e atômica (escreve em arquivo temporário e renomeia).
- `PUT /api/escala` grava `saida/escala.json` com `JSON.stringify(..., null, 2)` e ordem de datas crescente.
- CORS desnecessário se o frontend usar o rewrite do Next, mas habilitar `cors()` para a porta 3000 não custa.

## Estratégia de testes

Testes primeiro para o núcleo: **escrever o teste do caso de ouro e depois a regra**.

- Helper `fabricarEscala({ "C0031": ["2027-03-01", ...] })` e `fabricarCtx()` com a L004 real.
- Cada caso A1 a A10 vira um `test(...)` com asserção exata em `tipo`, `data` e `colaborador`.
- `cli.test.js`: roda `verificar.cmd` com `child_process.execFileSync` e garante `JSON.parse(stdout)` e `stdout` sem texto extra.
- `sugerir.test.js`: sugestão da L004 completa dá `[]`; com folga fixa na segunda, ninguém fixo escalado nela; com travas impossíveis, `inviavel=true`.
