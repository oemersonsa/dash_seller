# Status

Fase atual: 0 (preparação)
Próxima tarefa: T0.3

## Feito
- Planejamento inicial.
- T0.1: projeto Next.js 16 + TypeScript `strict`, ESLint sem `any`, Vitest, script `pnpm verify` (lint → typecheck → test → build) e CI em GitHub Actions (`.github/workflows/ci.yml`). Versões fixadas em `package.json`/`pnpm-lock.yaml` (Node 26.14.0 em `.nvmrc`, pnpm 12.29.0 em `packageManager`). `pnpm verify` passa após `pnpm install --frozen-lockfile` em projeto limpo.
- Escopo decidido na T0.1: sem Tailwind/shadcn (tokens/layout são a T0.3), sem Playwright (entra no primeiro fluxo, T1.1), sem Prettier.
- T0.2: Supabase CLI 3.7.0 pinado como devDependency, config local em `supabase/config.jsonc`, scripts `db:start`/`db:reset`/`db:types`, `supabase/seed.sql` vazio e tipos gerados em `src/lib/supabase/database.types.ts`. Primeira migration (`20261217162844_inicial.sql`): função `atualizar_atualizado_em()` e tabela `perfis_usuario` (id = `auth.users`, RLS ligado, policies de leitura/atualização do próprio perfil; `papel` em texto, sem valores definidos). Migration + seed aplicados do zero em Postgres temporário fora do repo, com RLS/policies conferidos, e tipos gerados pelo CLI a partir desse banco.
- Escopo decidido na T0.2: as demais tabelas de `docs/03-dados.md` entram nas migrations das tarefas das suas features (perfis/RLS completo na T1.2, lojas/produtos na T2.1, pedidos/margem na T3.1), para não adiantar tarefas futuras.

## Pendente do dono
- Planilhas de exemplo de cada plataforma, sem dados de compradores.
- Responder as perguntas abertas em `docs/06-decisoes.md`.
- Criar o repositório remoto e confirmar o CI (GitHub Actions): o workflow foi criado, mas ainda não foi executado em nenhum remoto.
- Instalar Docker Desktop (requer admin/WSL2) e rodar `pnpm db:start` para comprovar a pilha Supabase local subindo do zero com um comando; depois regenerar os tipos com `pnpm db:types`.

## Pegadinhas encontradas
- `eslint-config-next@16.5.3` exige ESLint ≤ 9 (peer dos plugins) e TypeScript < 6.1: fixados `eslint@9.39.5` (marcado como deprecated pelo pnpm) e `typescript@5.9.3`, apesar de ESLint 10 e TS 7 existirem. Revisar quando `eslint-config-next` suportar as versões novas.
- O Next 16.5.3 foi publicado no mesmo dia da T0.1: o pnpm 12 barra pacotes com menos de 1 dia (`minimumReleaseAge`), então `pnpm-workspace.yaml` lista as exclusões `@next/*@16.5.3`, `eslint-config-next@16.5.3` e `next@16.5.3`. Sem esse arquivo, `pnpm install --frozen-lockfile` falha. Limpar as entradas ao atualizar o Next.
- `tests/fixtures/` já contém planilhas, mas a anonimização (sem dados de compradores) não foi conferida na T0.1 — conferir antes de qualquer tarefa que as use (T3.x).
- Nesta máquina não há Docker, WSL nem Postgres (e a sessão não é admin), então `supabase start`/`db reset` não são executáveis aqui. A verificação da T0.2 usou um Postgres temporário descartável em `%TEMP%` (via npm, fora do repo), com um stub mínimo do schema `auth` (`auth.users`, `auth.uid()`, papéis `anon`/`authenticated`/`service_role`) criado só nesse banco — a migration pressupõe o schema `auth` do Supabase, presente no Supabase local e em produção.
- Os tipos da T0.2 foram gerados contra esse Postgres temporário (`supabase gen types --remote=<db-url>`), por isso não incluem `__InternalSupabase`/`PostgrestVersion`; a saída do CLI v3 também vem sem formatação (nada de oxfmt no projeto, de propósito). Regenerar com `pnpm db:types` quando a pilha local subir.
- O Supabase CLI v3 usa `supabase/config.jsonc` (não `config.toml`) e o `supabase init` não cria `migrations/` nem `seed.sql` — ambos foram criados à parte (`migration new` e arquivo manual).
