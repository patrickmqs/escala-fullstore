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
| P1 | O **gerente (Diego) conta** na cobertura mínima. Constante `CONTA_GERENTE = true` | backend |
| P2 | **Meio período conta como 1 pessoa** na cobertura. Constante `PESO_MEIO_PERIODO = 1` | backend |
| P3 | O `saida/escala.json` **oficial** da L004 usa só os colaboradores de `dados/`. O Otávio e outros cadastrados pelo sistema ficam em `backend/data/cadastros.json` e aparecem na tela, mas não entram no arquivo da banca | backend |
| P4 | Antes de 01/03/2027 ninguém tem dias seguidos acumulados (sem histórico) | backend |
| P5 | As anotações do gerente (Bianca no sábado, Tatiane às terças e quintas, Lucas com alguém experiente) são **preferências**, não regras. Viram folgas fixas só se o lojista travar | ambos |

## Decisões em aberto (o humano decide; os agentes seguem a premissa até lá)

- [ ] P1: o gerente conta na cobertura?
- [ ] P2: meio período vale 1 ou 0,5 na cobertura?
- [ ] P3: o Otávio entra no `escala.json` oficial?
- [ ] Quais regimes além de 5x2 e 4x3 o catálogo oferece? (**6x1 é proibido**)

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

- [ ] `verificar.cmd saida\escala.json` imprime `[]` para a escala oficial da L004.
- [ ] `saida/escala.json` no formato do `CONTRATO.md`, gerado pelo sistema.
- [ ] Cadastrar um colaborador com folga fixa na segunda gera sugestão que respeita a folga.
- [ ] Cadastrar o Otávio (4x3, meio período) funciona, e o sistema recusa 6x1.
- [ ] Testes automatizados do motor de regras passando (`npm test` no backend).
- [ ] `README.md` explica como rodar backend e frontend.
- [ ] `DECISOES.md` preenchido pelo humano.
