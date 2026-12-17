# Regras do projeto: controle de vendas de marketplaces

Vale para todo modelo de IA que trabalhar neste repositório. Responda e escreva a interface em português do Brasil.

## Antes de qualquer tarefa
1. Leia `STATUS.md` (onde o projeto está).
2. Leia a tarefa em `docs/05-roadmap.md`.
3. Leia só o documento ligado à tarefa:
   - regra de negócio ou cálculo: `docs/01-produto.md`
   - estrutura de código: `docs/02-arquitetura.md`
   - banco de dados: `docs/03-dados.md`
   - tela ou componente: `docs/04-visual.md`
   - por que algo foi decidido: `docs/06-decisoes.md`

## Regras que não se quebram
- Uma tarefa do roadmap por vez. Não adiante tarefas futuras.
- Dinheiro é inteiro em centavos (`bigint`). Nunca `float`. Percentuais em pontos-base (6% = 600).
- Fuso de negócio: `America/Sao_Paulo`. Semana começa na segunda.
- Cálculo de margem vive só no SQL (`v_pedido_margem`). Períodos e comparações vivem só em `src/domain/periodos`. Não duplique em telas.
- Toda mudança de banco é uma migration nova. Nunca edite migration já aplicada.
- Toda tabela tem RLS ligado e policy por perfil.
- `service_role` só em código de servidor. Segredos só em `.env.local`.
- Não gravar dados pessoais de compradores (nome, CPF, endereço, telefone, e-mail).
- Não inventar nomes de colunas de planilha. Só mapear a partir de arquivos em `tests/fixtures/`.
- Não trocar stack, biblioteca ou estrutura sem registrar antes em `docs/06-decisoes.md` e ter aprovação do dono.
- Não apagar nem afrouxar teste para fazer passar.

## Código
- TypeScript `strict`, sem `any`. Validação de entrada com Zod.
- Nomes de domínio em português (`pedido`, `lancamento`, `devolucao`), sem acentos; termos técnicos em inglês.
- Arquivos em kebab-case; componentes em PascalCase.
- Componente não consulta o banco direto: passa por `src/features/*/queries.ts` ou `actions.ts`.
- Arquivo com mais de 250 linhas é sinal para dividir.

## Para encerrar uma tarefa
1. `pnpm verify` passa (lint, typecheck, testes, build).
2. Telas conferidas em 375px e 1280px.
3. Atualize `STATUS.md`: feito, pendente, próximo passo, pegadinhas.
4. Um commit: `T3.2: importador Mercado Livre`.

Se o documento for omisso ou contraditório, pare e pergunte. Não assuma.
