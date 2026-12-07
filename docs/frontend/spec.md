# Frontend (Agente B): Spec

**Missão:** entregar as telas: lista de colaboradores, **cadastro em 2 etapas** (dados, depois escala sugerida e editável) e a grade da escala com pontos de atenção em tempo real. Tecnologia: **Next** (App Router) com **TypeScript**.

**Leia antes:** `docs/README.md`, `docs/spec/01-dominio.md`, `docs/spec/02-contrato-api.md`.

**Você é dono de:** `frontend/`.
**Não toque:** `backend/`, `verificar.cmd`, `dados/`, `DECISOES.md`, `prompts/`.

## Por quê

O lojista (o gerente) não é técnico. A tela precisa deixar claro **quem trabalha em cada dia**, **onde a escala quebra uma regra** e **o que ele pode mudar**. A sugestão automática só é útil se a pessoa puder discordar de qualquer célula.

## Telas

| Rota | Tela | Conteúdo |
| --- | --- | --- |
| `/` | Início | Resumo da loja (nome, período, cobertura mínima) e atalhos |
| `/colaboradores` | Lista | Tabela com nome, cargo, regime, jornada, folgas fixas, status (férias, admissão, desligamento) e botão **Novo colaborador** |
| `/colaboradores/novo` | **Cadastro em 2 etapas** | Etapa 1: dados. Etapa 2: escala sugerida, editável |
| `/escala` | Escala da loja | Grade completa, painel de pontos de atenção, salvar e exportar |

## Requisitos (do frontend)

| ID | Requisito | Critério de aceite |
| --- | --- | --- |
| F1 | Lista de colaboradores com regime, jornada e folgas fixas | Mostra os 11 da L004; Kaique aparece 1 vez |
| F2 | **Etapa 1 do cadastro**: nome, cargo, data de admissão, **regime**, **jornada (integral ou meio)**, **folgas fixas** (chips `seg` a `dom`), anotação | Campos obrigatórios validados; folgas fixas limitadas a `regime.folga` |
| F3 | O seletor de regime lista só o que `GET /api/regimes` devolve. **6x1 nunca aparece** | Tentativa de forçar 6x1 mostra o erro `422` da API de forma legível |
| F4 | **Etapa 2**: ao avançar, chama `POST /api/escala/sugerir` e mostra a **grade da loja inteira**, com a linha do novo colaborador destacada | A linha nova vem preenchida; as demais linhas ficam iguais |
| F5 | Grade **totalmente editável**: clicar em uma célula alterna trabalha e folga | Qualquer célula (exceto indisponível) pode ser alterada |
| F6 | **Cadeado** por célula: travar uma célula como `folga` ou `trabalho` | Ao clicar em "Sugerir de novo", as células travadas não mudam |
| F7 | **Folgas fixas** aparecem travadas automaticamente na grade, com ícone diferente do cadeado manual | Folga fixa na segunda: toda segunda do colaborador já vem como folga travada |
| F8 | **Pontos de atenção em tempo real**: a cada edição, chama `POST /api/escala/verificar` (debounce de 300 ms) | Remover alguém de um dia lotado faz aparecer `cobertura_minima` em até 1 s |
| F9 | Linha de **cobertura por dia** (atual / mínimo) no topo ou rodapé da grade, em vermelho quando abaixo do mínimo | Dia abaixo do mínimo fica destacado |
| F10 | Células **indisponíveis** (férias, antes da admissão, depois do desligamento) bloqueadas e com legenda | Marcelo em 08 a 14/03 aparece como "férias" e não é clicável |
| F11 | Painel de pontos de atenção agrupado por tipo; clicar em um ponto rola até a célula ou a data | Foco visível na grade |
| F12 | **Salvar escala**: `PUT /api/escala`. **Exportar** `escala.json` (download) | Arquivo baixado no formato do `CONTRATO.md` |
| F13 | Estados de carregando, vazio e erro (API fora do ar) em todas as telas | Backend desligado mostra mensagem e botão "tentar de novo" |
| F14 | Aviso `inviavel` da sugestão em destaque, com a lista de `avisos` | Travas impossíveis explicam o motivo e mantêm a melhor tentativa |

## Fluxo principal (critério de aceite do conjunto)

1. Lojista abre `/colaboradores` e clica em **Novo colaborador**.
2. **Etapa 1:** informa "Otávio", vendedor, admissão, regime **4x3**, jornada **meio período**, folga fixa **seg**. Avança.
3. **Etapa 2:** o sistema mostra a grade da loja com a linha do Otávio sugerida (nunca na segunda). Os pontos de atenção estão vazios.
4. O lojista troca uma célula do Otávio, o painel reage em tempo real. Trava outra célula com o cadeado e clica em **Sugerir de novo**: a célula travada não muda.
5. Clica em **Concluir**: o colaborador é gravado (`POST /api/colaboradores`) e a escala salva (`PUT /api/escala`).

## Acessibilidade e usabilidade (mínimo)

- Todos os campos com `label`; foco visível; navegação por teclado na grade (setas e Enter ou espaço para alternar).
- Cor **nunca é o único sinal**: trabalha, folga, férias e travado têm texto ou ícone além da cor.
- Funciona em tela de notebook (>= 1280 px); a grade rola horizontalmente com a coluna de nomes fixa.
- Textos em português, datas exibidas como `DD/MM`, com o dia da semana.

## Não-requisitos

- Login, múltiplas lojas, impressão, tema escuro, internacionalização.
- Arrastar e soltar (clicar basta).

## Restrições

- Todas as chamadas à API passam por **um único módulo** `src/lib/api.ts`, tipado conforme `02-contrato-api.md`.
- Sem biblioteca de UI pesada. CSS próprio (módulos CSS) ou Tailwind, o que instalar mais rápido. Sem chamada a CDN externa em tempo de execução.
- O front **não replica regras de negócio**: quem diz se há problema é sempre a API (`/verificar`). O front só **mostra**.
- Só dados fictícios; sem segredos.

## Riscos e mitigação

| Risco | Mitigação |
| --- | --- |
| Backend atrasado | Trabalhar contra mocks desde o início (ver plan); a troca é uma variável de ambiente |
| Grade pesada (11 × 28 = 308 células) | Componente de célula memoizado; verificar com debounce |
| Estado confuso entre etapa 1 e 2 | Um único hook `useEscala` guarda `escala`, `travas` e `pontos`; a tela só renderiza |
| Edição manual sobrescrita por "Sugerir de novo" | Confirmar antes; células travadas e editadas manualmente podem ser enviadas como `travas` (editar manualmente já trava, ver plan) |
