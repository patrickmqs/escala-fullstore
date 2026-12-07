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
  origem: "csv" | "cadastro"; // csv = dados/, cadastro = criado no sistema
  ferias: { inicio: string; fim: string }[];
}

interface Loja {
  id: string; nome: string; cidade: string; uf: string; gerente: string;
  abreDomingo: boolean;
  periodo: { inicio: string; fim: string };
  coberturaMinima: Record<Dia, number>;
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
}

// Trava de célula na grade
type Travas = Record<string /*colaboradorId*/, Record<string /*data*/, "folga" | "trabalho">>;
```

## Endpoints

### `GET /api/loja`
Devolve `Loja` (período e cobertura mínima).

### `GET /api/regimes`
Devolve `Regime[]` **sem** o `6x1`. Ex.: `[{id:"5x2",...},{id:"4x3",...}]`.

### `GET /api/colaboradores`
Devolve `Colaborador[]`: os do CSV, já limpos e deduplicados, mais os cadastrados no sistema. Ordem: gerente primeiro, depois por nome.

### `POST /api/colaboradores`
Cria colaborador (**etapa 1**). Corpo: `Colaborador` sem `id`, `origem` e `ferias`. Resposta `201` com o `Colaborador` criado (`id` gerado `C9xxx`, `origem:"cadastro"`).
Validações (`422`): nome obrigatório; cargo válido; `admissao` válida; **regime existente e nunca 6x1** (`erro:"regime_proibido"`); `folgasFixas.length <= regime.folga`; sem dias repetidos.

### `PUT /api/colaboradores/:id`
Atualiza regime, jornada, folgas fixas, anotação, desligamento. Mesmas validações. Não altera `origem:"csv"` em disco (alteração fica em `backend/data/cadastros.json` como sobreposição).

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

### `GET /api/escala`
Devolve a escala salva (`saida/escala.json`) ou `404` se não existir.

### `PUT /api/escala`
Salva a `Escala` enviada em `saida/escala.json`. Valida o formato do `CONTRATO.md` (`422` se inválido). Resposta `200` com `{ "salvo": true, "pontos": PontoAtencao[] }`.

## Mocks (para o frontend começar sem backend)

O backend publica, no marco M0, fixtures em `docs/spec/mocks/` (um JSON por endpoint, com o formato acima). Enquanto isso o frontend gera os próprios mocks a partir dos tipos deste arquivo.

## Compatibilidade com o CONTRATO.md

`Escala` e `PontoAtencao` são **idênticos** aos formatos do `CONTRATO.md`, com campos extras permitidos (`mensagem`). O `verificar.cmd` imprime exatamente o mesmo `PontoAtencao[]` que `POST /api/escala/verificar`.
