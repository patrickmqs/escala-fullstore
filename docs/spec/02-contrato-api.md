# Spec 02: Contrato da API (compartilhada)

É o **único ponto de acoplamento** entre backend (Node) e frontend (Next). Mudou aqui? Commit separado e aviso ao outro agente.

- **Base:** `http://localhost:3001/api` (backend). O frontend roda em `http://localhost:3000` e usa *rewrite* do Next (`/api/*` para o backend), sem CORS no navegador.
- **Formato:** JSON, UTF-8. Datas sempre `AAAA-MM-DD`. Dias da semana: `seg ter qua qui sex sab dom`.
- **Erros:** `4xx` com `{ "erro": "codigo", "mensagem": "texto em português", "campos": { "nome": "obrigatório" } }` (`campos` só em validação).

## Tipos

```ts
type Dia = "seg" | "ter" | "qua" | "qui" | "sex" | "sab" | "dom";

interface Regime { id: string; rotulo: string; trabalho: number; folga: number }   // ex.: {id:"5x2", rotulo:"5x2", trabalho:5, folga:2}

interface Colaborador {
  id: string;                 // "C0031"
  nome: string;
  cargo: "gerente" | "vendedor";
  admissao: string;           // data
  desligamento: string | null;// último dia de trabalho
  anotacao: string;
  regime: string;             // id do regime, padrão "5x2"
  jornada: "integral" | "meio";
  folgasFixas: Dia[];         // padrão []
  origem: "csv" | "cadastro" | "oficial"; // csv = dados/, cadastro = criado no sistema (volátil), oficial = backend/config/colaboradores-oficiais.json (versionado; ex.: Otávio C9001)
  ferias: { inicio: string; fim: string }[];
}

interface Loja {
  id: string; nome: string; cidade: string; uf: string; gerente: string;
  abreDomingo: boolean;
  periodo: { inicio: string; fim: string };
  coberturaMinima: Record<Dia, number>;
  contaGerente: boolean;      // P1: true. O gerente conta na cobertura
  pesoMeioPeriodo: number;    // P2: 0.5. Peso de jornada "meio" na cobertura (integral = 1)
}

// Mesmo formato do CONTRATO.md
interface Escala {
  loja: string; inicio: string; fim: string;
  trabalham: Record<string, string[]>;   // data -> ids de quem trabalha
}

interface PontoAtencao {
  tipo: "folgas_semana" | "dias_seguidos" | "domingo_no_mes" | "cobertura_minima"
      | "indisponivel" | "folga_fixa" | "regime_proibido";
  data: string | null;
  colaborador: string | null;
  mensagem?: string;
  // só em cobertura_minima; podem ser fracionários (meio período vale 0,5)
  atual?: number; minimo?: number; faltam?: number;
}

// Trava de célula na grade
type Travas = Record<string /*colaboradorId*/, Record<string /*data*/, "folga" | "trabalho">>;
```

## Endpoints

### `GET /api/loja`
Devolve `Loja` (período e cobertura mínima), mais `contaGerente` (`true`) e `pesoMeioPeriodo` (`0.5`), que o front usa só para **exibir** a cobertura ponderada (quem decide é `/verificar`). Período: 01/03/2027 a 28/03/2027 (P6).

### `GET /api/regimes`
Devolve `Regime[]` **sem** o `6x1`: `5x2` (padrão), `4x3`, `3x4`, `2x5` e `1x6`, nessa ordem. O `6x1` nunca aparece.

### `GET /api/colaboradores`
Devolve `Colaborador[]`: os do CSV, já limpos e deduplicados, mais os oficiais de `backend/config/colaboradores-oficiais.json` (Otávio) e os cadastrados no sistema. Cada item inclui também `ausencias` (lista de ausências do colaborador). Ordem: gerente primeiro, depois por nome.

### `POST /api/colaboradores`
Cria colaborador (**etapa 1**). Corpo: `Colaborador` sem `id`, `origem` e `ferias`. Resposta `201` com o `Colaborador` criado (`id` gerado `C9xxx`, `origem:"cadastro"`).
Validações (`422`): nome obrigatório; cargo válido; `admissao` válida; **regime existente e nunca 6x1** (`erro:"regime_proibido"`, `campos.regime`); `folgasFixas.length <= regime.folga`; sem dias repetidos.

### `PUT /api/colaboradores/:id`
Atualiza nome, cargo, admissão, regime, jornada, folgas fixas, anotação e desligamento (ver o adendo "edição completa"). Mesmas validações. Não altera `dados/` (alteração fica em `backend/data/cadastros.json` como `sobreposicoes`).

### `DELETE /api/colaboradores/:id`
Exclui colaborador **cadastrado pelo sistema** (`origem: "cadastro"`). Ver o adendo "exclusão".

### `POST /api/escala/verificar`
Corpo: `{ "escala": Escala }`. Resposta `200`: `PontoAtencao[]` (mesmos itens do `verificar.cmd`). Usado pela grade a cada edição, em tempo real.

### `POST /api/escala/sugerir`
Corpo:

```json
{
  "colaboradorNovo": "C9001",
  "base": { "...Escala atual (opcional)": "..." },
  "travas": { "C0031": { "2027-03-06": "folga" } },
  "reescreverTudo": false
}
```

- `base` ausente: gera a escala inteira do zero.
- `base` presente e `reescreverTudo=false`: **preserva** todas as linhas existentes e só sugere a linha de `colaboradorNovo` (ajustando as demais só se for necessário para a cobertura, e **nunca** mexendo em célula travada).
- `travas` somam-se às `folgasFixas` dos colaboradores (a fixa vira trava de `folga` em todo dia daquele dia da semana).

Resposta `200`:

```json
{
  "escala": { "...Escala": "..." },
  "pontos": [],
  "inviavel": false,
  "avisos": [{ "codigo": "trava_conflita_cobertura", "mensagem": "…", "data": "2027-03-06", "colaborador": null }]
}
```

`inviavel=true` quando é impossível satisfazer tudo com as travas dadas; mesmo assim devolve a **melhor tentativa** em `escala` e os `pontos` que sobraram.

**Orçamento de tempo:** a busca para em **8 s** (`ORCAMENTO_MS = 8000` em `backend/src/core/sugerir.js`) e devolve a melhor tentativa até ali (ver adendo "Desempenho e erros").

### `GET /api/escala`
Devolve a escala **de trabalho** (`backend/data/escala-trabalho.json`) ou, se não existir, a oficial (`saida/escala.json`); `404` se nenhuma for legível. (Ver adendo P3 abaixo.)

### `PUT /api/escala`
Salva a `Escala` enviada na escala **de trabalho** (`backend/data/escala-trabalho.json`); **nunca** grava em `saida/escala.json`. Valida o formato do `CONTRATO.md` (`422` se inválido). Resposta `200` com `{ "salvo": true, "pontos": PontoAtencao[] }`.

## Mocks (para o frontend começar sem backend)

O backend publica, no marco M0, fixtures em `docs/spec/mocks/` (um JSON por endpoint, com o formato acima). Enquanto isso o frontend gera os próprios mocks a partir dos tipos deste arquivo.

## Compatibilidade com o CONTRATO.md

`Escala` e `PontoAtencao` são **idênticos** aos formatos do `CONTRATO.md`, com campos extras permitidos (`mensagem`). O `verificar.cmd` imprime exatamente o mesmo `PontoAtencao[]` que `POST /api/escala/verificar`.

## Adendo: correções sugeridas

### `GET /api/escala` e `PUT /api/escala` (ajuste, premissa P3)
A API passa a usar **dois arquivos**: `saida/escala.json` é a escala **oficial** (só `dados/`, sem cadastrados, a API apenas **lê**) e `backend/data/escala-trabalho.json` é a escala **editável**, que inclui os cadastrados. `GET` devolve a de trabalho e, se não existir, a oficial (`404` se nenhuma for legível; arquivo vazio ou malformado conta como inexistente). `PUT` grava só a de trabalho. `POST /api/colaboradores` já inclui o novo colaborador na escala de trabalho com a linha sugerida (nunca com 0 dias).

### `POST /api/ausencias` (campos opcionais)
Corpo aceita também `escala` (Escala atual) e `travas`. Quando `escala` vem, a resposta `201` soma `impacto`, `candidatos`, `sugestao`, `inviavel` e `avisos` (mesmo formato de `POST /api/escala/cobrir`, já com a ausência gravada). Sem `escala`, a resposta é a de antes. `aviso: "fora_do_periodo"` continua como dado.

### Erros `500`
Passam a devolver `{ erro: "erro_interno", mensagem, detalhe: { rota, tipo, pilha } }`; JSON inválido no corpo devolve `400` com `erro: "json_invalido"`.

### `POST /api/escala/corrigir`
Corpo: `{ "escala": Escala, "travas": Travas }`. Não grava nada. Resposta `200`:

```json
{ "sugestoes": [ {
  "id": "S1",
  "ponto": { "tipo": "cobertura_minima", "data": "2027-03-10", "colaborador": null, "mensagem": "..." },
  "titulo": "Cobrir 10/03 com Fulano",
  "explicacao": "Fulano estava de folga e não passa de 5 dias seguidos.",
  "mudancas": [ { "colaborador": "C0033", "data": "2027-03-10", "de": "folga", "para": "trabalha" } ],
  "inviavel": false,
  "avisos": []
} ] }
```

- Uma sugestão por ponto de atenção de `verificar`, na mesma ordem, cobrindo todos os tipos (`cobertura_minima`, `folgas_semana`, `dias_seguidos`, `domingo_no_mes`, `indisponivel`, `folga_fixa`; `regime_proibido` volta `inviavel` com aviso, pois exige trocar o regime).
- Cada sugestão é calculada **sobre a escala enviada, isoladamente**, e validada com `verificar`: resolve o ponto sem criar pontos novos. Aplicar várias de uma vez exige chamar o endpoint de novo.
- `mudancas[].para`: `trabalha`, `folga` ou `ausente` (dia indisponível). Células em `travas` nunca mudam.
- `inviavel=true` quando não há candidato, o ponto não some por completo ou a correção criaria pontos novos; `avisos[].codigo`: `sem_candidato`, `nao_resolve`, `cria_pontos`, `regime_proibido`. Nesse caso `mudancas` traz a melhor tentativa (pode estar vazia).

### `PUT /api/colaboradores/:id` (edição completa)
Corpo parcial; campos aceitos: `nome`, `cargo`, `admissao`, `regime`, `jornada`, `folgasFixas`, `anotacao`, `desligamento`. Vale para qualquer colaborador (CSV ou cadastrado): as mudanças ficam em `sobreposicoes` de `backend/data/cadastros.json` (o CSV de `dados/` nunca é alterado) e `GET /api/colaboradores` já devolve os valores editados. IDs não mudam. Resposta `200` com o colaborador atualizado (formato do GET); `404` se não existir.

Validação `422` com `campos` por campo (como no cadastro): `nome` obrigatório (aparado), `cargo` (`gerente`/`vendedor`), `admissao` e `desligamento` (AAAA-MM-DD), `jornada`, `regime` (inexistente ou 6x1 volta `erro: "regime_proibido"` ou equivalente) e `folgasFixas` (dias válidos, sem repetição, no máximo `regime.folga`; trocar para um regime com menos folgas sem cortar as fixas dá `422` em `campos.folgasFixas`).

A edição **não regrava a escala**. Para reaplicar, o front chama `POST /api/escala/sugerir` com `colaboradorNovo: <id existente>` e `base`: recalcula a linha dele (novo regime, folgas fixas e travas respeitados) e preserva as demais; só ajusta outras linhas se a cobertura mínima exigir, nunca em células travadas.

## Adendo (07/12/2026): estado atual e entregas adicionais

Este adendo consolida o que o código entrega hoje. Onde houver conflito com texto anterior deste arquivo, **vale o adendo**.

### Loja: `contaGerente` e `pesoMeioPeriodo` (P1 e P2)
`GET /api/loja` devolve os campos de `dados/` mais:

```json
{ "contaGerente": true, "pesoMeioPeriodo": 0.5 }
```

- `contaGerente`: o gerente conta na cobertura (P1).
- `pesoMeioPeriodo`: quem tem `jornada: "meio"` vale 0,5 na cobertura (P2, mudou de 1 para 0,5). Integral vale 1.
- Por isso `atual` e `faltam` dos pontos `cobertura_minima` (e de `impacto` em `/escala/cobrir`) podem ser **fracionários** (ex.: `atual: 4.5`, `faltam: 0.5`). Quem consome deve aceitar número decimal. A mensagem do ponto vem formatada com vírgula (`"Cobertura 4,5/5 em 2027-03-10."`).

### Regimes (catálogo ampliado)
`GET /api/regimes` devolve `5x2`, `4x3`, `3x4`, `2x5` e `1x6`. O `6x1` continua **proibido**: `POST` e `PUT` de colaborador com `regime: "6x1"` voltam `422` com `erro: "regime_proibido"`, `mensagem: "O regime 6x1 é proibido (6 ou mais dias de trabalho por semana)."` e `campos.regime`. Regime desconhecido volta `422` com `erro: "regime_inexistente"`. O limite de folgas fixas é `regime.folga` (3x4 permite 4, 2x5 permite 5, 1x6 permite 6).

### Escala oficial, escala de trabalho e colaboradores oficiais (P3)

| Arquivo | O que é | Quem escreve |
| --- | --- | --- |
| `dados/*.csv` | Base da banca (somente leitura) | ninguém |
| `backend/config/colaboradores-oficiais.json` | Colaboradores oficiais que não estão em `dados/` (Otávio `C9001`, `origem: "oficial"`). **Versionado** | humano (edita o arquivo) |
| `saida/escala.json` | Escala **oficial** (formato do `CONTRATO.md`) | só `npm run gerar`; a API apenas **lê** |
| `backend/data/cadastros.json` | Cadastrados, `sobreposicoes` e `ausencias`. **Estado do sistema, versionado de propósito para o avaliador; a API reescreve ao usar** | a API |
| `backend/data/escala-trabalho.json` | Escala **editável** (inclui cadastrados). Fora do git | `PUT /api/escala` e criação/exclusão de colaborador |

- Modo padrão do `verificar.cmd` e de `npm run gerar`: `dados/` + `colaboradores-oficiais.json`, **sem** cadastrados e sem ausências. Com `--completo`, o `verificar.cmd` soma também `backend/data/cadastros.json`. A API usa sempre o modo completo.
- `GET /api/escala`: devolve a de trabalho; se não existir (ou for vazia/malformada), a oficial; senão `404`.
- `PUT /api/escala`: grava só a de trabalho. Resposta `200` `{ salvo: true, pontos }`.
- **Garantir linhas:** quem está ativo no período e não tem nenhum dia na escala de trabalho (ex.: cadastrado antes de a linha ser gerada, ou o Otávio numa escala antiga) recebe uma linha sugerida ao subir a API e no `GET /api/escala`, em vez de ficar com 0 dias. Só a linha dele é sugerida; as demais ficam idênticas. O resultado vai apenas para `escala-trabalho.json`, nunca para a oficial.

### `PUT /api/colaboradores/:id` (edição completa)
Sem mudança no que está descrito no adendo anterior ("edição completa"): campos aceitos `nome`, `cargo`, `admissao`, `regime`, `jornada`, `folgasFixas`, `anotacao`, `desligamento`; vale para qualquer colaborador; mudanças ficam em `sobreposicoes` de `backend/data/cadastros.json`; `dados/` nunca é tocado; `200` com o colaborador atualizado e `404 nao_encontrado` se o id não existir. A edição **não regrava a escala**.

### `DELETE /api/colaboradores/:id` (exclusão)
| Caso | Resposta |
| --- | --- |
| Colaborador cadastrado pelo sistema (`origem: "cadastro"`) | `204` sem corpo. Remove o colaborador, suas `sobreposicoes`, **suas ausências** e a **linha dele na escala de trabalho** (a oficial nunca é tocada) |
| Colaborador de `dados/` (CSV) ou oficial (`colaboradores-oficiais.json`) | `409` com `erro: "colaborador_oficial"`: *"Colaboradores da base oficial (dados/) não podem ser excluídos. Para encerrar o vínculo, use a data de desligamento."* |
| Id inexistente | `404` com `erro: "nao_encontrado"` |

### `POST /api/escala/sugerir` (comportamentos importantes)
1. **Colaborador novo nunca fica com 0 dias.** Com `colaboradorNovo`, se a busca terminar sem nenhum dia para ele, o sistema escala os primeiros dias livres de cada semana (até `regime.trabalho`), respeitando indisponibilidade e folgas fixas. Cadastrados que ainda não têm nenhum dia na `base` também entram na escala junto com o novo.
2. **Pode ajustar linhas de OUTROS colaboradores** para manter a cobertura mínima (nunca células travadas, nem folgas fixas). Por isso o front **avisa e pede aceite** antes de aplicar (modal "A sugestão altera a escala de outras pessoas": Aceitar alterações, Não aceitar ou Cancelar).
3. **Orçamento de 8 s** (`ORCAMENTO_MS`): a busca local para ao esgotar o tempo e devolve a melhor tentativa; se sobrar ponto, `inviavel: true` com `avisos`.
4. `avisos[].codigo` possíveis: `cobertura_insuficiente`, `ninguem_disponivel`, `trava_conflita_cobertura` e, para os demais pontos, o próprio `tipo` do ponto (`folgas_semana`, `dias_seguidos` etc.).

### Desempenho e erros `500` (causa do bug do 500)
- **Causa:** a sugestão chegava a ~76 s quando havia colaboradores **cadastrados sem linha na escala** (a busca local tentava fechar a cobertura sem trabalhar neles), e o proxy do Next (`rewrites`) cortava a requisição, que aparecia como erro 500 para o usuário.
- **Correção:** (a) orçamento de 8 s na busca; (b) colaboradores sem linha entram na escala junto com o novo e são tratados como "editáveis"; (c) `POST /api/colaboradores` já grava a linha sugerida na escala de trabalho; (d) escala vazia ou malformada em disco conta como inexistente.
- **Formato de erro 500:** `{ "erro": "erro_interno", "mensagem": "Erro interno em POST /api/...: <texto>", "detalhe": { "rota": "POST /api/...", "tipo": "Error", "pilha": ["...", "..."] } }` (até 4 linhas de pilha). JSON inválido no corpo: `400` `erro: "json_invalido"`. Rota inexistente: `404` `erro: "nao_encontrado"`.

### `POST /api/ausencias` com `escala` e `travas`
Corpo: `{ colaborador, inicio, fim, motivo, observacao?, escala?, travas? }`. Sem `escala`, a resposta `201` é `{ ausencia, aviso }`. Com `escala`, soma `impacto`, `candidatos`, `sugestao` (`{ escala, pontos, mudancas }`), `inviavel` e `avisos`, já com a ausência gravada (mesmo formato de `POST /api/escala/cobrir`). `aviso: "fora_do_periodo"` quando o intervalo não toca o período (datas fora são aceitas e guardadas; o front limita os campos ao período, P6). Escala inválida: `422 escala_invalida`. Validação: `422` com `campos` (`colaborador`, `inicio`, `fim`, `motivo`).

### `POST /api/escala/corrigir` (textos das sugestões)
O formato está no adendo "correções sugeridas". Textos gerados (sempre com o **dia da semana**):

| Tipo | `titulo` (exemplos) | `explicacao` (resumo) |
| --- | --- | --- |
| `cobertura_minima` | `Cobrir 10/03 com Fulano` | "Fulano estava de folga em 10/03 (quarta) e pode cobrir sem passar de 5 dias seguidos nem tirar o domingo de folga do mês." |
| `dias_seguidos`, `domingo_no_mes`, `folgas_semana`, `indisponivel`, `folga_fixa` | `Ana passa o dia de segunda 01/03 para terça 02/03`; `Ana folga em sábado 06/03`; `Ana sai da escala em quarta 10/03` | Explica o problema e a mudança; complementa com "o dia de trabalho passa para ..." e "X cobre o dia" quando outras pessoas entram |
| `regime_proibido` | `Sem correção automática para regime proibido` | Aviso `regime_proibido`: trocar o regime no cadastro |

`mudancas[].para`: `trabalha`, `folga` ou `ausente`. Células em `travas` nunca mudam. Cada sugestão é isolada (calculada sobre a escala enviada); aplicar várias exige chamar o endpoint de novo.
