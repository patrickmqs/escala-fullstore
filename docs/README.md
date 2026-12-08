# Docs: roadmap do projeto (Spec-Driven Development)

Sistema de escala da **Aurora Shopping Centro (L004)**. Este diretório é a fonte da verdade: **primeiro a spec, depois o plano, depois o código**. Se o código e a spec divergirem, atualize a spec primeiro, em commit próprio.

## Fluxo SDD usado aqui

| Fase | Pergunta | Arquivo |
| --- | --- | --- |
| 1. Spec | **O que** e **por que**, com critérios de aceite verificáveis | `spec/` e `<agente>/spec.md` |
| 2. Plan | **Como**: tecnologia, estrutura de pastas, decisões técnicas | `<agente>/plan.md` |
| 3. Tasks | **Em que ordem**, com tempo e "pronto quando..." | `<agente>/tasks.md` |
| 4. Implementar | Uma tarefa = um commit pequeno | código |

## Mapa dos arquivos

```text
docs/
├── README.md                 ← este arquivo: premissas, decisões em aberto, regras de convivência
├── spec/
│   ├── 01-dominio.md         ← COMPARTILHADA: regras, regimes, dados, tipos de ponto de atenção
│   └── 02-contrato-api.md    ← COMPARTILHADA: o contrato entre backend e frontend
├── backend/                  ← Agente A (Node)
│   ├── spec.md
│   ├── plan.md
│   └── tasks.md
└── frontend/                 ← Agente B (Next)
    ├── spec.md
    ├── plan.md
    └── tasks.md
```

**Leitura obrigatória antes de qualquer código:** `spec/01-dominio.md`, `spec/02-contrato-api.md`, depois a pasta do seu agente. Material de origem: `BRIEFING.md`, `CONTRATO.md`, `dados/LEIAME.md`.

> **ATUALIZAÇÃO (07/12/2026):** o projeto ganhou entregas depois da spec original (edição e exclusão de colaborador, `/escala/corrigir`, popup de ausência, identidade visual FullStore, home com 3 painéis etc.). Estão documentadas em `spec/02-contrato-api.md` (adendos), `backend/*` e `frontend/*` (seções "Entregas adicionais").
>
> **ATUALIZAÇÃO: o tempo agora é de 30 minutos e entrou "Ausências" (atestados e imprevistos).** Leia `spec/03-escopo-30min-e-ausencias.md`: **ele tem precedência** sobre os tempos e as fases deste arquivo e dos `tasks.md`.

## O produto em uma frase

Cadastro de colaborador em **2 etapas**: (1) dados, regime e folgas fixas; (2) escala da loja **sugerida pelo sistema** e **totalmente editável** pelo lojista, com pontos de atenção em tempo real.

## Meta de entrega: nível 3 (briefing)

Níveis 1, 2 e 3 do briefing, mais as extensões abaixo. Ordem de corte, se o tempo apertar (corte de baixo para cima):

1. Motor de regras e `verificar.cmd` (nível 2). **Não negociável.**
2. Sugestão automática (nível 3).
3. Telas de cadastro e escala.
4. Folgas fixas travadas.
5. Regimes diferentes de 5x2 (4x3) e meio período.

## Premissas adotadas (sem resposta explícita; mude aqui se discordar)

| # | Premissa | Onde pesa |
| --- | --- | --- |
| P1 | O **gerente (Diego) conta** na cobertura mínima. Constante `CONTA_GERENTE = true`. **Decidido pelo humano** (07/12/2026) | backend |
| P2 | **Meio período vale 0,5** na cobertura (metade da carga horária padrão). Constante `PESO_MEIO_PERIODO = 0.5`. **MUDOU** (antes valia 1) em 07/12/2026. `atual` e `faltam` de `cobertura_minima` podem ser fracionários (ex.: 4,5) | backend e frontend |
| P3 | **MUDOU (07/12/2026):** o **Otávio** (vendedor, meio período, 4x3, sem folga fixa, admissão 2027-03-01, que é **suposição**) **entra** no `saida/escala.json` oficial. Como `dados/` é somente leitura, ele mora em `backend/config/colaboradores-oficiais.json` (id `C9001`, `origem: "oficial"`), versionado no git. Cadastros dos usuários ficam em `backend/data/cadastros.json` (estado do sistema, versionado de propósito para o avaliador; a API reescreve ao usar) e a escala editável em `backend/data/escala-trabalho.json`. Ver o risco em "Registro de decisões" | backend |
| P4 | Antes de 01/03/2027 ninguém tem dias seguidos acumulados (sem histórico) | backend |
| P5 | As anotações do gerente (Bianca no sábado, Tatiane às terças e quintas, Lucas com alguém experiente) são **preferências**, não regras. Viram folgas fixas só se o lojista travar | ambos |
| P6 | O período da escala é o do briefing e dos dados: **01/03/2027 a 28/03/2027** (março). O pedido original falava em "10, 11 e 12 de dezembro"; vale março. Ausências com datas fora do período são aceitas e guardadas (`aviso: "fora_do_periodo"`), mas o front limita os campos de data ao período | ambos |

## Decisões em aberto (o humano decide; os agentes seguem a premissa até lá)

Todas decididas em 07/12/2026 (detalhes em "Registro de decisões" abaixo).

- [x] P1: o gerente conta na cobertura? **Sim** (`CONTA_GERENTE = true`).
- [x] P2: meio período vale 1 ou 0,5 na cobertura? **0,5** (`PESO_MEIO_PERIODO = 0.5`).
- [x] P3: o Otávio entra no `escala.json` oficial? **Sim**, via `backend/config/colaboradores-oficiais.json`.
- [x] Quais regimes além de 5x2 e 4x3 o catálogo oferece? **3x4, 2x5 e 1x6** (úteis para freelancers e temporários). **6x1 continua proibido.**
- [x] P6: qual o período da escala? **01/03/2027 a 28/03/2027.**

## Registro de decisões

Decisões do humano, em ordem. Quando uma decisão muda uma premissa anterior, a spec, o plano e os testes foram atualizados no mesmo dia.

| Data | Decisão | Efeito |
| --- | --- | --- |
| 07/12/2026 | **P1:** o gerente (Diego) conta na cobertura | `CONTA_GERENTE = true`; `GET /api/loja` expõe `contaGerente` |
| 07/12/2026 | **P2 (mudou):** meio período vale **0,5** na cobertura (antes 1) | `PESO_MEIO_PERIODO = 0.5` em `backend/src/core/verificar.js`. `atual` e `faltam` de `cobertura_minima` podem ser fracionários (ex.: 4,5). `GET /api/loja` expõe `pesoMeioPeriodo`. O front mostra 4,5 (vírgula) na linha de cobertura |
| 07/12/2026 | **P3 (mudou):** o Otávio entra na `saida/escala.json` oficial | Arquivo versionado `backend/config/colaboradores-oficiais.json` (`C9001`, `origem: "oficial"`), carregado no modo padrão do `verificar.cmd` e de `npm run gerar`. Cadastros dos usuários: `backend/data/cadastros.json` (estado do sistema, versionado de propósito para o avaliador; a API reescreve ao usar). Escala editável: `backend/data/escala-trabalho.json`. A oficial só é lida pela API e regenerada por `npm run gerar`; `PUT /api/escala` grava só na de trabalho |
| 07/12/2026 | **P6:** período = 01/03/2027 a 28/03/2027 | Datas de ausência fora do período são aceitas e guardadas; o front limita os campos de data ao período |
| 07/12/2026 | **Regimes:** catálogo com **5x2 (padrão), 4x3, 3x4, 2x5 e 1x6**; **6x1 proibido** | `GET /api/regimes` lista os cinco, sem o 6x1; pedir 6x1 volta `422 regime_proibido` |

### Risco da P3 e mitigação

- **Risco:** se a conferência da banca ler **só** `dados/`, o id `C9001` não está em `colaboradores.csv` e pode ser tratado como colaborador desconhecido na `saida/escala.json`.
- **Mitigação:** o Otávio é facilmente removível. Basta esvaziar a lista `colaboradores` de `backend/config/colaboradores-oficiais.json` e rodar `npm run gerar` (no `backend/`). O `verificar.cmd saida\escala.json` continua imprimindo `[]`.
- **Registro:** a admissão do Otávio em 01/03/2027 é suposição (o enunciado não informa a data).

## Regras de convivência (2 agentes em paralelo)

1. **Cada agente só escreve na própria pasta:** Agente A em `backend/` e em `verificar.cmd`; Agente B em `frontend/`. Docs compartilhadas (`docs/spec/`) só mudam com aviso ao humano.
2. **O contrato manda.** Mudou `02-contrato-api.md`? Commit separado, e o outro agente é avisado.
3. **Commits pequenos, em português, uma ideia só** (regra do repositório). Nada de `--amend` em commit enviado, `rebase`, squash ou `push --force`. Erro também fica no histórico: corrija com um commit novo.
4. **Não editar:** `DECISOES.md` (é do participante), `prompts/` (registro automático), `dados/` (somente leitura).
5. **Só dados fictícios.** Nenhum segredo no git.
6. **O backend tem de funcionar sem `npm install`** no núcleo e no `verificar.cmd` (só módulos nativos do Node). A banca pode rodar o comando em máquina limpa.
7. O frontend **não espera o backend**: desenvolve contra mocks (ver `frontend/plan.md`) e troca para a API real no marco M2.

## Linha do tempo (2 horas)

| Marco | Tempo | Backend entrega | Frontend entrega |
| --- | --- | --- | --- |
| M0 | 0:00 a 0:10 | Scaffold e leitura dos CSV | Scaffold Next e mocks |
| M1 | 0:30 | API com dados reais (listar colaboradores e loja) | Lista e wizard etapa 1 em mocks |
| M2 | 1:00 | `verificar` real e API `/escala/verificar` | Grade de escala ligada à API real |
| M3 | 1:30 | `sugerir` com travas e regimes | Wizard etapa 2 completo, cadeados |
| M4 | 1:50 | `saida/escala.json` final e README | Polimento e README do frontend |
| Fim | 2:00 | `/terminar` (feito pelo humano) | |

## Definição de pronto (global)

Estado em 07/12/2026. `[x]` = verificado no código ou em teste; `[ ]` = a confirmar pelo humano (rodar e conferir).

- [x] `verificar.cmd saida\escala.json` imprime `[]` para a escala oficial da L004 (inclui o Otávio). Conferido em 07/12/2026 depois de `npm run gerar`; também imprime `[]` com `--completo` em estado limpo de cadastros.
- [x] `saida/escala.json` no formato do `CONTRATO.md`, gerado pelo sistema (`npm run gerar`). Regenerada em 07/12/2026 com o Otávio (4 dias por semana, 16 no mês).
- [x] Cadastrar um colaborador com folga fixa na segunda gera sugestão que respeita a folga (teste A12).
- [x] O Otávio (4x3, meio período) existe como colaborador oficial (`C9001`) e o sistema recusa 6x1 (teste A11).
- [ ] Testes automatizados passando (`npm test` no backend). **A confirmar pelo humano** (rodar após a mudança do peso 0,5).
- [ ] `npm run build` do frontend sem erro. **A confirmar pelo humano** (não rodar com o `npm run dev` ligado).
- [x] `README.md` explica como rodar backend e frontend.
- [ ] `DECISOES.md` preenchido pelo humano. **A confirmar pelo humano.**
