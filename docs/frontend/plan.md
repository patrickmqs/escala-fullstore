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

```text
frontend/
├── package.json
├── next.config.js
├── .env.local                      ← NEXT_PUBLIC_USE_MOCK=true|false (não vai para o git)
├── src/
│   ├── app/
│   │   ├── layout.tsx              ← cabeçalho, navegação
│   │   ├── page.tsx                ← início
│   │   ├── colaboradores/
│   │   │   ├── page.tsx            ← lista
│   │   │   └── novo/page.tsx       ← wizard (2 etapas)
│   │   └── escala/page.tsx         ← grade da loja
│   ├── lib/
│   │   ├── tipos.ts                ← copiado de 02-contrato-api.md
│   │   ├── api.ts                  ← ÚNICO ponto de acesso à API (real ou mock)
│   │   ├── mocks.ts                ← dados de mentira, mesmo formato do contrato
│   │   └── datas.ts                ← formatar DD/MM, semana, dia da semana
│   ├── hooks/
│   │   ├── useEscala.ts            ← escala, travas, pontos, ações
│   │   └── usePontos.ts            ← chama /verificar com debounce
│   └── components/
│       ├── Wizard.tsx              ← passos 1 e 2
│       ├── FormColaborador.tsx     ← etapa 1
│       ├── GradeEscala.tsx         ← a grade (reutilizada na etapa 2 e em /escala)
│       ├── CelulaEscala.tsx        ← memoizada
│       ├── LinhaCobertura.tsx      ← atual / mínimo por dia
│       ├── PainelPontos.tsx        ← pontos de atenção agrupados
│       ├── SeletorRegime.tsx
│       ├── ChipsFolgasFixas.tsx
│       └── Estados.tsx             ← Carregando, Vazio, Erro
```

## Mocks e troca para a API real

`lib/api.ts` expõe funções tipadas (`listarColaboradores`, `listarRegimes`, `criarColaborador`, `verificar`, `sugerir`, `salvarEscala`, ...). Cada função faz:

```ts
if (process.env.NEXT_PUBLIC_USE_MOCK === "true") return mocks.xxx();
return http<T>("/api/xxx", ...);
```

Em modo mock, `verificar` devolve uma lista estática pequena e `sugerir` devolve uma escala fixa. Basta para desenvolver a UI. Quando o backend avisar o marco M2, mude `NEXT_PUBLIC_USE_MOCK=false`.

## Modelo de estado (`useEscala`)

```ts
interface EstadoEscala {
  escala: Escala;                        // trabalham por data
  travas: Travas;                        // manuais (cadeado)
  pontos: PontoAtencao[];                // última resposta de /verificar
  carregando: boolean;
  inviavel: boolean;
  avisos: Aviso[];
}
```

Ações: `alternar(colab, data)` (muda célula e **trava** manualmente), `travar(colab, data, valor|null)`, `sugerir(novoId?)`, `substituirEscala(e)`.

- **Regra de UX:** editar uma célula à mão a **trava** automaticamente (o lojista sabe o que quer). "Sugerir de novo" preserva travas; um botão "Destravar tudo" volta ao automático.
- **Folgas fixas** vêm do `Colaborador.folgasFixas`: o front as marca como travadas de **folga** nos dias da semana correspondentes. O backend também as aplica, mas o front precisa mostrar.
- `usePontos(escala)` dispara `verificar` com **debounce 300 ms** e cancela requisição velha (`AbortController`).

## `GradeEscala`

- Props: `colaboradores`, `escala`, `travas`, `pontos`, `loja`, `destaqueId?`, `onAlternar`, `onTravar`.
- Cabeçalho em 2 níveis: semana (S1 a S4) e dia (`seg 01`, `ter 02`, ...). Domingos com marca visual.
- Linha por colaborador: nome, selo do regime (`5x2`, `4x3`) e selo de meio período.
- Célula, estados (texto ou ícone + cor):

| Estado | Texto ou ícone | Clicável |
| --- | --- | --- |
| Trabalha | `T` | sim (alterna) |
| Folga | `F` | sim |
| Folga fixa | `F` + 📌 | não (editar no cadastro) |
| Travada manual | 🔒 sobre T ou F | sim para destravar |
| Indisponível | `Fér`, `Pré`, `Dsl` | não |
| Com ponto de atenção | borda vermelha | sim |

- `LinhaCobertura`: número atual vs mínimo por dia (vem de `loja.coberturaMinima`); vermelho com texto "faltam N".
- Teclado: setas movem o foco, Enter ou espaço alterna, `L` trava.
- Colunas de nomes `position: sticky`; container com `overflow-x: auto`.
- Cada `CelulaEscala` é `React.memo` e recebe valores primitivos.

## Wizard (`/colaboradores/novo`)

- Passo 1 (`FormColaborador`): valida no cliente (campos obrigatórios, folgas fixas <= `regime.folga`); erros `422` da API aparecem por campo.
- Ao avançar, **não grava ainda**: chama `sugerir({ colaboradorNovo: <rascunho> ... })`. Como o `id` ainda não existe, o front envia `POST /api/colaboradores` já na transição (fica gravado com a escala vazia) e usa o `id` devolvido. **Se o usuário voltar e mudar dados, usa `PUT /api/colaboradores/:id`.** *(Decisão: simplicidade acima de transação.)*
- Passo 2: `GradeEscala` com `destaqueId` do novo; botões **Sugerir de novo**, **Destravar tudo**, **Voltar**, **Concluir** (`PUT /api/escala`).
- `inviavel`: faixa amarela com a lista de `avisos`; a escala melhor tentativa continua editável.

## Tratamento de erro

`http<T>()` lança `ErroApi { status, erro, mensagem, campos? }`. Componentes mostram `mensagem` em português. Backend fora do ar: componente `Erro` com botão "Tentar de novo".

## Testes

- Mínimo: **testes de componente** da `CelulaEscala` e `usePontos` (se já houver Vitest ou Jest instalado sem custo); caso contrário, **roteiro manual** escrito em `frontend/README.md` com os passos do fluxo principal da spec.
- `npm run build` sem erro de tipo é critério de aceite.
