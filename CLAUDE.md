# Pairwise — guide for Claude

NRMP Couples Match rank-list planner. pnpm monorepo, Next.js + Supabase, deployed on Vercel.
Read `README.md` for what the product does and `DECISIONS.md` for why things are the way they are.

## Layout
- `packages/engine` — ranking engine (dominance rules, scoring, Bayesian learning from
  "this or that" answers, conflict detection). Pure TS, heavily tested. CLI: `pnpm engine:cli`.
- `packages/data` — program data pipeline (NRMP directory import, geocoding, CBSA, short names).
- `packages/db` — generated Supabase types (`database.types.ts`) and engine-input mapping.
- `apps/web` — Next.js app (App Router). Routes in `src/app/app/*` follow the user flow:
  setup → programs → rank → compare → conflicts → list → versions/map. Logic in `src/lib`.
- `supabase/` — migrations (`YYYYMMDDNNNNNN_name.sql`, numbered sequentially), seed, edge
  function `send-invite`, SQL tests.
- `nrmp-directory/` — source NRMP Main Match program list and parser.

## Commands (repo root)
```bash
pnpm install
pnpm test                          # all packages
pnpm typecheck
pnpm --filter @pairwise/web dev    # localhost:3000, reads apps/web/.env.local
pnpm --filter @pairwise/web e2e    # Playwright two-partner flow
```

## Conventions
- **Next.js 16 has breaking changes** — read `apps/web/AGENTS.md` before touching web code.
- All branding lives in `apps/web/src/brand.ts`.
- Strict CSP: no third-party scripts (that's why donations are a plain link).
- Every non-obvious choice gets a numbered entry at the bottom of `DECISIONS.md`.
- New schema change = new migration file; never edit an applied migration. Regenerate
  `packages/db/src/database.types.ts` afterwards.
- README and UI copy are plain language, short sentences, written for applicants.
- Add or update tests with every engine/lib change; run `pnpm test` and `pnpm typecheck`
  before committing.

## Branches
- `main` is the source of truth. Branch from `main`, merge back by PR.
- `main` is also the GitHub default branch.

## Privacy
This repo is public. Never commit user data, feedback containing names/emails, or secrets.
