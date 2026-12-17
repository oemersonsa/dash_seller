# Arquitetura

## Stack
| Camada | Escolha |
|---|---|
| App | Next.js (App Router) + TypeScript |
| Banco e login | Supabase (PostgreSQL, Auth, RLS) com `supabase-js` e CLI para migrations |
| UI | Tailwind CSS + shadcn/ui |
| Gráficos / tabelas | Recharts / TanStack Table |
| Validação | Zod |
| Planilhas | SheetJS, instalado pelo pacote oficial de cdn.sheetjs.com |
| Testes | Vitest (regras), Playwright (fluxos principais) |
| Pacotes | pnpm, versões estáveis fixadas na T0.1 |

Um app só, sem API separada e sem microsserviços. Sem ORM.

## Pastas
```
src/
  app/            rotas e layouts (finos)
    (auth)/       login, recuperar, redefinir
    (app)/        painel, pedidos, devolucoes, importar, produtos, metas, relatorios, usuarios
  features/<nome>/  components/, queries.ts, actions.ts, schemas.ts
  domain/         TypeScript puro: periodos, dinheiro, status
  importadores/   um adaptador por plataforma e tipo de relatório
  components/     ui/ e compartilhados
  lib/            supabase, auth, formatação
supabase/         migrations/, seed.sql, tests/
tests/fixtures/   planilhas anonimizadas
```
Dependências: `app` → `features` → `domain`/`lib`. `domain` não importa React, Next nem Supabase. Uma feature não importa arquivo interno de outra.

## Back-end
- Leituras: Server Components chamando views e funções SQL.
- Escritas: Server Actions, sempre na ordem: sessão, perfil, Zod, operação, retorno `{ ok, dados } | { ok: false, erro }`.
- Agregações no banco. Nunca trazer milhares de pedidos para somar no navegador.

## Importação
1. Usuário escolhe plataforma, loja e tipo de relatório.
2. O arquivo é lido no navegador (Web Worker). Só colunas permitidas saem do computador.
3. O adaptador converte para o formato canônico; o servidor valida de novo.
4. Linhas vão em blocos de 500 para uma área temporária.
5. Prévia: novos, atualizados, iguais, com erro.
6. Ao confirmar, uma função SQL aplica tudo em uma transação.
7. Guardar usuário, data, hash do arquivo, contagens e valores anteriores (permite desfazer o último lote).

Contrato do adaptador:
```ts
interface Importador {
  plataforma: string;
  relatorio: 'vendas' | 'financeiro' | 'devolucoes';
  versao: number;
  detectar(cabecalhos: string[]): boolean;
  normalizar(linha: Record<string, unknown>): Resultado<RegistroCanonico[]>;
}
```
Idempotente: importar duas vezes não duplica nada. Relatório financeiro (valores reais) prevalece sobre o de vendas (estimados). Coluna esperada ausente: bloquear e dizer qual.

## Segurança
RLS em tudo; cadastro público desligado; sessão em cookie; log de auditoria para importação, custo, imposto, meta, fechamento e usuários; SMTP próprio em produção (o envio padrão do Supabase é muito limitado).

## Desempenho (metas)
Painel em até 2 s com 100 mil pedidos; 10 mil linhas importadas em até 60 s; tabelas paginadas no servidor; gráficos carregados sob demanda. Índices em `pedidos(data_venda)` e `(loja_id, data_venda)`. Só criar tabela de resumo se a medição exigir.

## Ambientes e confiabilidade
Desenvolvimento local (Supabase CLI), homologação e produção. CI roda `pnpm verify`. Erros registrados no servidor. Backup diário em produção e um teste de restauração antes de começar a usar de verdade.
