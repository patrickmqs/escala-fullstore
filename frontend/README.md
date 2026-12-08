# Frontend da escala (Next + TypeScript)

Telas do lojista: início, colaboradores e escala da loja. Identidade visual da FullStore (roxo `#6402b1`, verde `#48edba`, fonte Space Grotesk), animações só em CSS e respeito a `prefers-reduced-motion`.

## Como rodar

```
cd frontend
npm install
# API real (backend em http://localhost:3001):
echo NEXT_PUBLIC_USE_MOCK=0 > .env.local
# ou sem backend, com mocks:  NEXT_PUBLIC_USE_MOCK=1
npm run dev      # http://localhost:3000  (/api/* é reescrito para localhost:3001)
```

Para conferir tipos use `npx tsc --noEmit`. **Não rode `npm run build` com o `npm run dev` ligado:** os dois escrevem em `.next` e o dev passa a falhar com `Cannot find module './147.js'`. Se acontecer, pare o dev, apague `frontend/.next` e suba de novo.

Toda chamada à API passa por `src/lib/api.ts`; mocks em `src/lib/mocks.ts`. O front não replica regras de negócio: pontos de atenção e soluções sugeridas vêm de `POST /api/escala/verificar` e `POST /api/escala/corrigir`. A única conta feita na tela é a soma da linha de cobertura do rodapé da grade, com os pesos que a API informa em `GET /api/loja` (`contaGerente`, `pesoMeioPeriodo`).

## Telas

| Rota | O que tem |
| --- | --- |
| `/` | Hero com atalhos, cobertura mínima por dia da semana e três painéis: saúde da escala, dias abaixo da cobertura e ausências do período |
| `/colaboradores` | Tabela com regime, jornada, folgas fixas e status; lápis para editar (popup com o mesmo formulário do cadastro); exclusão dentro da edição, só para colaboradores cadastrados |
| `/colaboradores/novo` | Cadastro em 2 etapas: dados e escala sugerida editável |
| `/escala` | Grade da escala em modo leitura; **Editar escala** pede confirmação; **Lançar ausência** abre um popup; pontos de atenção com solução sugerida (Aceitar, Recusar, Editar); exportar `escala.json` |

## Roteiro manual de teste (fluxo principal)

1. Abra `/colaboradores`: a lista mostra regime, jornada, folgas fixas e status. O Otávio aparece como meio período 4x3 e o Kaique aparece uma vez.
2. Clique em **Novo colaborador**. Etapa 1: nome "Teste", cargo vendedor, admissão 01/03/2027, regime **5x2**, jornada integral, folga fixa **ter**. O seletor lista de 5x2 a 1x6 e nunca o 6x1. Tente marcar 3 folgas fixas no 5x2: os dias restantes ficam bloqueados (limite de 2). Clique em **Avançar**.
3. Etapa 2: a grade mostra a loja inteira, com a linha da pessoa destacada e sem trabalho nas terças. Se a sugestão precisar alterar a linha de outras pessoas, abre um aviso listando as mudanças, com **Aceitar alterações**, **Não aceitar** e **Cancelar**.
4. Clique numa célula da linha nova: alterna Trab/Folga e fica 🔒. O painel de pontos reage em até 1 s.
5. Mude "Clique na célula" para trava/destrava, trave outra célula e clique em **Sugerir de novo**: as células 🔒 não mudam.
6. **Concluir e salvar** grava a escala (`PUT /api/escala`) e volta à lista.
7. Em `/colaboradores`, clique no lápis dessa pessoa, mude o regime e **Salvar**. Se mudou regime, jornada, admissão ou folgas fixas, o sistema pergunta se deve sugerir de novo a linha dela. Depois use **Excluir colaborador** (confirmação) para apagar o teste. Colaboradores de `dados/` e o Otávio não podem ser excluídos.
8. Em `/escala`: a grade abre só para leitura. **Editar escala** abre o popup de confirmação ("Entendi" + **Liberar edição**). Clique em **Lançar ausência**: Sabrina, de 10/03/2027 a 12/03/2027, atestado. As datas só aceitam o período da escala. As células dela ficam `Atest`, o painel mostra os dias abaixo da cobertura e a pessoa sai desses dias na escala.
9. No painel de pontos de atenção, cada ponto traz uma solução com o antes e o depois das células. **Aceitar** aplica, **Recusar** descarta e **Editar** leva às células da sugestão. **Concluir edição** salva e bloqueia a grade de novo.
10. Desligue o backend e recarregue: aparece a mensagem de erro com **Tentar de novo**.

Cortado ou simplificado: navegação por teclado com setas (cada célula é um botão focável, Tab + Enter/espaço), tecla L do cadeado (use o modo "trava/destrava") e testes automatizados de componente (o roteiro acima é manual).
