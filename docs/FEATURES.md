# Feature map

Where each feature lives: page, logic, database, tests and the decisions behind it.
Start here when you need to change something. For the rules that hold today, see
`docs/DECISIONS-SUMMARY.md`; read the matching `DECISIONS.md` entries (`#n`) before
changing behaviour.

**Keep it current.** When you add, move or rename a feature's files, update its entry in
the same PR. `pnpm check:docs` (also run in CI) fails if a path in backticks here no
longer exists.

Paths in the web app are relative to `apps/web/src/`. Every app page also uses
`lib/context.ts` (who is signed in, which couple) and `lib/supabase/server.ts`.

## Contents

- [The user flow](#the-user-flow): setup → programs → rank → compare → conflicts → list
- [Around the flow](#around-the-flow): dashboard, versions, map, activity, account, print
- [Sign-in, invites and couples](#sign-in-invites-and-couples)
- [Public pages](#public-pages): landing, warm-up, guides, legal
- [Admin](#admin)
- [Engine](#engine) (`packages/engine`)
- [Program data](#program-data) (`packages/data`, `nrmp-directory/`)
- [Database](#database) (`supabase/`, `packages/db`)
- [Shared UI](#shared-ui)

## The user flow

### 1. Setup: `/app/setup`
Who you are, your specialty, and inviting your partner. Done once, before the dashboard.
- **UI:** `app/app/setup/page.tsx`, `app/app/setup/forms.tsx`, `app/app/setup/distance-question.tsx` ("Being together": required, also shown by `/app/compare` until answered), `app/app/setup/actions.ts`
- **Logic:** `lib/steps.ts`, `lib/couple-settings.ts`, `lib/distance-answer.ts` (the five answers, and hiding your partner's), `lib/match-year.ts`, `lib/attestation.ts`, `lib/email-tip.ts`
- **Data:** `couples`, `profiles`, `specialties`; RPCs `create_invite`, `revoke_invite`, `record_attestation`, `answer_distance`. Sends the invite email through the `send-invite` edge function.
- **Tests:** `lib/attestation.test.ts`, `lib/distance-answer.test.ts`, `packages/db/test/distance-answers.test.ts`, `packages/db/test/attestation.test.ts`, e2e `couple-flow.spec.ts`
- **Decisions:** #39–40, #56, #58, #130, #148, #177

### 2. My programs: `/app/programs`
Search the NRMP directory, add programs, set your own short names, restore a saved list.
- **UI:** `app/app/programs/programs-view.tsx`, `app/app/programs/add-program-form.tsx`, `app/app/programs/program-details.tsx`, `app/app/programs/program-map.tsx`, `app/app/programs/actions.ts`
- **Logic:** `lib/program-search.ts`, `lib/geocoder.ts`
- **Data:** `programs`, `individual_ranks`, `saved_rank_lists`, `specialties`; RPC `restore_saved_rank_list`
- **Tests:** `lib/program-search.test.ts`, `packages/db/test/saved-lists.test.ts`
- **Decisions:** #63, #84, #109, #115–116, #129

### 3. Rank and tier: `/app/rank`
Each partner drags their programs into order and into Tiers A, B and C.
- **UI:** `app/app/rank/rank-board.tsx`, `app/app/rank/actions.ts`
- **Logic:** `lib/board.ts`
- **Data:** `individual_ranks` (rank uniqueness is deferrable, #47)
- **Tests:** `lib/board.test.ts`
- **Decisions:** #2, #42, #59, #62, #125–126

### 4. This or that: `/app/compare`
"This or that" questions that teach the engine your trade-offs, plus "Make a specific
comparison" (the old Explore page, which now redirects here).
- **UI:** `app/app/compare/compare-view.tsx`, `app/app/compare/question-block.tsx`, `app/app/compare/phone-compare.tsx` (phones), `app/app/compare/how-to-answer.tsx`, `app/app/compare/specific.tsx`, `app/app/compare/program-plate.tsx`, `app/app/compare/actions.ts`, `app/app/explore/page.tsx` (redirect)
- **Logic:** `lib/analysis.ts`, `lib/explore.ts`, `lib/specific.ts`, `lib/pair-view.ts`, `lib/use-analysis.ts` → `lib/engine.worker.ts`
- **Data:** `comparisons`
- **Tests:** `lib/analysis.test.ts`, `lib/explore.test.ts`, `lib/specific.test.ts`, `lib/pair-view.test.ts`
- **Decisions:** #20–24, #65–68, #71, #112, #118, #122–124, #134, #157–158, #165, #181

### 5. Conflicts: `/app/conflicts`
Answers that go in a circle or break a rule, explained in plain language, with ways to resolve them.
- **UI:** `app/app/conflicts/conflicts-view.tsx`, `app/app/conflicts/cycle-ranker.tsx`, `app/app/conflicts/phone-conflicts.tsx` (phones), `app/app/conflicts/actions.ts`
- **Logic:** `lib/analysis.ts`, `lib/cycle-order.ts`; engine `packages/engine/src/conflicts.ts`, `packages/engine/src/text.ts`
- **Data:** `comparisons`, `pins`, `rule_exceptions`
- **Tests:** `lib/cycle-order.test.ts`, `packages/engine/test/engine.test.ts`
- **Decisions:** #5, #9–11, #69, #137–138, #181

### 6. Final list: `/app/list`
The ordered list of pairs: drag to reorder, batch edit, "why is this here?", fees,
"Try an outcome", CSV export and the pre-certification checklist.
- **UI:** `app/app/list/list-view.tsx` (the page: drag and drop, moves, clashes), `app/app/list/list-rows.tsx` (rows, column header, band counts), `app/app/list/list-toolbar.tsx`, `app/app/list/side-cards.tsx` (list settings, fees, checklist, trades), `app/app/list/available-panel.tsx`, `app/app/list/notices.tsx` (held programs, rule clash, over-limit badge), `app/app/list/save-version-button.tsx`, `app/app/list/batch-panel.tsx`, `app/app/list/brackets.tsx`, `app/app/list/simulator.tsx`, `app/app/list/actions.ts`
- **State hooks:** `app/app/list/use-local-list.ts` (unsaved settings and moves shown at once), `app/app/list/use-brackets.ts`, `app/app/list/use-batch-edit.ts`
- **Logic:** `lib/final-list.ts`, `lib/list-order.ts` (the shown order; how far a row can move freely), `lib/list-ties.ts`, `lib/batch-filter.ts`, `lib/csv-export.ts`, `lib/server-list.ts`, `lib/private-tiers.ts` (whose tiers to hide; also used by This or that and Conflicts); engine `packages/engine/src/tidy.ts`, `packages/engine/src/equivalence.ts`, `packages/engine/src/drags.ts`, `packages/engine/src/fees.ts`
- **Data:** `list_versions`, `pins`
- **Tests:** `lib/final-list.test.ts`, `lib/list-order.test.ts`, `lib/list-ties.test.ts`, `lib/batch-filter.test.ts`, `lib/private-tiers.test.ts`, `app/app/list/simulator.test.ts`, `packages/engine/test/list-shape.test.ts`, `packages/engine/test/equivalence.test.ts`, `packages/engine/test/drags.test.ts`
- **Decisions:** #72–76, #80–81, #113–114, #117, #120–121, #136, #168, #184

## Around the flow

### Dashboard: `/app`
Progress through the steps, the open list and its versions, pending invites.
- **UI:** `app/app/page.tsx`, `app/app/dashboard-controls.tsx`, `app/app/dashboard-actions.ts`, `app/app/layout.tsx`
- **Logic:** `lib/steps.ts`, `lib/lists.ts`, `lib/help.ts`
- **Data:** `rank_lists`, `list_versions`, `comparisons`, `individual_ranks`, `rule_exceptions`; RPCs `start_list`, `open_list`, `list_draft_counts`, `my_pending_invites`
- **Tests:** `lib/lists.test.ts`, `lib/help.test.ts`, `packages/db/test/rank-lists.test.ts`
- **Decisions:** #130–132, #169

### Versions: `/app/versions`
Saved, numbered versions (X.Y) of a list; side-by-side diff; restore.
- **UI:** `app/app/versions/page.tsx`, `app/app/versions/version-controls.tsx`, `app/app/versions/actions.ts`
- **Logic:** `lib/versions.ts`, `lib/lists.ts`, `lib/server-list.ts`
- **Data:** `list_versions`, `rank_lists`; RPC `restore_version`
- **Tests:** `lib/versions.test.ts`, `packages/db/test/restore.test.ts`, `packages/db/test/version-count.test.ts`
- **Decisions:** #77–79, #131

### Map: `/app/map`
Every pair on the list as a line between the two programs.
- **UI:** `app/app/map/map-view.tsx`, `app/app/map/pair-map.tsx`
- **Logic:** `lib/list-map.ts`
- **Tests:** e2e `layout.spec.ts` ("map of the whole list…")
- **Decisions:** #60, #93

### Activity: `/app/activity`
What each partner changed, in plain English.
- **UI:** `app/app/activity/page.tsx`, `app/app/activity/relative-time.tsx`
- **Logic:** `lib/activity.ts`
- **Data:** `audit_events`
- **Tests:** `lib/activity.test.ts`
- **Decisions:** #45, #94

### Account: `/app/account`
Appearance (looks), leave the couple, delete the account.
- **UI:** `app/app/account/account-forms.tsx`, `app/app/account/appearance-card.tsx`, `app/app/account/actions.ts`
- **Logic:** `lib/looks.ts`
- **Data:** `couples`; RPCs `leave_couple`, `delete_my_account`
- **Tests:** e2e `zz-leave.spec.ts`
- **Decisions:** #41, #95, #127

### Printable list: `/print/list`
One R3 entry table per partner, for printing or saving as PDF.
- **UI:** `app/print/list/page.tsx`, `app/print/layout.tsx`
- **Logic:** `lib/server-list.ts`, `lib/final-list.ts`, `lib/versions.ts`
- **Tests:** e2e `layout.spec.ts` ("the printable list…")
- **Decisions:** #80

### Feedback button
The floating button on every page, and a "Feedback" link in the footer (on phones the button is off This or that and Conflicts, #182); admins read it at `/admin/feedback`.
- **UI:** `components/feedback-button.tsx`, `app/feedback-actions.ts`
- **Data:** `feedback`
- **Tests:** `packages/db/test/feedback.test.ts`

## Sign-in, invites and couples

Signing in and being in a couple are separate. Invites work like joining a party (#152).

### Sign-in: `/login`, `/auth/*`
Email sign-in with a 6-digit code or a link; Google sign-in is optional.
- **UI:** `app/login/login-form.tsx`, `app/login/actions.ts`, `app/auth/callback/route.ts`, `app/auth/confirm/page.tsx`, `app/auth/signout/route.ts`
- **Logic:** `lib/otp-code.ts`, `lib/sign-in-errors.ts`, `lib/remember-email.ts`, `lib/safe-next.ts`, `lib/email-link.ts`, `lib/beta.ts`
- **Data:** RPC `beta_is_full`. Email templates in `supabase/templates/`.
- **Tests:** `lib/otp-code.test.ts`, `lib/sign-in-errors.test.ts`, `lib/remember-email.test.ts`, `lib/safe-next.test.ts`, `lib/email-link.test.ts`, `lib/beta.test.ts`, `packages/db/test/beta-limit.test.ts`
- **Decisions:** #57, #135, #143–145, #149, #151

### Invites
- **By email link** (`/invite/[token]`, new partners): `app/invite/[token]/page.tsx`, `app/invite/[token]/actions.ts`; RPCs `invite_preview`, `accept_invite`, `decline_invite`; edge function `supabase/functions/join-invite/`
- **Inside the app** (`/app/invite/[id]`, existing accounts): `app/app/invite/[id]/page.tsx`; RPCs `my_pending_invites`, `accept_my_invite`, `decline_my_invite`; banner `components/invite-banner.tsx`
- **Sending:** `supabase/functions/send-invite/` (called from setup); RPCs `create_invite`, `mark_invite_emailed` (service role)
- **Logic:** `lib/invite-leaving.ts`, `lib/invite-messages.ts`, `lib/attestation.ts`
- **Tests:** `lib/invite-leaving.test.ts`, `lib/invite-messages.test.ts`, `packages/db/test/invite-join.test.ts`, `packages/db/test/rls.test.ts`
- **Decisions:** #40, #52, #56, #146, #152–156

## Public pages

- **Landing** (`/`): `app/page.tsx`, `components/landing/`, `lib/merge-animation.ts` (tested in `lib/merge-animation.test.ts`). Instagram videos: `components/landing/reels.tsx`, allowed by the landing-only CSP in `apps/web/next.config.ts`. Decisions #97, #141–142, #175.
- **Theme warm-up** (`/warmup`): `app/warmup/warmup-flow.tsx` (steps and saved progress), `app/warmup/warmup-rank.tsx` (rank fonts and colors), `app/warmup/warmup-compare.tsx` (this or that), `app/warmup/warmup-themes.tsx` (the ordered themes), `lib/warmup.ts` (tested in `lib/warmup.test.ts`). Decision #140.
- **Guides** (`/guides`, `/guides/[slug]`): content in `content/guides.ts`, rendering in `lib/guide-html.ts` (tested in `lib/guides.test.ts`). In-app help panel: `components/help-panel.tsx`, `lib/help.ts`. Decision #133.
- **Privacy and terms**: `app/privacy/page.tsx`, `app/terms/page.tsx`, content in `content/legal.ts`.
- **Branding** (name, colours, links): `brand.ts`. Decision #55.

## Admin

Admins are marked by `profiles.is_admin`; everyone else gets a 404 (`lib/admin.ts`, #85).
- **Review queue** (`/admin`): `app/admin/review-queue.tsx`, `app/admin/actions.ts`, `lib/admin-review.ts`; RPCs `program_duplicates`, `merge_programs`. Decisions #33–34, #86–89.
- **CSV import** (`/admin/import`): `app/admin/import/import-view.tsx`; RPC `import_programs`. Decision #90.
- **Feedback** (`/admin/feedback`): `app/admin/feedback/page.tsx`, `app/admin/feedback/row-actions.tsx`.
- **Tests:** `lib/admin-review.test.ts`, `packages/db/test/program-admin.test.ts`, e2e `program-admin.spec.ts`

## Engine

Pure TypeScript in `packages/engine/src/`, no I/O. In the browser it runs in a Web
Worker (`apps/web/src/lib/engine.worker.ts`, #65). Try it with `pnpm engine:cli`.

| Module | What it does | Decisions |
|---|---|---|
| `types.ts`, `index.ts` | Input/output types; `runEngine(input)` entry point | #25 |
| `candidates.ts`, `geo.ts` | Every possible pair and the distance between its programs | #3, #13, #44 |
| `graph.ts`, `closure.ts` | Hard layer: dominance and No Match rules as a graph; what the rules already order | #2, #4, #11–12, #176 |
| `scoring.ts`, `features.ts` | Soft layer: pair scores from the model parameters | #6–7, #16 |
| `learning.ts`, `posterior.ts`, `rng.ts` | Learning trade-offs from answers (Bayesian, seeded) | #17–18, #22, #26 |
| `answers.ts` | Which answers count | #8–9, #118 |
| `questions.ts` | Which "this or that" question to ask next | #20–21, #23–24, #112, #165 |
| `stopping.ts` | List confidence and when to stop | #165, #173 |
| `conflicts.ts`, `text.ts` | Finding circles and rule breaks; plain-language explanations | #9–10, #15 |
| `rank.ts` | Producing the list and explaining each position | #10, #19 |
| `tidy.ts`, `equivalence.ts` | Readable list order that matches the same way; rows that can't matter | #117, #120 |
| `drags.ts` | Which drags are rules: not those that can't change the match; a newer drag replaces older ones | #172 |
| `rules.ts`, `fees.ts`, `defaults.ts` | NRMP numbers (limits, fees) and every tunable default | #1, #14, #76 |

**Tests:** `packages/engine/test/` (`engine.test.ts`, `learning.test.ts`, `list-shape.test.ts`, `equivalence.test.ts`, `answers-and-spacing.test.ts`, `question-choice.test.ts`, `drags.test.ts`, `distance-level.test.ts`). Benchmarks in `packages/engine/src/bench/`: `packages/engine/src/bench/run.ts` (learning), `packages/engine/src/bench/window.ts` (question choice and window), `packages/engine/src/bench/stopping.ts` (stopping rules compared), `packages/engine/src/bench/distance.ts` (with and without distance, and starting levels), `packages/engine/src/bench/scale.ts` (speed), `packages/engine/src/bench/fuzz.ts` (the engine's promises).

## Program data

Builds `supabase/seed/programs.sql` from the NRMP directory. Never edit that file by hand (#37).
- **Source:** `nrmp-directory/`
- **Pipeline:** `packages/data/src/pipeline.ts`, `packages/data/src/nrmp-directory.ts`, `packages/data/src/geocode.ts`, `packages/data/src/cbsa.ts`, `packages/data/src/short-name.ts`, `packages/data/src/seed.ts`; CLI in `packages/data/src/cli/`
- **Tests:** `packages/data/test/`
- **Docs:** `docs/data-sources.md`
- **Decisions:** #28–37, #91, #100–111

## Database

- **Migrations:** `supabase/migrations/`. Never edit one that is on `main`; add a new one
  with the next number. `pnpm check:migrations` enforces this. Then regenerate
  `packages/db/src/supabase.types.ts`; friendly names are in `packages/db/src/database.types.ts`.
- **Engine input from database rows:** `packages/db/src/engine-input.ts` (tested in `packages/db/test/engine-input.test.ts`)
- **Live sync:** `packages/db/src/realtime.ts`, `components/live.tsx` (#46, #61)
- **Row-level security:** `supabase/migrations/20261120000002_security.sql`, tested in `packages/db/test/rls.test.ts`
- **Database tests:** `packages/db/test/` against a real Postgres + PostGIS (`pnpm test:db`; skipped by `pnpm test` when there's no database).
- **Seeds:** `supabase/seed/`; **edge functions:** `supabase/functions/`
- **Deploying:** `docs/deploy.md`. **Decisions:** #38–52, #111

## Shared UI

- **Pairs** (one component, four sizes): `components/pair.tsx`, `lib/pair-view.ts` (#128). The phone-size card you tap to pick, and its "Show maps and full names" switch: `components/pair-compact.tsx`, `lib/use-pair-details.ts` (#180)
- **Proximity colours:** `components/proximity.tsx` (#75)
- **App shell and progress rail:** `components/app-shell.tsx`, `components/progress-rail.tsx`
- **Logo and browser icon:** `components/logo.tsx`; `app/icon.svg`, `app/favicon.ico`, `app/apple-icon.png` (the last two are drawn from the SVG by `apps/web/scripts/make-icons.mjs`) (#167)
- **Primitives:** `components/ui/` (`Select` tested in `components/ui/field.test.ts`, #183)
- **Looks (fonts and palettes), theme toggle:** `lib/looks.ts`, `lib/use-saved-look.ts`, `components/theme-toggle.tsx`, `components/look-preview.tsx`
- **Browser-only values** (after hydration, a ticking clock): `lib/use-hydrated.ts` (tested in `lib/use-hydrated.test.ts`) (#164); phone-width layouts: `lib/use-is-phone.ts` (#181)
- **Accessibility and phone layout:** e2e `layout-a11y.spec.ts`, `layout.spec.ts` (#96)
