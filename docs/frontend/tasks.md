# Frontend (Agente B): Tasks

Uma tarefa = um commit pequeno, em português. Marque `[x]` ao concluir. Tempo é teto, não meta. Se estourar, corte conforme `docs/README.md` (regimes e cadeados cortam antes da grade e do cadastro).

**Regra de ouro:** o front **mostra**; quem decide se há problema é a API (`/verificar`).

## Fase 0: Scaffold e mocks (0:00 a 0:15) · marco M0

- [ ] **F-01** Criar o app Next em `frontend/` (App Router, TypeScript, sem Tailwind se atrasar). `rewrites` para `localhost:3001`. Scripts `dev` e `build`.
  *Pronto quando:* `npm run dev` abre a página inicial na 3000.
- [ ] **F-02** `lib/tipos.ts` (copiado de `spec/02-contrato-api.md`) e `lib/datas.ts` (formatar `DD/MM`, dia da semana, semanas S1 a S4).
  *Pronto quando:* `npm run build` sem erro de tipo.
- [ ] **F-03** `lib/mocks.ts` + `lib/api.ts` com `NEXT_PUBLIC_USE_MOCK`. Mock com os 11 colaboradores da L004, Otávio de exemplo (4x3, meio período), regimes `5x2` e `4x3`, cobertura mínima real.
  *Pronto quando:* todas as funções de `api.ts` respondem em modo mock.
- [ ] **F-04** `layout.tsx` com cabeçalho e navegação (Início, Colaboradores, Escala) e componentes `Estados` (Carregando, Vazio, Erro).
  *Pronto quando:* navegação entre as 3 rotas funciona.

## Fase 1: Lista e etapa 1 (0:15 a 0:40) · marco M1

- [ ] **F-05** `/colaboradores`: tabela (nome, cargo, regime, jornada, folgas fixas, status de férias, admissão ou desligamento) e botão **Novo colaborador**.
  *Pronto quando:* mostra os 11 colaboradores (mock ou API).
- [ ] **F-06** `SeletorRegime` (lista de `GET /api/regimes`) e `ChipsFolgasFixas` (7 chips `seg` a `dom`, máximo = `regime.folga`).
  *Pronto quando:* trocar para 4x3 libera 3 folgas fixas; 5x2 libera 2; 6x1 não existe.
- [ ] **F-07** `FormColaborador` (etapa 1) com validação de cliente e exibição de erros `422` por campo.
  *Pronto quando:* campos obrigatórios bloqueiam o avanço; erro `regime_proibido` aparece legível.
- [ ] **F-08** `Wizard.tsx` com indicador de passos (1 de 2, 2 de 2) e navegação entre eles.
  *Pronto quando:* passo 1 avança para um passo 2 vazio e volta sem perder os dados.

## Fase 2: Grade e pontos de atenção (0:40 a 1:10) · marco M2

- [ ] **F-09** `GradeEscala` somente leitura: cabeçalho por semana e dia, linhas por colaborador, células T e F, indisponível (Fér, Pré, Dsl), coluna de nomes fixa e rolagem horizontal.
  *Pronto quando:* renderiza 11 × 28 com dados do mock.
- [ ] **F-10** `useEscala` (estado) + célula clicável que alterna T e F (e **trava** ao editar). Células indisponíveis bloqueadas.
  *Pronto quando:* clicar alterna; indisponível não responde.
- [ ] **F-11** `usePontos` com debounce e `AbortController` + `LinhaCobertura` + `PainelPontos`.
  *Pronto quando:* editar uma célula atualiza pontos e cobertura em até 1 s.
- [ ] **F-12** Pontos no grid: borda vermelha nas células afetadas; clicar em um ponto no painel rola até a data.
  *Pronto quando:* `cobertura_minima` destaca o dia; `dias_seguidos` destaca a célula do 6º dia.
- [ ] **F-13** **Trocar para a API real** (`NEXT_PUBLIC_USE_MOCK=false`) assim que o backend avisar o M2. Corrigir divergências no contrato.
  *Pronto quando:* `/escala` mostra a escala real e `verificar` real.
- [ ] **F-14** `/escala`: carregar (`GET /api/escala`; 404 vira "gerar sugestão"), botão **Salvar** (`PUT /api/escala`) e **Exportar** (download do JSON).
  *Pronto quando:* arquivo baixado abre no formato do `CONTRATO.md`.

## Fase 3: Sugestão, cadeados e folgas fixas (1:10 a 1:40) · marco M3

- [ ] **F-15** Etapa 2 do wizard: ao avançar, grava o colaborador (`POST`; `PUT` se voltou), chama `sugerir` e exibe a grade com `destaqueId`.
  *Pronto quando:* a linha do novo colaborador vem preenchida; as demais ficam iguais.
- [ ] **F-16** Cadeado por célula (`onTravar`, tecla `L`) e **Sugerir de novo** enviando `travas`. Botão **Destravar tudo** com confirmação.
  *Pronto quando:* célula travada não muda após sugerir de novo.
- [ ] **F-17** Folgas fixas na grade: células `F` + 📌 nos dias da semana de folga fixa, não clicáveis.
  *Pronto quando:* Otávio com folga fixa na segunda tem as 4 segundas travadas.
- [ ] **F-18** Faixa `inviavel` com a lista de `avisos`; manter a escala editável.
  *Pronto quando:* forçar travas impossíveis mostra o aviso e a melhor tentativa.
- [ ] **F-19** **Concluir** do wizard: `PUT /api/escala` e redireciona para `/colaboradores` com mensagem de sucesso.
  *Pronto quando:* o fluxo principal da spec funciona de ponta a ponta com a API real.

## Fase 4: Polimento e entrega (1:40 a 1:55) · marco M4

- [ ] **F-20** Navegação por teclado na grade (setas, Enter, espaço), `aria-label` nas células, legenda das cores e dos ícones.
- [ ] **F-21** Estados de carregando, vazio e erro (backend desligado, "Tentar de novo") em todas as telas.
- [ ] **F-22** `frontend/README.md`: como rodar, variáveis de ambiente, **roteiro manual de teste** (fluxo principal em passos numerados).
- [ ] **F-23** `npm run build` sem erro de tipo; `git status` limpo; nada de `.env.local` no git.

## Definição de pronto do frontend

- [ ] Fluxo principal da `spec.md` funciona de ponta a ponta com a API real.
- [ ] A grade é totalmente editável (menos células indisponíveis) e reage em tempo real.
- [ ] Cadeados e folgas fixas respeitados em "Sugerir de novo".
- [ ] 6x1 nunca aparece nem passa.
- [ ] `npm run build` sem erro; `frontend/README.md` com o roteiro manual.
- [ ] Commits pequenos, em português, sem reescrever histórico.

## Pontos de sincronização com o Agente A

| Quando | O que esperar do backend | O que fazer |
| --- | --- | --- |
| M0 | Mocks em `docs/spec/mocks/` (B-04) | Alinhar `lib/mocks.ts` a eles |
| M1 | `GET /colaboradores`, `/regimes`, `/loja` reais (B-08) | Ligar lista e seletor de regime à API |
| M2 | `/escala/verificar`, `GET` e `PUT /escala` (B-15) | F-13: desligar o mock |
| M3 | `/escala/sugerir`, `POST` e `PUT /colaboradores` (B-20) | F-15 em diante com a API real |

Divergência entre a API e `02-contrato-api.md`? **Não corrija sozinho:** avise o humano, e o contrato é atualizado em commit próprio.
