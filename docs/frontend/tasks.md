# Frontend (Agente B): Tasks

Uma tarefa = um commit pequeno, em português. (Os IDs de tarefa `F-xx` não são os IDs de requisito `Fxx` de `spec.md`.) Marque `[x]` ao concluir. Tempo é teto, não meta. Se estourar, corte conforme `docs/README.md` (regimes e cadeados cortam antes da grade e do cadastro).

**Regra de ouro:** o front **mostra**; quem decide se há problema é a API (`/verificar`).

## Fase 0: Scaffold e mocks (0:00 a 0:15) · marco M0

- [x] **F-01** Criar o app Next em `frontend/` (App Router, TypeScript, sem Tailwind se atrasar). `rewrites` para `localhost:3001`. Scripts `dev` e `build`.
  *Pronto quando:* `npm run dev` abre a página inicial na 3000.
- [x] **F-02** `lib/tipos.ts` (copiado de `spec/02-contrato-api.md`) e `lib/datas.ts` (formatar `DD/MM`, dia da semana, semanas S1 a S4).
  *Pronto quando:* `npm run build` sem erro de tipo.
- [x] **F-03** `lib/mocks.ts` + `lib/api.ts` com `NEXT_PUBLIC_USE_MOCK`. Mock com os 11 colaboradores da L004, Otávio de exemplo (4x3, meio período), regimes `5x2` e `4x3`, cobertura mínima real.
  *Pronto quando:* todas as funções de `api.ts` respondem em modo mock.
- [x] **F-04** `layout.tsx` com cabeçalho e navegação (Início, Colaboradores, Escala) e componentes `Estados` (Carregando, Vazio, Erro).
  *Pronto quando:* navegação entre as 3 rotas funciona.

## Fase 1: Lista e etapa 1 (0:15 a 0:40) · marco M1

- [x] **F-05** `/colaboradores`: tabela (nome, cargo, regime, jornada, folgas fixas, status de férias, admissão ou desligamento) e botão **Novo colaborador**.
  *Pronto quando:* mostra os 11 colaboradores (mock ou API).
- [x] **F-06** `SeletorRegime` (lista de `GET /api/regimes`) e `ChipsFolgasFixas` (7 chips `seg` a `dom`, máximo = `regime.folga`).
  *Pronto quando:* trocar para 4x3 libera 3 folgas fixas; 5x2 libera 2; 6x1 não existe.
  *Nota:* não há `SeletorRegime.tsx` nem `ChipsFolgasFixas.tsx`; o seletor e os chips estão dentro de `FormColaborador.tsx`.
- [x] **F-07** `FormColaborador` (etapa 1) com validação de cliente e exibição de erros `422` por campo.
  *Pronto quando:* campos obrigatórios bloqueiam o avanço; erro `regime_proibido` aparece legível.
- [x] **F-08** `Wizard.tsx` com indicador de passos (1 de 2, 2 de 2) e navegação entre eles.
  *Pronto quando:* passo 1 avança para um passo 2 vazio e volta sem perder os dados.

## Fase 2: Grade e pontos de atenção (0:40 a 1:10) · marco M2

- [x] **F-09** `GradeEscala` somente leitura: cabeçalho por semana e dia, linhas por colaborador, células T e F, indisponível (Fér, Pré, Dsl), coluna de nomes fixa e rolagem horizontal.
  *Pronto quando:* renderiza 11 × 28 com dados do mock.
- [x] **F-10** `useEscala` (estado) + célula clicável que alterna T e F (e **trava** ao editar). Células indisponíveis bloqueadas.
  *Pronto quando:* clicar alterna; indisponível não responde.
- [x] **F-11** `usePontos` com debounce e `AbortController` + `LinhaCobertura` + `PainelPontos`.
  *Pronto quando:* editar uma célula atualiza pontos e cobertura em até 1 s.
- [x] **F-12** Pontos no grid: borda vermelha nas células afetadas; clicar em um ponto no painel rola até a data.
  *Pronto quando:* `cobertura_minima` destaca o dia; `dias_seguidos` destaca a célula do 6º dia.
- [x] **F-13** **Trocar para a API real** (`NEXT_PUBLIC_USE_MOCK=false`) assim que o backend avisar o M2. Corrigir divergências no contrato.
  *Pronto quando:* `/escala` mostra a escala real e `verificar` real.
- [x] **F-14** `/escala`: carregar (`GET /api/escala`; 404 vira "gerar sugestão"), botão **Salvar** (`PUT /api/escala`) e **Exportar** (download do JSON).
  *Pronto quando:* arquivo baixado abre no formato do `CONTRATO.md`.

## Fase 3: Sugestão, cadeados e folgas fixas (1:10 a 1:40) · marco M3

- [x] **F-15** Etapa 2 do wizard: ao avançar, grava o colaborador (`POST`; `PUT` se voltou), chama `sugerir` e exibe a grade com `destaqueId`.
  *Pronto quando:* a linha do novo colaborador vem preenchida; as demais ficam iguais.
- [x] **F-16** Cadeado por célula (`onTravar`, tecla `L`) e **Sugerir de novo** enviando `travas`. Botão **Destravar tudo** com confirmação.
  *Pronto quando:* célula travada não muda após sugerir de novo.
  *Nota:* a tecla `L` **não existe**; o cadeado usa o modo "trava/destrava" do seletor "Clique na célula".
- [x] **F-17** Folgas fixas na grade: células `F` + 📌 nos dias da semana de folga fixa, não clicáveis.
  *Pronto quando:* Otávio com folga fixa na segunda tem as 4 segundas travadas.
  *Nota:* a célula de folga fixa **não** é bloqueada (a spec original pedia não clicável); escalar nesse dia gera `folga_fixa` na API.
- [x] **F-18** Faixa `inviavel` com a lista de `avisos`; manter a escala editável.
  *Pronto quando:* forçar travas impossíveis mostra o aviso e a melhor tentativa.
- [x] **F-19** **Concluir** do wizard: `PUT /api/escala` e redireciona para `/colaboradores` com mensagem de sucesso.
  *Pronto quando:* o fluxo principal da spec funciona de ponta a ponta com a API real.

## Fase 4: Polimento e entrega (1:40 a 1:55) · marco M4

- [ ] **F-20** Navegação por teclado na grade (setas, Enter, espaço), `aria-label` nas células, legenda das cores e dos ícones.
  *Parcial:* `aria-label` nas células, legenda (3 grupos), Tab e Enter/espaço funcionam. **Faltam as setas** (e o atalho `L`), por isso o item segue aberto.
- [x] **F-21** Estados de carregando, vazio e erro (backend desligado, "Tentar de novo") em todas as telas.
- [x] **F-22** `frontend/README.md`: como rodar, variáveis de ambiente, **roteiro manual de teste** (fluxo principal em passos numerados).
- [ ] **F-23** `npm run build` sem erro de tipo; `git status` limpo; nada de `.env.local` no git.
  *A confirmar pelo humano:* rodar o build **com o `npm run dev` desligado**. O `.gitignore` do `frontend/` cobre o `.env.local`.

## Definição de pronto do frontend

Estado em 07/12/2026. `[x]` = existe no código; `[ ]` = a confirmar pelo humano ou não implementado.

- [x] Fluxo principal da `spec.md` implementado de ponta a ponta com a API real (`NEXT_PUBLIC_USE_MOCK=0`). **A confirmar pelo humano** rodando o roteiro do `frontend/README.md`.
- [x] A grade é totalmente editável (menos células indisponíveis) e reage em tempo real (debounce de 300 ms), depois de **Editar escala** (F16).
- [x] Cadeados e folgas fixas respeitados em "Sugerir de novo".
- [x] 6x1 nunca aparece (o seletor usa `GET /api/regimes`) nem passa (422 da API).
- [ ] `npm run build` sem erro. **A confirmar pelo humano** (com o dev desligado).
- [ ] `frontend/README.md` com o roteiro manual: existe, mas **está desatualizado** (fala do painel "Ausências" fixo, não do popup, nem de F15 a F26). Fora do escopo desta documentação; atualizar no código.
- [ ] Commits pequenos, em português, sem reescrever histórico. **A confirmar pelo humano.**

## Entregas adicionais (sessão de 07/12/2026)

Concluídas depois do plano original (requisitos F15 a F26 em `spec.md`).

- [x] **F-24** Identidade visual FullStore (F15): tokens, Space Grotesk, logo, gradiente, animações CSS, `prefers-reduced-motion`.
- [x] **F-25** `/escala` em modo leitura com confirmação para **Editar escala** (F16), aviso de alterações não salvas.
- [x] **F-26** Popup **Lançar ausência** com datas limitadas ao período (F17); acesso pela home (`/escala?ausencia=1`).
- [x] **F-27** Pontos de atenção com solução sugerida via `POST /api/escala/corrigir`: **Aceitar**, **Recusar**, **Editar** (F18).
- [x] **F-28** Edição de colaborador com lápis, mesmo formulário e **Salvar** (F19), com `PUT /api/colaboradores/:id`.
- [x] **F-29** Exclusão de colaborador cadastrado, com confirmação, e botão explicado para CSV e oficiais (F20).
- [x] **F-30** Modal de aviso quando a sugestão altera a escala de outros: Aceitar alterações, Não aceitar, Cancelar (F21), no wizard e na reaplicação após editar.
- [x] **F-31** Limite de folgas fixas = folgas do regime: chips bloqueados e corte ao trocar de regime (F22).
- [x] **F-32** Home com 3 painéis (saúde da escala, dias abaixo da cobertura, ausências do período) e botões padronizados (F23).
- [x] **F-33** Legenda da grade em 3 grupos (F24).
- [x] **F-34** Linha de cobertura com peso 0,5 do meio período e números com vírgula (F25), lendo `contaGerente` e `pesoMeioPeriodo` de `GET /api/loja`.
- [x] **F-35** Modais em portal no `<body>`, pilha de modais, foco preso e rolagem (F26).
- [x] **F-36** Cadastro resiliente: se a sugestão falhar, o colaborador continua gravado e há "Tentar sugerir de novo" (sem duplicar).
- [x] **F-37** Regimes 3x4, 2x5 e 1x6 no seletor (vêm da API).
- [ ] **F-38** Tela que use `POST /api/escala/cobrir` (impacto de ausências e "Sugerir cobertura"). **Não existe:** `api.cobrir` está em `src/lib/api.ts`, mas nenhuma tela o chama; o popup de ausência só tira a pessoa da grade, e os pontos novos aparecem com a solução sugerida (F18).
- [ ] **F-39** Setas do teclado e atalho `L` na grade (ver F-20).

## Pontos de sincronização com o Agente A

| Quando | O que esperar do backend | O que fazer |
| --- | --- | --- |
| M0 | Mocks em `docs/spec/mocks/` (B-04) | Alinhar `lib/mocks.ts` a eles |
| M1 | `GET /colaboradores`, `/regimes`, `/loja` reais (B-08) | Ligar lista e seletor de regime à API |
| M2 | `/escala/verificar`, `GET` e `PUT /escala` (B-15) | F-13: desligar o mock |
| M3 | `/escala/sugerir`, `POST` e `PUT /colaboradores` (B-20) | F-15 em diante com a API real |
| 07/12/2026 | `/escala/corrigir`, `DELETE /colaboradores/:id`, `GET /loja` com `pesoMeioPeriodo` (B-26 a B-37) | F-24 a F-37 |

Divergência entre a API e `02-contrato-api.md`? **Não corrija sozinho:** avise o humano, e o contrato é atualizado em commit próprio.
