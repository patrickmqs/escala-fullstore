# Spec 01: Domínio (compartilhada)

Vale para os dois agentes. Fonte: `BRIEFING.md`, `CONTRATO.md`, `dados/`, e as decisões do participante (regimes e folgas fixas).

## 1. Conceitos

| Termo | Definição |
| --- | --- |
| Loja | `L004`, Aurora Shopping Centro, abre todos os dias, inclusive domingo |
| Período | 01/03/2027 (seg) a 28/03/2027 (dom): 4 semanas, cada uma de segunda a domingo |
| Semanas | S1: 01 a 07 · S2: 08 a 14 · S3: 15 a 21 · S4: 22 a 28. Domingos: 07, 14, 21, 28 |
| Regime | Padrão de trabalho semanal do colaborador: `5x2` (padrão, 5 dias de trabalho e 2 de folga), `4x3`, `3x4`, `2x5` e `1x6` (ver §2) |
| Período de jornada | `integral` ou `meio` (meio período) |
| Folga fixa | Dia da semana (`seg` a `dom`) em que o colaborador **sempre** folga. O sistema nunca escala nesse dia |
| Trava | Célula (colaborador × data) que o lojista fixou como `folga` ou `trabalho`. A sugestão automática **não** a altera |
| Disponível | Admitido, não desligado e fora de férias naquele dia |

## 2. Regimes

| Regime | Dias de trabalho/semana | Dias de folga/semana | Status |
| --- | --- | --- | --- |
| `5x2` | 5 | 2 | **Padrão e principal** |
| `4x3` | 4 | 3 | Permitido (ex.: Otávio, meio período) |
| `3x4` | 3 | 4 | Permitido (**novo, 07/12/2026**; útil para freelancers e temporários) |
| `2x5` | 2 | 5 | Permitido (**novo, 07/12/2026**) |
| `1x6` | 1 | 6 | Permitido (**novo, 07/12/2026**) |
| `6x1` | 6 | 1 | **PROIBIDO.** O cadastro recusa (422 `regime_proibido`), `GET /api/regimes` não o lista e a tela nem oferece |

- Qualquer regime com 6 ou mais dias de trabalho por semana é proibido. Mensagem da API: *"O regime 6x1 é proibido (6 ou mais dias de trabalho por semana)."*
- Atenção: `1x6` (1 dia de trabalho, 6 de folga) **não** é o `6x1`; é permitido.
- O catálogo é uma lista de dados (extensível), não código espalhado: `{ id, trabalho, folga }`.
- **Padrão:** quem não tem regime informado (todos os CSV de `dados/`) é `5x2` e `integral`.
- A regra 1 do briefing é generalizada: *na semana totalmente disponível, a pessoa trabalha exatamente `regime.trabalho` dias*. A regra 2 (máx. 5 dias seguidos) e a regra 3 valem para **todos** os regimes.
- Folgas fixas por colaborador: no máximo `regime.folga` dias da semana fixos.

## 3. Regras de negócio (do briefing, com a generalização acima)

| # | Regra | Tipo do ponto de atenção |
| --- | --- | --- |
| 1 | Em cada semana, trabalha `regime.trabalho` dias. **Não vale** na semana em que há dia indisponível | `folgas_semana` |
| 2 | Ninguém trabalha mais de 5 dias seguidos, inclusive na virada de semana. Dia indisponível conta como sem trabalho | `dias_seguidos` |
| 3 | Pelo menos 1 domingo sem trabalhar no mês. Dia indisponível conta como sem trabalho | `domingo_no_mes` |
| 4 | Todo dia, a loja tem pelo menos a cobertura mínima do dia da semana | `cobertura_minima` |
| 5 | Ninguém escalado em férias, antes da admissão ou depois do desligamento | `indisponivel` |
| X | Folga fixa violada (a pessoa foi escalada num dia de folga fixa dela). **Tipo novo** | `folga_fixa` |
| X | Regime proibido (6x1) escolhido. **Tipo novo** | `regime_proibido` |

Campos dos pontos de atenção (obrigatórios: `tipo`, `data`, `colaborador`) estão em `CONTRATO.md`. Detalhes que o `CONTRATO.md` fixa:

- `folgas_semana`: `data` = segunda-feira da semana com problema; `colaborador` = quem.
- `dias_seguidos`: `data` = o **6º dia** seguido; **um item por sequência**.
- `domingo_no_mes`: `data` = `null`.
- `cobertura_minima`: `colaborador` = `null`.
- `indisponivel`: `data` = o dia em que foi escalado sem poder.
- Cada item pode ter `mensagem` (texto humano em português).

### Contagem da cobertura

- `CONTA_GERENTE = true` (premissa P1). O gerente Diego conta como 1.
- `PESO_MEIO_PERIODO = 0.5` (premissa P2, **mudou em 07/12/2026**; antes valia 1). Quem tem `jornada = "meio"` conta **0,5** na cobertura (metade da carga horária padrão); integral conta 1.
- Consequência: `atual` e `faltam` dos pontos `cobertura_minima` podem ser **fracionários** (ex.: `atual = 4.5`, `faltam = 0.5`). Mensagens e telas formatam com vírgula (4,5).
- Um dia só atende o mínimo quando a **soma dos pesos** de quem está na escala (e disponível) for maior ou igual ao mínimo.
- Só conta quem está **na escala do dia**. Quem aparece escalado mas está indisponível gera `indisponivel` e **não** conta para a cobertura.

## 4. Dados de entrada e limpeza obrigatória

`dados/` é somente leitura. A limpeza acontece na leitura (backend), sem mexer nos arquivos.

| Problema | Onde | Tratamento |
| --- | --- | --- |
| Colaborador duplicado | `C0033` (Kaique) aparece 2 vezes | Deduplicar por `colaborador_id` (mantém o primeiro) |
| Data fora do padrão | `17/03/2027` (`ferias.csv` da Renata e `data_admissao` da Paula) | Converter `DD/MM/AAAA` para `AAAA-MM-DD` |
| Cargo com grafia diferente | `Vendedora` | Normalizar: minúsculas, sem gênero (`vendedora` vira `vendedor`) |
| Desligamento | Vanessa (`C0038`) em 19/03/2027 | `data_desligamento` é o **último dia de trabalho** (inclusive) |
| Férias | `inicio` e `fim` inclusive | Marcelo `C0035`: 08 a 14/03. Renata `C0036`: 17 a 23/03 |
| Admissão no meio do período | Paula `C1203`: 17/03/2027 | Indisponível de 01 a 16/03. Não renumerar o ID |
| Anotações livres | `anotacao_do_gerente` | Só exibir. Nunca interpretar como regra (P5) |

**Disponibilidade** do colaborador `c` no dia `d`: `admissao <= d` **e** (`desligamento` vazio **ou** `d <= desligamento`) **e** `d` fora de toda férias de `c`.

## 5. Cenário real da L004 (para testar)

- 11 pessoas de `dados/` (com o gerente), depois da deduplicação, mais o **Otávio** (`C9001`, 4x3, meio período), que vem de `backend/config/colaboradores-oficiais.json` e entra na escala oficial (P3, 07/12/2026): 12 na escala oficial.
- Cobertura mínima: seg 5, ter 5, qua 5, qui 6, sex 7, sáb 8, dom 7.
- Semanas apertadas: **S3** (Renata de férias do dia 17, Vanessa sai no dia 19, Paula entra no dia 17) e **S4** (Renata volta no dia 24, Vanessa já saiu). Ex.: no sábado 20/03 só 9 pessoas estão disponíveis para cobertura 8.
- A solução oficial tem de passar em `verificar` com `[]`.
- Com o meio período valendo 0,5, o Otávio ajuda menos na cobertura do que ajudaria valendo 1; a sugestão leva isso em conta (os testes A13 e a conferência de `saida/escala.json` cobrem).

## 6. Requisitos funcionais (RF)

| ID | Requisito | Nível do briefing |
| --- | --- | --- |
| RF1 | Listar os colaboradores da loja (CSV limpo, mais cadastrados no sistema) | 1 |
| RF2 | Cadastrar colaborador novo (etapa 1): nome, cargo, admissão, regime, jornada, folgas fixas, anotação | 1 |
| RF3 | Montar e editar a escala célula a célula, a qualquer momento | 1 |
| RF4 | Mostrar os pontos de atenção da escala, atualizados a cada edição | 2 |
| RF5 | `verificar.cmd <escala.json>` imprime os pontos de atenção em JSON | 2 |
| RF6 | Sugerir a escala (etapa 2 do cadastro) respeitando regras, férias, regimes e folgas fixas | 3 |
| RF7 | Travar e fixar folgas (por dia da semana, no colaborador, ou por célula, na grade) | extensão |
| RF8 | Regimes diferentes de 5x2 (4x3, 3x4, 2x5, 1x6) e meio período (peso 0,5 na cobertura), com 6x1 recusado | extensão |
| RF9 | Salvar e exportar a escala no formato do `CONTRATO.md` em `saida/escala.json` | entrega |

## 7. Critérios de aceite do núcleo (casos de ouro; viram testes)

Todos usam a loja L004 e o período completo, salvo indicação.

| # | Dado | Quando | Então |
| --- | --- | --- | --- |
| A1 | Escala vazia | verificar | `cobertura_minima` nos 28 dias; nenhum `folgas_semana` para quem está indisponível a semana toda |
| A2 | Marcelo (`C0035`) escalado em 09/03 | verificar | `indisponivel`, `data=2027-03-09`, `colaborador=C0035` |
| A3 | Alguém trabalha 01 a 06/03 | verificar | `dias_seguidos`, `data=2027-03-06` (1 item só, mesmo que a sequência continue) |
| A4 | Alguém trabalha de qui 04 a dom 07 e seg 08 e ter 09 | verificar | `dias_seguidos` com `data=2027-03-09` (virada de semana) |
| A5 | Alguém trabalha todos os 4 domingos | verificar | `domingo_no_mes`, `data=null` |
| A6 | Vanessa escalada em 20/03 | verificar | `indisponivel` (desligada em 19/03) |
| A7 | Paula escalada em 16/03 | verificar | `indisponivel` (admitida em 17/03) |
| A8 | Semana S2 de Marcelo com 0 dias de trabalho | verificar | **não** gera `folgas_semana` (semana indisponível) |
| A9 | Semana S1 com 6 dias de trabalho para alguém 5x2 | verificar | `folgas_semana`, `data=2027-03-01` |
| A10 | Colaborador 4x3 com 4 dias numa semana disponível | verificar | **sem** `folgas_semana` |
| A11 | Pedido de regime `6x1` | cadastrar | recusado (422 `regime_proibido`), sem gravar; `GET /api/regimes` devolve exatamente `5x2`, `4x3`, `3x4`, `2x5`, `1x6` (sem `6x1`) |
| A12 | Folga fixa na segunda | sugerir | ninguém com folga fixa na segunda aparece na segunda; `verificar` não gera `folga_fixa` |
| A13 | Sugestão para L004 (sem travas) | verificar | `[]` |
| A14 | Travas que impossibilitam a cobertura | sugerir | resposta `inviavel=true` com `avisos` explicando; **nunca** quebra calado |
| A15 | Colaborador de meio período escalado no dia | verificar | conta 0,5 na cobertura: dia com mínimo 5 e 4 integrais + 1 meio período tem `atual = 4.5` e `faltam = 0.5` |
| A16 | Colaborador cadastrado sem nenhum dia na escala de trabalho | sugerir com `colaboradorNovo` ou `GET /api/escala` | nunca fica com 0 dias (regra "colaborador novo nunca fica com 0 dias") |

## 8. Registro de mudanças desta spec

| Data | Mudança |
| --- | --- |
| 07/12/2026 | P2: meio período passa de 1 para **0,5** na cobertura (`PESO_MEIO_PERIODO = 0.5`). `atual` e `faltam` podem ser fracionários |
| 07/12/2026 | P3: Otávio (`C9001`, `origem: "oficial"`) entra na escala oficial via `backend/config/colaboradores-oficiais.json` |
| 07/12/2026 | Catálogo de regimes ampliado: 5x2, 4x3, 3x4, 2x5, 1x6. 6x1 segue proibido |
| 07/12/2026 | `Colaborador.origem` ganha o valor `oficial` |
