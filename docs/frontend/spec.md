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
| `/` | Início | Hero com atalhos, cobertura mínima por dia e **3 painéis** (saúde da escala, dias abaixo da cobertura, ausências do período) (F23) |
| `/colaboradores` | Lista | Tabela com nome, cargo, regime, jornada, folgas fixas, status (férias, admissão, desligamento), botão **Novo colaborador** e **lápis** de edição por linha (F19, F20) |
| `/colaboradores/novo` | **Cadastro em 2 etapas** | Etapa 1: dados. Etapa 2: escala sugerida, editável |
| `/escala` | Escala da loja | Abre em **modo leitura** (F16). Grade completa, pontos de atenção com solução sugerida (F18), popup **Lançar ausência** (F17), salvar e exportar |

## Requisitos (do frontend)

| ID | Requisito | Critério de aceite |
| --- | --- | --- |
| F1 | Lista de colaboradores com regime, jornada e folgas fixas | Mostra os 11 da L004; Kaique aparece 1 vez |
| F2 | **Etapa 1 do cadastro**: nome, cargo, data de admissão, **regime**, **jornada (integral ou meio)**, **folgas fixas** (chips `seg` a `dom`), anotação | Campos obrigatórios validados; folgas fixas limitadas a `regime.folga` (**reforçado por F22**). O formulário é o componente `FormColaborador`, compartilhado com a edição (F19) |
| F3 | O seletor de regime lista só o que `GET /api/regimes` devolve (**mudou:** 5x2, 4x3, 3x4, 2x5 e 1x6). **6x1 nunca aparece** | Tentativa de forçar 6x1 mostra o erro `422` da API de forma legível |
| F4 | **Etapa 2**: ao avançar, chama `POST /api/escala/sugerir` e mostra a **grade da loja inteira**, com a linha do novo colaborador destacada | A linha nova vem preenchida; as demais linhas ficam iguais |
| F5 | Grade **totalmente editável**: clicar em uma célula alterna trabalha e folga | Qualquer célula (exceto indisponível) pode ser alterada |
| F6 | **Cadeado** por célula: travar uma célula como `folga` ou `trabalho` | Ao clicar em "Sugerir de novo", as células travadas não mudam |
| F7 | **Folgas fixas** aparecem travadas automaticamente na grade, com ícone diferente do cadeado manual | Folga fixa na segunda: toda segunda do colaborador já vem como folga travada **Divergência:** a célula de folga fixa não é bloqueada; se a pessoa for escalada nesse dia, a API devolve `folga_fixa` e a sugestão de correção a remove |
| F8 | **Pontos de atenção em tempo real**: a cada edição, chama `POST /api/escala/verificar` (debounce de 300 ms) | Remover alguém de um dia lotado faz aparecer `cobertura_minima` em até 1 s |
| F9 | Linha de **cobertura por dia** (atual / mínimo) no rodapé da grade, em vermelho quando abaixo do mínimo (**mudou:** peso 0,5 do meio período, ver F25) | Dia abaixo do mínimo fica destacado |
| F10 | Células **indisponíveis** (férias, antes da admissão, depois do desligamento) bloqueadas e com legenda | Marcelo em 08 a 14/03 aparece como "férias" e não é clicável |
| F11 | Painel de pontos de atenção agrupado por tipo; clicar em um ponto rola até a célula ou a data (**ampliado por F18:** solução sugerida por ponto) | Foco visível na grade |
| F12 | **Salvar escala**: `PUT /api/escala` (grava na escala de trabalho). **Exportar** `escala.json` (download) | Arquivo baixado no formato do `CONTRATO.md` |
| F13 | Estados de carregando, vazio e erro (API fora do ar) em todas as telas | Backend desligado mostra mensagem e botão "tentar de novo" |
| F14 | Aviso `inviavel` da sugestão em destaque, com a lista de `avisos` | Travas impossíveis explicam o motivo e mantêm a melhor tentativa |

### Requisitos adicionais (sessão de 07/12/2026)

| ID | Requisito | Critério de aceite |
| --- | --- | --- |
| F15 | **Identidade visual FullStore**: tokens do site da empresa (roxo `#6402b1`, verde `#48edba`, texto `#3c3742`), fonte Space Grotesk, raio 0,75rem, gradiente roxo, logo no cabeçalho, animações CSS puras com `prefers-reduced-motion` | Cabeçalho com logo e navegação; botões, cards e hero seguem os tokens. Detalhes em `plan.md` |
| F16 | `/escala` **abre em modo leitura** (selo "Somente leitura"); **Editar escala** pede confirmação (modal com caixa "Entendi" e botão **Liberar edição**). Em edição: selo "Modo edição ativo", **Concluir edição** (salva), **Descartar alterações**, **Destravar tudo** e seletor do clique da célula | Em leitura, a grade não responde a clique. Aviso ao sair com alterações não salvas |
| F17 | **Popup "Lançar ausência"** (colaborador, de, até, motivo, observação) com os campos de data **limitados ao período** da loja (P6), lista de ausências com **Remover**. Ao registrar, a pessoa sai da grade nesses dias (em memória) e aparece `Atest` ou `Impr` | `input type=date` com `min`/`max` do período; data fora do período é recusada no cliente. A escala fica "não salva" até salvar |
| F18 | **Pontos de atenção com solução sugerida** (`POST /api/escala/corrigir`): cada ponto mostra título, explicação, as mudanças (antes e depois) e três ações: **Aceitar**, **Recusar**, **Editar** | Aceitar aplica as mudanças na grade (pede liberar a edição se estiver em leitura); Recusar esconde (com "Ver de novo"); Editar destaca e foca as células da sugestão para ajuste manual. Sem sugestão: "Sem sugestão automática" |
| F19 | **Edição de colaborador**: **lápis** em cada linha da lista abre a janela "Editar *nome*" com o **mesmo formulário** do cadastro (mais o campo desligamento) e botão **Salvar** (`PUT /api/colaboradores/:id`). Salvar fica desabilitado sem mudança ("Nada para salvar") | Erros 422 aparecem por campo. Se mudou regime, jornada, admissão ou folgas fixas, o front oferece sugerir de novo a linha da pessoa |
| F20 | **Exclusão de colaborador** (só `origem: "cadastro"`): botão **Excluir colaborador** na janela de edição, com confirmação ("Excluir definitivamente"). CSV e oficiais: botão desabilitado com a explicação "usar a data de desligamento" | `DELETE /api/colaboradores/:id`; 409 e 404 viram mensagem legível; a linha some da lista com animação |
| F21 | **Aviso quando a sugestão altera a escala de OUTROS colaboradores**: modal com o diff por pessoa e três decisões: **Aceitar alterações**, **Não aceitar** (mantém as linhas dos outros e aplica só a do alvo) e **Cancelar** (nada muda). Vale no cadastro (etapa 2) e na reaplicação após editar | O modal só aparece se houver diferença em outras pessoas. Esc equivale a Cancelar. Com "Não aceitar", avisa que podem ficar pontos pendentes |
| F22 | **Limite de folgas fixas = folgas do regime**: ao atingir `regime.folga`, os chips não marcados ficam **bloqueados** (com texto e `title`); ao **trocar de regime** com menos folgas, as folgas fixas são cortadas | 5x2: no máx. 2; 4x3: 3. Contador "N de M permitidas" |
| F23 | **Home com 3 painéis** (saúde da escala, dias abaixo da cobertura mínima, ausências do período) e **botões de ação padronizados** (`btn`, `btn ghost`, `btn sec`, `btn perigo`, `btn claro`) | Painéis com esqueleto de carregamento, erro com "Tentar de novo" e estado vazio. Dias abaixo da cobertura levam à coluna na grade (`/escala#col-AAAA-MM-DD`); "Lançar ausência" abre o popup (`/escala?ausencia=1`) |
| F24 | **Legenda da grade em 3 grupos**: Células (trabalha, folga, indisponível), Marcações (travada, folga fixa) e Alertas (borda vermelha, faixa na linha, coluna destacada, cobertura baixa) | Cada item tem amostra, nome e texto; cor nunca é o único sinal |
| F25 | **Linha de cobertura com peso 0,5 do meio período**: o valor exibido usa `loja.pesoMeioPeriodo` (0,5) e `loja.contaGerente`; números com vírgula e no máximo 1 casa (4,5/5). O veredito continua sendo da API (`atual` e `minimo` dos pontos `cobertura_minima`); o front só soma para **mostrar** quando não há ponto | Dica ao passar o mouse: "Meio período conta 0,5". Se a API não trouxer `pesoMeioPeriodo`, o front assume 1 |
| F26 | **Modais**: renderizados em **portal no `<body>`**, com **pilha** (só o de cima trata Esc e Tab), foco preso e devolvido ao elemento de origem, rolagem da página travada com contador global e rolagem interna da janela | Dois popups sobrepostos (ex.: editar e confirmar exclusão) fecham na ordem certa; a rolagem da página volta ao fechar o último |

## Fluxo principal (critério de aceite do conjunto)

1. Lojista abre `/colaboradores` e clica em **Novo colaborador**.
2. **Etapa 1:** informa "Otávio", vendedor, admissão, regime **4x3**, jornada **meio período**, folga fixa **seg**. Avança.
3. **Etapa 2:** o sistema mostra a grade da loja com a linha do Otávio sugerida (nunca na segunda). Os pontos de atenção estão vazios.
4. O lojista troca uma célula do Otávio, o painel reage em tempo real. Trava outra célula com o cadeado e clica em **Sugerir de novo**: a célula travada não muda.
5. Clica em **Concluir**: o colaborador é gravado (`POST /api/colaboradores`) e a escala salva (`PUT /api/escala`).

## Acessibilidade e usabilidade (mínimo)

- Todos os campos com `label`; foco visível; navegação por teclado na grade **por Tab**: cada célula é um botão focável, Enter ou espaço alterna. **Não implementado:** setas para mover o foco e atalho de teclado `L` para travar (o cadeado usa o modo "trava/destrava" do seletor).
- Cor **nunca é o único sinal**: trabalha, folga, férias e travado têm texto ou ícone além da cor.
- Funciona em tela de notebook (>= 1280 px); a grade rola horizontalmente com a coluna de nomes fixa.
- Textos em português, datas exibidas como `DD/MM`, com o dia da semana.

## Não-requisitos

- Login, múltiplas lojas, impressão, tema escuro, internacionalização.
- Painel fixo de ausências em `/escala` (virou o popup F17) e uso de `POST /api/escala/cobrir` na tela (o método `api.cobrir` existe em `src/lib/api.ts`, mas nenhuma tela o chama hoje).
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
