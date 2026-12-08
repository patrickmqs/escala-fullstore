# Frontend (Agente B): Plan

Como cumprir `frontend/spec.md`. Decisões técnicas fechadas aqui.

## Stack

- **Next** (versão estável instalada; App Router), **React**, **TypeScript** estrito.
- Estilo: **CSS Modules** (zero configuração). Tailwind só se já estiver instalado e quiser ganhar tempo.
- Estado: hooks do React (`useReducer` + contexto simples). Sem Redux, Zustand ou React Query.
- Sem biblioteca de componentes. Ícones: SVG inline ou emojis acessíveis (`aria-label`).
- Porta **3000**. API em `http://localhost:3001`, acessada por *rewrite* do Next:

```js
// next.config.js
module.exports = { async rewrites() { return [{ source: "/api/:path*", destination: "http://localhost:3001/api/:path*" }]; } };
```

## Estrutura de pastas

Estado real do código em 07/12/2026 (substitui o desenho original: não há pasta `hooks/`; os hooks ficam em `lib/`, e o wizard, a grade e os painéis têm outros nomes).

```text
frontend/
├── package.json                    ← scripts: dev (porta 3000), build, start
├── next.config.mjs                 ← rewrite /api/* -> http://localhost:3001/api/*
├── .env.local                      ← NEXT_PUBLIC_USE_MOCK=0 (fora do git)
├── public/logo-fullstore.png       ← logo do cabeçalho
└── src/
    ├── app/
    │   ├── layout.tsx              ← fonte Space Grotesk, cabeçalho com logo e Nav
    │   ├── template.tsx            ← transição de página
    │   ├── globals.css             ← tokens FullStore, botões, cards, modais, animações
    │   ├── page.tsx                ← início: hero, cobertura mínima e PaineisHome
    │   ├── colaboradores/
    │   │   ├── page.tsx            ← lista, lápis (editar), exclusão, sugerir de novo a linha
    │   │   └── novo/page.tsx       ← wizard de 2 etapas
    │   └── escala/page.tsx         ← grade em modo leitura/edição, pontos, ausências
    ├── lib/
    │   ├── tipos.ts                ← tipos do contrato (inclui origem "oficial", contaGerente, pesoMeioPeriodo)
    │   ├── api.ts                  ← ÚNICO ponto de acesso à API (real ou mock); ApiError
    │   ├── mocks.ts                ← respostas de mentira, mesmo formato do contrato
    │   ├── datas.ts                ← DD/MM, dia da semana, intervalo
    │   ├── cobertura.ts            ← só apresentação: peso do meio período e formatação (4,5)
    │   ├── diffEscala.ts           ← diff das linhas de OUTROS colaboradores; mesclarSoAlvo
    │   ├── useCarregar.ts          ← carrega, erro, "tentar de novo"
    │   └── useEscala.ts            ← escala, travas, pontos (verificar) e sugestões (corrigir), com debounce
    └── components/
        ├── Grade.tsx + Grade.module.css ← a grade (cabeçalho, células memoizadas, cobertura no rodapé)
        ├── Pontos.tsx              ← pontos de atenção por tipo + solução sugerida (Aceitar, Recusar, Editar)
        ├── Barra.tsx               ← exporta Legenda (3 grupos)
        ├── FormColaborador.tsx     ← campos do colaborador (cadastro e edição) + validarBasico
        ├── EditarColaborador.tsx   ← janela de edição e exclusão
        ├── AlteracoesOutros.tsx    ← modal "A sugestão altera a escala de outras pessoas"
        ├── Ausencias.tsx           ← popup "Lançar ausência"
        ├── PaineisHome.tsx         ← 3 painéis da home
        ├── Modal.tsx               ← portal no body, pilha, foco preso
        ├── Contador.tsx            ← número animado
        ├── Estado.tsx              ← Carregando, Vazio, Erro
        └── Nav.tsx                 ← navegação principal
```

## Identidade visual (F15)

Tokens do site da empresa em `src/app/globals.css` (variáveis HSL em `:root`):

| Token | Valor |
| --- | --- |
| Roxo da marca (`--brand-purple`, `--primary`) | `#6402b1` (hsl 275 98% 35%) |
| Roxo secundário e escuro | hsl 269 88% 23% e hsl 264 52% 14% (títulos) |
| Verde da marca (`--brand-green`) | `#48edba` (hsl 163 82% 61%) |
| Texto (`--foreground`) | `#3c3742` (hsl 259 9% 24%) |
| Raio (`--radius`) | `0.75rem` |
| Gradiente | `--gradient-hero` (roxo, 135°) e `--gradient-accent` (verde) |
| Sombras | `--shadow-elegant` (roxa) e `--shadow-green` |
| Fonte | **Space Grotesk** (`next/font/google`, variável `--font-space`) com fallback do sistema |

- Estados de alerta: vermelho (`--destructive`), âmbar (`--amber`) e verde de sucesso (`--ok-*`). Cor nunca é o único sinal (texto ou ícone junto).
- **Animações só com CSS** (`@keyframes` em `globals.css`: `entrar`, `entrar-lado`, `flutua`, `blob`, `brilho`, `pulso`, `pisca`, `halo`, `gira`), sem biblioteca. O `Contador` anima números e `template.tsx` anima a troca de página.
- **`prefers-reduced-motion`:** respeitado em `globals.css` (reduz as animações).
- O `Grade.module.css` guarda os estilos da grade (CSS Modules); o restante é CSS global com classes (`btn`, `card`, `modal`, `chip`, `selo`).

## Mocks e troca para a API real

`lib/api.ts` expõe o objeto `api` com funções tipadas: `loja`, `regimes`, `colaboradores`, `criarColaborador`, `atualizarColaborador`, `excluirColaborador`, `verificar`, `sugerir`, `obterEscala` (404 vira `null`), `salvarEscala`, `ausencias`, `criarAusencia`, `removerAusencia`, `cobrir`, `corrigir` (404 ou 501 vira lista vazia). Cada uma faz:

```ts
const MOCK = process.env.NEXT_PUBLIC_USE_MOCK === "1";
MOCK ? mocks.xxx() : req("/xxx", ...);   // req() chama fetch("/api/xxx"), que o rewrite do Next leva ao backend
```

- `NEXT_PUBLIC_USE_MOCK=1`: tudo roda sem backend, com `lib/mocks.ts`. `NEXT_PUBLIC_USE_MOCK=0` (o `.env.local` atual): API real em `http://localhost:3001`.
- Variável de ambiente é lida na subida: reinicie o `npm run dev` ao trocar.
- **Aviso:** não rodar `npm run build` com o `npm run dev` ligado. O build sobrescreve a pasta `.next` e corrompe o servidor de desenvolvimento (apague `.next` e suba o dev de novo).

## Modelo de estado (`useEscala`, em `src/lib/useEscala.ts`)

```ts
// retorno do hook
{ escala, travas, pontos, verificando, erroVerif, sugestoes, sugestaoErro,
  aplicarMudancas, aplicarAusencia, limparTravas, alternar, travar, destravarTudo, substituir }
```

- `sugestoes` é um `Map` (chave `tipo|data|colaborador`) com as `SugestaoCorrecao` de `POST /api/escala/corrigir`.
- A cada mudança da `escala` (debounce de 300 ms), o hook chama `verificar` **e** `corrigir`, e descarta respostas velhas por um contador de sequência (`seq`). Se `corrigir` falhar, os pontos aparecem mesmo assim ("Sugestão indisponível no momento").
- **Regra de UX:** editar uma célula à mão a **trava** automaticamente. `destravarTudo` volta ao automático.
- **Folgas fixas** vêm de `Colaborador.folgasFixas`: a grade as marca (📌) nos dias da semana correspondentes.
- `aplicarAusencia(colab, inicio, fim)` tira a pessoa desses dias na escala em memória e solta as travas dessas células.
- `aplicarMudancas` aplica as `mudancas` de uma sugestão aceita.

## `Grade`

- Props: `colaboradores`, `escala`, `travas`, `pontos`, `loja`, `ausencias?`, `destaqueId?`, `modo`, `diasAbaixo?`, `somenteLeitura?`, `celulasSugestao?`, `onAlternar`, `onTravar`.
- Cabeçalho em 2 níveis: semana e dia (`seg 01`, ...), com `id="col-AAAA-MM-DD"` para rolagem. Domingos com marca visual.
- Linha por colaborador: nome, selo do regime e selo de meio período.
- Células (texto ou ícone + cor, `id="cel-<colaborador>-<data>"`):

| Estado | Texto ou ícone | Clicável |
| --- | --- | --- |
| Trabalha | `✔ Trab` | sim (alterna) |
| Folga | `– Folga` | sim |
| Folga fixa | ícone de alfinete (📌 na legenda) | sim (**difere da spec F7 original**, que a queria não clicável; escalar nesse dia gera o ponto `folga_fixa`) |
| Travada manual | ícone de cadeado (🔒) | sim, para destravar |
| Indisponível | `Adm`, `Deslig`, `Férias`, `Atest`, `Impr` | não |
| Com ponto de atenção | borda vermelha | sim |
| Sugestão destacada | realce para ajuste manual | sim |

- Rodapé **Cobertura (atual/mín.)**: usa `atual` e `minimo` do ponto `cobertura_minima` quando existe; senão soma os pesos (`lib/cobertura.ts`). Em vermelho com `⚠` quando abaixo.
- **Teclado:** cada célula é um botão (Tab, Enter, espaço). **Não há** setas nem atalho `L` (cortado).
- Primeira coluna `position: sticky`; container com rolagem horizontal. `Celula` é `React.memo`.
- `somenteLeitura`: a grade não responde a clique (usada em `/escala` fora do modo edição).

## `/escala`: leitura, edição e ausências

- Abre em leitura. **Editar escala** abre a confirmação (caixa "Entendi" + **Liberar edição**); **Concluir edição** salva (`PUT /api/escala`).
- Estado "sujo" compara a escala com a última salva; avisa ao sair (aba e links internos).
- Sem escala salva: `GET /api/escala` dá 404 e a página usa `POST /api/escala/sugerir` ("Ainda não há escala salva: esta foi sugerida agora").
- **Lançar ausência**: popup (`Ausencias.tsx`); `POST /api/ausencias` e, em seguida, `aplicarAusencia`. Não usa `cobrir`.
- Pontos: `Pontos.tsx` mostra a sugestão de cada ponto. Aceitar chama `aplicarMudancas` (exige edição liberada).
- Home e `?ausencia=1` e `#col-AAAA-MM-DD` abrem o popup e rolam até o dia.

## Wizard (`/colaboradores/novo`)

- Etapa 1: `FormColaborador` valida no cliente (`validarBasico`); erros `422` da API aparecem por campo.
- **Avançar** grava o colaborador (`POST`; `PUT` se voltou e mudou dados) e chama `sugerir({ colaboradorNovo, base: escala atual })`. Se a sugestão falhar, o colaborador **continua gravado** e há "Tentar sugerir de novo", sem duplicar.
- **F21:** se a sugestão mudou linhas de outros, abre `AlteracoesOutros` (Aceitar alterações, Não aceitar com `mesclarSoAlvo`, Cancelar).
- Etapa 2: `Grade` com `destaqueId` do novo; botões **Voltar**, **Sugerir de novo** (com confirmação), **Destravar tudo**, **Concluir e salvar** (`PUT /api/escala` e volta à lista).
- `inviavel`: faixa âmbar com os `avisos`; a melhor tentativa continua editável.

## Edição e exclusão (`/colaboradores`)

- Lápis por linha abre `EditarColaborador` (Modal largo com `FormColaborador` + desligamento). **Salvar** só habilita com mudança.
- Se a edição afeta a escala (regime, jornada, admissão ou folgas fixas), a lista oferece "sugerir de novo" a linha: `sugerir({ colaboradorNovo: id, base, travas: {} })`, com o modal de F21 e `PUT /api/escala`.
- Exclusão: confirmação em segundo modal (pilha); 409 e 404 com mensagem em português.

## Tratamento de erro

`http<T>()` lança `ErroApi { status, erro, mensagem, campos? }`. Componentes mostram `mensagem` em português. Backend fora do ar: componente `Erro` com botão "Tentar de novo".

## Testes

- Não há Vitest nem Jest instalados: a verificação é o **roteiro manual** em `frontend/README.md` (fluxo principal) e `npm run build` sem erro de tipo.
- `npm run build` sem erro de tipo é critério de aceite.
