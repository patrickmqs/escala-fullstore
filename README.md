# Desafio final do Programa de Estágio FullStore: Escala 5x2

Repositório modelo do Bloco 3. Cada participante cria a sua cópia, privada, a partir dele.

**Comece pelo [BRIEFING.md](BRIEFING.md):** o problema, as regras da escala e o que entregar.

## Como começar

Faça isto antes de o tempo começar a contar:

1. Nesta página do GitHub, clique em **Use this template** e depois em **Create a new repository**.
2. Dê um nome ao repositório, marque **Private** e crie.
3. Em **Settings → Collaborators**, convide o usuário `rodrigoimenes`.
4. Clone o repositório, abra o terminal na pasta dele e rode `claude`.
5. Mande um primeiro pedido qualquer e confira se a pasta `prompts/claude-code/` apareceu.

## Regras

- Tudo vai para o repositório: código, o `DECISOES.md` e os prompts.
- Faça commits pequenos, cada um com uma ideia só, inclusive do que deu errado.
- Não apague nem reescreva o histórico: nada de squash, de `--amend` em commit já enviado ou de `push --force`.
- Use só os dados de `dados/`. São fictícios.
- A tecnologia é livre, entre as que estão instaladas neste notebook.
- Para encerrar, digite `/terminar` no Claude Code. Ele faz o commit final, envia tudo para o GitHub e confere se chegou.

## IA e prompts

O Claude Code está liberado e é esperado que você use. Tudo o que você pedir a ele é registrado e será lido pela banca:
queremos ver como você usa a IA, não só o resultado.

A cada mensagem, o prompt vai sozinho para `prompts/claude-code/<data>.md`. Não apague nem edite esses arquivos.

## Pastas

| Pasta ou arquivo | O que vai nela |
| --- | --- |
| `BRIEFING.md` | O problema, as regras e o que entregar |
| `CONTRATO.md` | Os dois formatos que o seu sistema precisa respeitar |
| `DECISOES.md` | As suas decisões, com as suas palavras |
| `dados/` | As lojas, os colaboradores, a cobertura mínima e as férias |
| `saida/` | A escala **oficial** que o sistema gera (`npm run gerar`); a API só a lê |
| `prompts/` | O histórico dos prompts, preenchido sozinho |
| `backend/` | API e motor de regras (Node). `src/core` (regras, sugestão), `src/api`, `src/cli`, `test/` |
| `backend/config/` | `colaboradores-oficiais.json`: colaboradores oficiais que não estão em `dados/` (Otávio, `C9001`). **Versionado** |
| `backend/data/` | **Estado do sistema, versionado de propósito** para o avaliador ver o estado real: `cadastros.json` (cadastrados, edições e ausências) e `escala-trabalho.json` (escala editável). A API reescreve esses arquivos quando o sistema é usado |
| `frontend/` | Telas (Next + TypeScript) |
| `docs/` | Spec, plano e tarefas (método SDD): leia `docs/README.md` primeiro |
| `verificar.cmd` | Comando do `CONTRATO.md`: imprime os pontos de atenção de uma escala |

## O sistema em 4 linhas

Sistema de escala da **Aurora Shopping Centro (L004)**, período de **01/03/2027 a 28/03/2027**.
O gerente cadastra colaboradores (regime, jornada, folgas fixas), vê a escala da loja numa grade e recebe **pontos de atenção** quando uma regra quebra.
O sistema **sugere** a escala e a solução de cada ponto; o gerente aceita, recusa ou edita qualquer célula.
Ausências (atestado, imprevisto) tiram a pessoa da grade e a cobertura mínima é recalculada.

## Como rodar

Requisitos: Node 18 ou superior (testado no Node 26). Rode backend e frontend em dois terminais.

### Backend (porta 3001)

| Para | Comando (a partir da raiz) |
| --- | --- |
| Subir a API | `cd backend`, `npm install`, `npm start` (só a API usa `express`; fica em `http://localhost:3001/api`) |
| Rodar os testes (sem `npm install`) | `cd backend` e `npm test` |
| Regenerar `saida/escala.json` oficial | `cd backend` e `npm run gerar` (usa `dados/` e `backend/config/colaboradores-oficiais.json`, sem cadastrados e sem ausências) |

### Frontend (porta 3000)

```
cd frontend
npm install
npm run dev
```

- Abre em `http://localhost:3000`. O Next reescreve `/api/*` para `http://localhost:3001/api/*` (`frontend/next.config.mjs`), então o backend precisa estar ligado.
- Sem backend: `NEXT_PUBLIC_USE_MOCK=1` (por exemplo em `frontend/.env.local`) usa dados de mentira. Com `0`, usa a API real. Reinicie o `npm run dev` ao trocar.
- **Aviso:** não rode `npm run build` com o `npm run dev` ligado. O build mexe na pasta `.next` e corrompe o servidor de desenvolvimento. Desligue o dev antes; se corromper, apague `frontend/.next` e suba de novo.

## Como conferir

| Para | Comando |
| --- | --- |
| Verificar uma escala (sem `npm install`) | `verificar.cmd saida\escala.json` imprime só o JSON dos pontos de atenção; `[]` significa que nenhuma regra quebra. Erros vão para `stderr` |
| Incluir cadastrados, edições e ausências | `verificar.cmd saida\escala.json --completo` (soma `backend/data/cadastros.json`) |

Observação: com `--completo`, aparecem 4 pontos `folga_fixa` do Kaique. Eles são esperados: vêm de uma folga fixa cadastrada em `backend/data/cadastros.json` que colide com a escala oficial, e não afetam `saida\escala.json`, que retorna `[]`.
| Testes do backend | `cd backend` e `npm test` |

O modo padrão lê `dados/` mais `backend/config/colaboradores-oficiais.json`. O `verificar.cmd` e o núcleo usam só módulos nativos do Node.

## Telas

| Rota | O que tem |
| --- | --- |
| `/` | Início: hero, cobertura mínima por dia e 3 painéis (saúde da escala, dias abaixo da cobertura, ausências do período) |
| `/colaboradores` | Lista com regime, jornada, folgas fixas e status; lápis para **editar** e exclusão (só cadastrados, com confirmação) |
| `/colaboradores/novo` | Cadastro em 2 etapas: dados, depois escala sugerida e editável. Se a sugestão mexer em outras pessoas, pede aceite |
| `/escala` | Grade da loja em **modo leitura**; **Editar escala** pede confirmação. Pontos de atenção com solução sugerida (Aceitar, Recusar, Editar), popup **Lançar ausência**, salvar e exportar |

## Regras

As 5 do briefing (ver `BRIEFING.md`), com a regra 1 generalizada pelo regime:

1. Em cada semana, trabalha o número de dias do regime (5x2 = 5 dias). Não vale na semana em que a pessoa não está disponível todos os dias.
2. No máximo 5 dias seguidos, inclusive na virada de semana.
3. Pelo menos 1 domingo sem trabalhar no mês.
4. Todo dia, a cobertura mínima do dia da semana (seg 5, ter 5, qua 5, qui 6, sex 7, sáb 8, dom 7).
5. Ninguém escalado em férias, antes da admissão ou depois do desligamento.

Extras do sistema:

- **Regimes:** 5x2 (padrão), 4x3, 3x4, 2x5 e 1x6. O **6x1 é proibido**: a API recusa (422 `regime_proibido`) e a tela não o oferece.
- **Folgas fixas:** dia da semana em que a pessoa sempre folga, no máximo as folgas do regime. Escalar nesse dia gera o ponto `folga_fixa`.
- **Travas:** o gerente fixa uma célula (cadeado); a sugestão automática nunca a altera.
- **Ausências:** atestado e imprevisto valem como dia indisponível, como as férias.
- **Meio período** conta 0,5 na cobertura; o gerente conta 1.

## Premissas e decisões

Resumo (detalhes e datas em `docs/README.md`, "Registro de decisões"):

| # | Decisão |
| --- | --- |
| P1 | O gerente (Diego) **conta** na cobertura mínima |
| P2 | Meio período vale **0,5** na cobertura (mudou de 1 em 07/12/2026); `atual` e `faltam` podem ser fracionários (ex.: 4,5) |
| P3 | O **Otávio** (vendedor, meio período, 4x3, admissão 01/03/2027, que é **suposição**) **entra** na `saida/escala.json` oficial, vindo de `backend/config/colaboradores-oficiais.json` (`C9001`) |
| P4 | Antes de 01/03/2027 ninguém tem dias seguidos acumulados |
| P5 | As anotações do gerente são preferências, não regras |
| P6 | O período é 01/03/2027 a 28/03/2027 (março) |

**Risco da P3:** se a conferência da banca ler só `dados/`, o id `C9001` não está em `colaboradores.csv` e pode ser tratado como desconhecido. Para remover o Otávio, esvazie a lista `colaboradores` de `backend/config/colaboradores-oficiais.json` e rode `npm run gerar`.

## Onde ler mais

- `docs/README.md`: fluxo SDD, premissas, registro de decisões e definição de pronto.
- `docs/spec/01-dominio.md` (regras e critérios de aceite), `docs/spec/02-contrato-api.md` (endpoints, com adendos), `docs/spec/03-escopo-30min-e-ausencias.md` (ausências).
- `docs/backend/` e `docs/frontend/`: `spec.md`, `plan.md` e `tasks.md` de cada lado.
- `docs/spec/mocks/`: exemplos de resposta da API.
- `frontend/README.md`: como rodar o front e o roteiro manual de teste.

Endpoints principais: `GET /api/loja`, `/regimes`, `/colaboradores` (e `POST`, `PUT /:id`, `DELETE /:id`), `POST /api/escala/verificar`, `/escala/sugerir`, `/escala/corrigir`, `/escala/cobrir`, `GET` e `PUT /api/escala`, `GET`, `POST` e `DELETE /api/ausencias`.
