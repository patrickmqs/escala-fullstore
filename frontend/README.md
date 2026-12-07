# Frontend da escala (Next + TypeScript)

## Como rodar
```
cd frontend
npm install
# API real (backend em http://localhost:3001):
echo NEXT_PUBLIC_USE_MOCK=0 > .env.local
# ou sem backend, com mocks:  NEXT_PUBLIC_USE_MOCK=1
npm run dev      # http://localhost:3000  (/api/* é reescrito para localhost:3001)
npm run build    # checagem de tipos e build
```
Toda chamada à API passa por `src/lib/api.ts`; mocks em `src/lib/mocks.ts`. O front não replica regras: pontos de atenção vêm de `POST /api/escala/verificar`.

## Roteiro manual de teste (fluxo principal)
1. Abra `/colaboradores`: a lista mostra regime, jornada, folgas fixas e status. Kaique aparece uma vez.
2. Clique em **Novo colaborador**. Etapa 1: nome "Otávio", cargo vendedor, admissão, regime **4x3** (o seletor não oferece 6x1), jornada **Meio período**, folga fixa **seg**. Tente marcar 4 dias de folga fixa: aparece o limite de 3. Clique em **Avançar**.
3. Etapa 2: a grade mostra a loja inteira, linha do Otávio destacada e nenhuma célula de trabalho dele nas segundas (📌 folga fixa). Painel de pontos de atenção vazio.
4. Clique numa célula do Otávio: alterna Trab/Folga e fica 🔒. O painel reage em até 1 s.
5. Mude "Clique na célula" para trava/destrava, trave outra célula e clique em **Sugerir de novo** (confirme): células 🔒 não mudam.
6. **Concluir e salvar**: grava a escala (`PUT /api/escala`) e volta à lista.
7. Em `/escala`: no painel **Ausências**, Sabrina, de 10/03/2027 a 12/03/2027, atestado, **Registrar ausência**. As células dela ficam `Atest`, os dias abaixo do mínimo aparecem em **Dias abaixo da cobertura** e as colunas ficam destacadas.
8. **Sugerir cobertura**: confira a lista de mudanças (dia, quem, de, para). **Aplicar** altera a grade (depois **Salvar escala**) ou **Ignorar** descarta.
9. Desligue o backend e recarregue: aparece a mensagem de erro com **Tentar de novo**.

Cortado/simplificado: navegação por teclado com setas (cada célula é um botão focável, Tab + Enter/espaço), tecla L do cadeado (use o modo "trava/destrava").
