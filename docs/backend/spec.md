# Backend (Agente A): Spec

**Missão:** entregar o motor de regras, a sugestão automática, o `verificar.cmd`, a API e o `saida/escala.json`. Tecnologia: **Node**.

**Leia antes:** `docs/README.md`, `docs/spec/01-dominio.md`, `docs/spec/02-contrato-api.md`.

**Você é dono de:** `backend/`, `verificar.cmd` (raiz), `saida/escala.json`, `docs/spec/mocks/`.
**Não toque:** `frontend/`, `dados/`, `DECISOES.md`, `prompts/`.

## Por quê

O briefing valoriza um nível bem feito e testado. O motor de regras é o coração: o `verificar.cmd` é o que a banca confere, e a sugestão automática reaproveita o mesmo motor. Se ele estiver certo, o resto é consequência.

## Requisitos (do backend)

| ID | Requisito | Critério de aceite |
| --- | --- | --- |
| B1 | Ler e limpar `dados/*.csv` (dedup, datas `DD/MM/AAAA`, cargo normalizado, férias, desligamento inclusive) | A1 e A6 a A8 do domínio; `carregar("L004")` devolve 11 colaboradores |
| B2 | Calcular disponibilidade por colaborador e dia | Marcelo indisponível 08 a 14/03; Paula só a partir de 17/03; Vanessa até 19/03 |
| B3 | **Motor de regras** puro: `verificar(escala, loja, colaboradores) -> PontoAtencao[]` com as 5 regras e os tipos extras | Casos A1 a A10 passam como testes |
| B4 | Catálogo de regimes (`5x2`, `4x3`), com 6x1 sempre recusado | A11; `GET /api/regimes` não lista 6x1 |
| B5 | Regra 1 generalizada pelo regime; meio período conta peso 1 na cobertura (constante) | A10 |
| B6 | `verificar.cmd <escala.json>` imprime **só** o JSON dos pontos | Saída é JSON válido, `[]` para a escala oficial; erros vão para `stderr` |
| B7 | **Sugestão automática** respeitando regras, ausências, regimes, folgas fixas e travas | A12, A13, A14 |
| B8 | Sugerir só a linha do novo colaborador, preservando o resto (etapa 2 do wizard) | Linhas existentes e células travadas não mudam |
| B9 | Cadastro persistido em `backend/data/cadastros.json` (colaboradores novos e sobreposições) | Reiniciar o servidor mantém o cadastro |
| B10 | API HTTP conforme `02-contrato-api.md` | Todos os endpoints respondem no formato do contrato |
| B11 | Gerar e salvar `saida/escala.json` da L004 | `verificar.cmd saida\escala.json` retorna `[]` |
| B12 | Testes automatizados do núcleo (`node:test`) | `npm test` verde, cobrindo A1 a A14 |

## Não-requisitos

- Autenticação, banco de dados, multi-loja na interface (o motor aceita `loja` por parâmetro, mas o produto é a L004).
- Otimização "perfeita": basta uma sugestão que passe nas regras e respeite preferências quando possível (ver plan).

## Restrições

- **Núcleo e CLI sem dependências externas** (só módulos nativos do Node): a banca roda `verificar.cmd` sem `npm install`.
- Só a camada HTTP pode usar `express` (e `cors`, se precisar).
- O **mesmo** código de `verificar` serve ao CLI e à API (sem duplicar regra).
- O `verificar.cmd` roda a partir da raiz do repositório e lê os dados da loja indicada no campo `loja` da escala.
- Saída do CLI: **só** JSON na `stdout`. Nada de logs, banners ou avisos do npm.
- Código de produção e mensagens em português; nomes de arquivos sem acento.

## Riscos e mitigação

| Risco | Mitigação |
| --- | --- |
| Sugestão não fecha S3 e S4 (muitas ausências) | Tratar como busca com reparo (ver plan); testar os casos S3/S4 primeiro; devolver `inviavel` com melhor tentativa |
| Confundir "6º dia seguido" com início da sequência | Testes A3 e A4 antes do código |
| Regra 1 em semana parcial | Teste A8 |
| Otávio quebrar o `escala.json` oficial | Premissa P3: cadastrados ficam fora do arquivo oficial |
| Saída suja no `verificar.cmd` | Teste que roda o `.cmd` e faz `JSON.parse` da saída inteira |
