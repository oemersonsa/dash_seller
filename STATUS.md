# Status

Fase atual: 0 (preparação)
Próxima tarefa: T0.2

## Feito
- Planejamento inicial.
- T0.1: projeto Next.js 16 + TypeScript `strict`, ESLint sem `any`, Vitest, script `pnpm verify` (lint → typecheck → test → build) e CI em GitHub Actions (`.github/workflows/ci.yml`). Versões fixadas em `package.json`/`pnpm-lock.yaml` (Node 26.14.0 em `.nvmrc`, pnpm 12.29.0 em `packageManager`). `pnpm verify` passa após `pnpm install --frozen-lockfile` em projeto limpo.
- Escopo decidido na T0.1: sem Tailwind/shadcn (tokens/layout são a T0.3), sem Playwright (entra no primeiro fluxo, T1.1), sem Prettier.

## Pendente do dono
- Planilhas de exemplo de cada plataforma, sem dados de compradores.
- Responder as perguntas abertas em `docs/06-decisoes.md`.
- Criar o repositório remoto e confirmar o CI (GitHub Actions): o workflow foi criado, mas ainda não foi executado em nenhum remoto.

## Pegadinhas encontradas
- `eslint-config-next@16.5.3` exige ESLint ≤ 9 (peer dos plugins) e TypeScript < 6.1: fixados `eslint@9.39.5` (marcado como deprecated pelo pnpm) e `typescript@5.9.3`, apesar de ESLint 10 e TS 7 existirem. Revisar quando `eslint-config-next` suportar as versões novas.
- O Next 16.5.3 foi publicado no mesmo dia da T0.1: o pnpm 12 barra pacotes com menos de 1 dia (`minimumReleaseAge`), então `pnpm-workspace.yaml` lista as exclusões `@next/*@16.5.3`, `eslint-config-next@16.5.3` e `next@16.5.3`. Sem esse arquivo, `pnpm install --frozen-lockfile` falha. Limpar as entradas ao atualizar o Next.
- `tests/fixtures/` já contém planilhas, mas a anonimização (sem dados de compradores) não foi conferida na T0.1 — conferir antes de qualquer tarefa que as use (T3.x).
