# Pairwise — guide for Claude

NRMP Couples Match rank-list planner. pnpm monorepo, Next.js + Supabase, deployed on Vercel.

## Where to look first
1. **`docs/FEATURES.md`**: the feature map. For each feature: page, logic, tables, tests
   and the `DECISIONS.md` entries behind it. Start every task here.
2. **`docs/DECISIONS-SUMMARY.md`**: the design rules that hold today, two pages, each
   linked to its numbered entry in `DECISIONS.md`. Read it before changing behaviour.
   `DECISIONS.md` is the full history: read only the entries you need (`#n`), not the
   whole file.
3. `README.md`: what the product does, for applicants.

## Layout
- `packages/engine`: ranking engine (dominance rules, scoring, Bayesian learning from
  "this or that" answers, conflict detection). Pure TS, no I/O. CLI: `pnpm engine:cli`.
- `packages/data`: program data pipeline (NRMP directory import, geocoding, CBSA, short names).
- `packages/db`: Supabase types (`packages/db/src/database.types.ts`), engine-input mapping,
  and the database test suite.
- `apps/web`: Next.js app (App Router). Routes in `apps/web/src/app/app/` follow the user
  flow: setup → programs → rank → compare → conflicts → list → versions/map. Logic in
  `apps/web/src/lib/`.
- `supabase/`: migrations, seed, edge functions (`send-invite`, `join-invite`), templates.
- `nrmp-directory/`: source NRMP Main Match program list and parser.

## Commands (repo root)
```bash
pnpm install
pnpm check                         # everything below except e2e: run before every commit
pnpm check:migrations              # migration names and numbering
pnpm check:docs                    # file paths in docs/FEATURES.md, the summary and this file exist
pnpm format                        # Prettier: format everything (format:check only checks)
pnpm lint                          # ESLint: errors fail CI (there are no warnings left; keep it so)
pnpm typecheck
pnpm test                          # all packages; skips database tests if there's no database
pnpm test:db                       # database tests; needs Postgres + PostGIS or DATABASE_URL
pnpm --filter @pairwise/web dev    # localhost:3000, reads apps/web/.env.local
pnpm --filter @pairwise/web e2e    # Playwright two-partner flow (real Supabase project)
```
CI (`.github/workflows/ci.yml`) runs `pnpm check`, the database tests and a production
build on every PR. Don't merge a red PR, and never skip or delete a test to make it green.

## Conventions
- **Next.js 16 has breaking changes**: read `apps/web/AGENTS.md` before touching web code.
- All branding lives in `apps/web/src/brand.ts`.
- Strict CSP: no third-party scripts (that's why donations are a plain link).
- Every non-obvious choice gets a numbered entry at the bottom of `DECISIONS.md`. If it
  changes a rule in `docs/DECISIONS-SUMMARY.md`, update that too, and mark any entry it
  replaces.
- README and UI copy are plain language, short sentences, written for applicants.
- Add or update tests with every engine/lib change.
- Run `pnpm format` before committing. Don't hand-format or fight Prettier.
- Don't silence ESLint errors; fix them. An `eslint-disable` needs a comment saying why.
- React: don't call setState straight in an effect or touch refs during render (lint errors).
  For browser-only values use `apps/web/src/lib/use-hydrated.ts` (`useHydrated`, `useNow`)
  or `apps/web/src/lib/use-saved-look.ts`; for state that follows a prop, compare with the
  previous prop while rendering. DECISIONS.md #164 has the patterns.
- Added, moved or renamed a feature's files? Update `docs/FEATURES.md` in the same PR.
- Keep files small. When a file you're working in is over ~500 lines (e.g.
  `apps/web/src/app/warmup/warmup-flow.tsx`), split out the part you're changing.

## Migrations
- A schema change is a new file in `supabase/migrations/`: `YYYYMMDDNNNNNN_name.sql`,
  where NNNNNN is the next sequence number.
- **Before picking the number, `git fetch origin main` and use main's latest + 1.** Other
  sessions add migrations in parallel. CI fails a PR whose migration doesn't come last.
- Never edit, rename or delete a migration that's on `main`; it may be applied in
  production. Write a new one instead.
- Afterwards regenerate `packages/db/src/supabase.types.ts` (`supabase gen types`, or
  the Supabase MCP `generate_typescript_types` tool) and add any friendly names to
  `packages/db/src/database.types.ts`.

## Branches and PRs
- `main` is the source of truth and the GitHub default branch.
- One task = one branch from the latest `main` = one PR. Don't reuse a branch after its
  PR merges, and don't merge one feature branch into another.
- If `main` moved on while you worked, merge `main` into your branch once before
  opening the PR (or when CI asks you to renumber a migration).
- Keep a PR to one change you can describe in a sentence; split it otherwise.

## Privacy
This repo is public. Never commit user data, feedback containing names/emails, or secrets.
