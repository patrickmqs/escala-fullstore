# Spec 03: Escopo de 30 minutos e Ausências (atestados e imprevistos)

**Este arquivo tem precedência** sobre os tempos e as fases de `docs/README.md`, `backend/tasks.md` e `frontend/tasks.md`. O tempo total caiu de 2 horas para **30 minutos**. Faça só o que está em "Ordem de entrega". O resto dos arquivos vale como detalhe de spec.

## 1. Ordem de entrega (30 min), corte de baixo para cima

| Min | Backend (Agente A) | Frontend (Agente B) |
| --- | --- | --- |
| 0 a 3 | `package.json`, `datas.js`, `csv.js`, `carregarDados.js` | Scaffold Next, `tipos.ts`, `api.ts` com mocks |
| 3 a 12 | Motor de regras (5 regras, regime pelo catálogo) + `verificar.cmd` | Lista de colaboradores + etapa 1 do cadastro |
| 12 a 20 | `sugerir` (folgas fixas, indisponibilidade) + `saida/escala.json` + API | Grade editável + pontos de atenção (API real) |
| 20 a 26 | **Ausências**: `POST /api/ausencias`, `POST /api/escala/cobrir` | Etapa 2 do wizard + **painel de ausências e cobertura** |
| 26 a 30 | `npm test` verde, README (como rodar), commit final | `npm run build`, README do frontend, commit final |

Se faltar tempo, **cortar nesta ordem**: cadeado manual por célula, navegação por teclado, exportar JSON, preferências brandas. **Nunca** cortar: motor de regras, `verificar.cmd`, `saida/escala.json`, ausências.

Testes: só os casos de ouro A1 a A10 e os de ausência (AU1 a AU4 abaixo).

## 2. Ausências (atestados e imprevistos)

### Por quê
O gerente precisa informar um atestado ou imprevisto (ex.: a Sabrina fica fora por 3 dias), ver **quais dias da escala ficaram abaixo da cobertura** e receber uma **sugestão de quem cobre**.

### Conceito
**Ausência** = intervalo de datas em que um colaborador não pode trabalhar, por motivo `atestado` ou `imprevisto` (campo livre `observacao`). Para o motor de regras, é **igual a férias**: o dia fica **indisponível** (regra 5), não conta na cobertura, e a semana afetada não cobra a regra 1 (a pessoa não está disponível todos os dias).

```ts
interface Ausencia {
  id: string;                      // "AU001"
  colaborador: string;             // "C0032"
  inicio: string;                  // AAAA-MM-DD, inclusive
  fim: string;                     // AAAA-MM-DD, inclusive
  motivo: "atestado" | "imprevisto";
  observacao?: string;
}
```

- Persistidas em `backend/data/cadastros.json` (campo `ausencias`). **Nunca** gravar em `dados/`.
- `disponivel(colab, data)` passa a considerar também as ausências do colaborador.
- Datas fora do período da escala são aceitas e guardadas, mas **não afetam** a escala. A API devolve `aviso: "fora_do_periodo"`.
- **Demonstração:** Sabrina (`C0032`) com atestado de **10 a 12/03/2027**. O pedido original falou em "10, 11 e 12 de dezembro", mas o período da escala é março de 2027. **Premissa P6 (decidida em 07/12/2026):** é março (01/03/2027 a 28/03/2027). O sistema aceita qualquer data, mas o front limita os campos de data ao período.
- **Escala oficial:** `saida/escala.json` é gerado **sem** ausências cadastradas e sem colaboradores cadastrados pelos usuários. **Atualização P3 (07/12/2026):** o Otávio (`C9001`) entra na escala oficial por `backend/config/colaboradores-oficiais.json`. A API grava a escala editável em `backend/data/escala-trabalho.json`, nunca em `saida/`. O `verificar.cmd` lê só `dados/` por padrão; com `--completo` inclui `backend/data/cadastros.json` (cadastros, regimes e ausências). A API usa sempre o modo completo.

### Endpoints novos (somam-se a `02-contrato-api.md`)

**`GET /api/ausencias`** devolve `Ausencia[]`.

**`POST /api/ausencias`** corpo `{ colaborador, inicio, fim, motivo, observacao? }`. Valida (`422`): colaborador existe, `inicio <= fim`, motivo válido. Resposta `201`:

```json
{
  "ausencia": { "id": "AU001", "colaborador": "C0032", "inicio": "2027-03-10", "fim": "2027-03-12", "motivo": "atestado" },
  "aviso": null
}
```

**`DELETE /api/ausencias/:id`** remove. Resposta `204`.

**`POST /api/escala/cobrir`** corpo `{ "escala": Escala, "travas": Travas }` (escala atual, com a ausência já registrada). Resposta `200`:

```json
{
  "impacto": [
    { "data": "2027-03-10", "tipo": "cobertura_minima", "faltam": 1, "minimo": 5, "atual": 4 },
    { "data": "2027-03-10", "tipo": "indisponivel", "colaborador": "C0032" }
  ],
  "candidatos": [
    { "data": "2027-03-10", "colaborador": "C0033", "motivo": "estava de folga; não quebra 5 dias seguidos" }
  ],
  "sugestao": { "escala": { }, "pontos": [], "mudancas": [
    { "colaborador": "C0033", "data": "2027-03-10", "de": "folga", "para": "trabalha" },
    { "colaborador": "C0032", "data": "2027-03-10", "de": "trabalha", "para": "ausente" }
  ] },
  "inviavel": false,
  "avisos": []
}
```

- `impacto`: o que está quebrado **por causa da ausência** (inclui a própria pessoa escalada num dia indisponível, que deve ser **removida** na sugestão).
- `candidatos`: por dia abaixo da cobertura, quem pode cobrir, em ordem de preferência: (1) disponível e de **folga** naquele dia; (2) o dia não quebra 5 seguidos nem o domingo do mês; (3) respeita folga fixa e regime (não passa dos `regime.trabalho` dias na semana, **a menos que não haja outra opção**, e então avisa); (4) menos dias trabalhados na semana primeiro.
- `sugestao.mudancas`: lista exata das células alteradas para o frontend mostrar o antes e o depois. **Não grava nada**: aplicar é decisão do gerente (a tela chama `PUT /api/escala`).
- Células em `travas` não mudam. Se nem assim for possível, `inviavel=true` e `avisos` com o motivo (ex.: `ninguem_disponivel`, com `data`).
- Reaproveita `sugerir` no modo "reparo" (preserva todo o resto da escala).

### Frontend (resumo)
> **Atualização (07/12/2026):** o painel de ausências virou o popup **Lançar ausência** (F17 em `docs/frontend/spec.md`). O registro agora **aplica a ausência na grade** (`E.aplicarAusencia`) e os pontos de atenção trazem a solução sugerida (F18). O texto abaixo é o desenho original.

- Em `/escala`, painel **Ausências**: formulário (colaborador, de, até, motivo, observação), lista com botão remover.
- Ao registrar, o front chama `POST /api/escala/cobrir` e mostra **"Dias abaixo da cobertura"** (data, atual/mínimo), destaca as colunas na grade e as células da pessoa ausente (`Atest`/`Impr`).
- Botão **Sugerir cobertura**: abre a lista de `mudancas` (quem muda, em que dia, de quê para quê). **Aplicar** substitui a escala (e pode **Salvar**). **Ignorar** descarta.

### Critérios de aceite das ausências

| # | Dado | Quando | Então |
| --- | --- | --- | --- |
| AU1 | Sabrina com atestado de 10 a 12/03, escalada nesses dias | verificar (modo completo) | `indisponivel` para `C0032` em 10, 11 e 12/03 |
| AU2 | Escala oficial da L004 + atestado da Sabrina | cobrir | `impacto` lista os dias abaixo do mínimo; `sugestao.pontos` é `[]` |
| AU3 | Mesmo cenário | cobrir | `mudancas` não altera folga fixa nem célula travada, e nenhuma pessoa passa de 5 dias seguidos |
| AU4 | Todos os disponíveis já trabalham no dia | cobrir | `inviavel=true`, `avisos` com `ninguem_disponivel` e a `data` |

## 3. O que não fazer (para caber em 30 minutos)

- Sem autenticação, sem banco, sem multi-loja.
- Sem otimização perfeita: uma sugestão que passa nas regras basta.
- Sem teste de componente no front: roteiro manual no `frontend/README.md`.
- Não reescrever a spec. Divergiu? Comente no commit e avise o humano.
