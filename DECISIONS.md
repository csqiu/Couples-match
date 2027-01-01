# Decisions

These are choices made where the spec was silent or ambiguous. In each case the simpler
option was taken. Newest phases are at the bottom.

**Start with [`docs/DECISIONS-SUMMARY.md`](docs/DECISIONS-SUMMARY.md)**: what holds today,
linked to the entries below. Later entries often change earlier ones; entries marked
*(Replaced …)* no longer hold.

## Phase 1: Engine core

1. **NRMP values are unverified.** nrmp.org couldn't be reached from the build
   environment, so every value in `packages/engine/src/rules.ts` comes from the spec as
   written. `NRMP_RULES.lastVerified` is `null` until someone checks them by hand.
   Details to confirm:
   - Whether the length-of-list fee exists in the current year, and whether it is charged
     per partner (the engine assumes per partner).
   - Whether "20 unique codes" includes the No Match code.
2. **Tiers outrank ranks.** If a partner's list puts a Tier B program above a Tier A one,
   the engine orders by tier first and by rank within the tier. The UI's tier zones
   should make this impossible anyway.
3. **Unknown distance counts as Apart.** A program without coordinates is treated as
   Apart from everything, unless it shares a CBSA with the other program. A missing
   geocode therefore never makes a pair look closer than it is.
4. **No Match pairs and dominance.** A No Match pair has no distance penalty in the score,
   so for the dominance rule it sits at the "Together" level. For example,
   (MGH, Boston Children's) dominates (MGH, No Match), but (MGH, far-away program) does
   not. The separate No-Match-at-bottom rule is what pushes No Match pairs down.
5. *(Replaced by #125–#126 and #176; see docs/DECISIONS-SUMMARY.md.)* **Tier A collisions.** The collision exists when both partners' Tier A rules are hard
   and both have Tier A programs and non-A programs. In that case the contested edges are
   dropped from the graph. Those edges are (P1 gets A, P2 doesn't) vs. (P2 gets A, P1
   doesn't).
   - Until the couple answers, the engine shows one `tier_a_collision` conflict instead of
     dozens of cycles.
   - "Partner 1" or "Partner 2" restores that partner's edges.
   - "Case by case" leaves those orderings to scores and comparisons.
6. *(Removed by #176.)* **"Strong" Tier A mode** adds a score bonus of 3.0 (`TIER_A_STRONG_BONUS` in
   `defaults.ts`). Under the default model the widest gap between two matched pairs is
   2.4, so the bonus is larger than that gap. Once the model is fitted, the bonus can be
   outweighed, which is what makes "strong" softer than "hard".
7. **`scorePairs` takes the couple's settings** as an optional third argument. The pair
   score depends on the balance slider `w` and on strong-mode bonuses, and neither is
   part of the posterior.
8. **Pins come only from the `pins` input** (but see #118: every counted answer is now also an edge). Locked comparisons don't create edges by
   themselves; the app writes a pin when "I'm certain" is on (spec 5.6). This avoids
   counting the same assertion twice.
9. **Disagreements.** A question is a disagreement when two different people's latest
   answers to it pick different winners and no answer is marked `bothAgreed`. If only
   one partner has answered so far, that answer counts.
10. **Cycles don't stop the list from being shown.** While a cycle is unresolved, the
    edges inside it are ignored when ordering (the list is flagged `hasCycles`), so the
    couple still sees a list.
11. **Breaking a rule link can take more than one step.** Dominance edges are stored
    transitively reduced, as the spec asks. So "A above C" can hold through more than
    one in-between pair. Breaking one link can reveal the next cycle, which the couple
    resolves the same way. In tests this takes at most two steps.
12. *(Tier A part removed by #176.)* **Hub nodes for complete rules.** "Every Tier A pair above every non-A pair" and
    "every matched pair above every No Match pair" go through a hidden hub node
    (top → hub → bottom) instead of thousands of separate edges.
    - This cut a full rebuild of 323 pairs from ~33 ms to ~3–5 ms.
    - Explanations and cycles still report pair-to-pair links, each carrying every
      reason between the two pairs.
13. **Pair ids** are `programA|programB`, with `NO_MATCH` as the sentinel program id.
    The database sentinel rows (codes 999999999 and 888888888) map to this.
14. **NRMP code format check** is `^[0-9]{7}[A-Z0-9][0-9]$` (9 characters). It checks
    format only, as the spec asks.
15. **Inversion report.** For each row, the engine reports the best-ranked program that
    partner gives up until further down the list, and why: the pair is closer, and/or the
    other partner gets a better program. The spec said the reason is "always a distance
    band", but it can also be the partner's program.

## Phase 2: Learning

16. **The score is linear in 12 parameters.** The score is S = θ·φ(pair) + bonus, where
    θ packs the tier values, within-tier spreads, three distance penalties and v_NM
    (`features.ts`). This makes several things cheap:
    - Posterior means and SDs of every score come straight from θ's mean and covariance
      (`scorePairs` no longer loops over particles).
    - Each answer reduces to one 12-number difference vector.
17. **The prior is built so the model's own assumptions always hold.** Particles live in
    an unconstrained latent space, z ~ N(0, I) (`learning.ts`). The transform to
    parameters guarantees, for every particle:
    - every Tier A program beats every Tier B one, and every Tier B beats every Tier C;
    - 0 ≤ pen(commutable) ≤ pen(drivable) ≤ pen(apart);
    - v_NM sits below every Tier C value.

    z = 0 is exactly the default parameters. Widths are in `defaults.ts` (`PRIOR_LOG_SD`).
18. **Resample-move.** Reweighting and resampling alone collapse to a handful of distinct
    particles after a few dozen answers. So after each resample, every particle takes 3
    Metropolis steps against all answers so far. This is a standard addition to the
    spec's particle filter, and it keeps the posterior diverse.
19. **Ties** use the likelihood 4·σ(βd)·σ(−βd), which is highest when the two scores are
    equal. β = 6 (`BT_BETA`).
20. **Question uncertainty uses P(the order is right), not the answer prediction.** The
    spec says "uncertainty = 1 − |2p − 1| using the posterior predictive p". If p
    includes answer noise, two pairs the model is *confident are about equal* look
    maximally uncertain, and asking about them teaches nothing. Using p = P(θ ranks left
    above right) instead raised the benchmark (12 couples):
    - mean τ after 40 questions: 0.931 → 0.952 (later 0.962, with change 22);
    - couples where active beat random: 8/12 → 10/12.

    The predictive probability is still returned as `pLeft` for display.
21. **Impact** is the number of list positions between the two pairs (the rows that would
    move if their order flipped). Positions past 100 count ¼, because the stopping rule
    and the couple's attention are on the top 100.
22. **Calibration.** There are 5 opening questions (`CALIBRATION_QUESTIONS`), built from
    templates:
    - (Apart vs. Together), (Drivable vs. Together), (Commutable vs. Together),
      (Apart vs. Commutable), (Apart vs. Drivable). In each, the farther pair is better
      for at least one partner.
    - One "partner 1 does better vs. partner 2 does better" question at the same
      distance.

    For each template the engine picks the most uncertain open question in the top 30
    rows, widening to 60 and then 100 only if needed. Searching near the top first
    improved results:
    - mean τ: 0.952 → 0.962;
    - active beat random: 10/12 → 11/12.

    *Partly replaced by #165:* calibration questions come only from easy comparisons, so
    the "partner 1 does better vs. partner 2 does better" template is no longer asked.
    The rest holds.
23. **The question pool** is pairs within 20 positions in the current *full* order (not
    just the truncated list) that the hard rules don't already order and that haven't
    been asked. The random baseline draws from the same pool, so the benchmark isolates
    the *choice* of question.

    *Partly replaced by #165:* easy comparisons from this pool are asked first, and a
    question that sets the partners at odds is swapped for a simpler one that may sit
    outside the 20 rows. The window itself is still 20.
24. **`nextQuestions(list, posterior, k, opts)`** takes the ranked list instead of
    `(pairs, graph, …)`. It needs the current positions, and the list already carries
    the graph and pairs. `fitModel(prior, comparisons, ctx)` takes the candidate pairs
    and settings in `ctx`, because answers refer to pairs by id.
25. **`runEngine(input)` fits from the prior** using `input.seed` when no posterior is
    passed. A saved version is therefore reproduced exactly by re-running its
    inputs_snapshot.
26. **Fitting cost.** Fitting 40 answers takes about 170 ms with 2,000 particles. That is
    fine after each answer, but in the web app it should run in a Web Worker so typing
    and dragging never stall. Ranking, conflicts and question selection stay well inside
    their budgets (about 8 ms and 5 ms for 323 pairs).
27. **Simulated couples for the benchmark** (`src/bench/simulate.ts`):
    - 15 programs each, spread over 6 of 9 metros;
    - 1–3 Tier A programs and 5–8 Tier B; the rest are Tier C;
    - both Tier A rules hard, with the couple choosing "case by case" when Tier A
      programs collide;
    - hidden parameters drawn from the prior.

    Their true list is the engine's own output given the true parameters. They answer by
    comparing true scores, and 10% of answers are flipped.

## Phase 3: Program data (research deferred)

28. **The data-source research step was skipped, at the owner's request.**
    `docs/data-sources.md` lists what it must answer. Until then, the pipeline only takes
    hand-assembled CSV files and never fetches program lists itself. The sites involved
    (acgme.org, FREIDA, nrmp.org) are blocked from the build environment anyway.
29. *(Replaced by #83 and #100–#106; see docs/DECISIONS-SUMMARY.md.)* **The seed is entered by hand and unverified.**
    - It has 57 real programs (IM, Peds, General Surgery, EM, Psychiatry) at 30 teaching
      hospitals in the six required metros.
    - Coordinates are approximations of each primary teaching hospital, entered from
      memory, because the Census geocoder and Nominatim are blocked here. Every row has
      `geocodeSource: 'manual'`, confidence 0.75 and `verified: false`.
    - `pnpm --filter @pairwise/data geocode:seed` re-geocodes every row and reports drift
      once the network allows it. `--write` updates the rows.
    - CBSA codes and names follow the 2023 OMB delineations and are also unverified.
    - Program names follow ACGME-style sponsor naming, but they are not copied from ACGME
      and have no ACGME IDs or NRMP codes.
30. **Program ids are readable strings**, e.g. `seed-mgh-internal-medicine`, and imports
    use `acgme-<id>` when a source provides ACGME IDs. Ids stay stable across
    re-imports. Phase 4's `programs.id` should therefore be `text`, not `uuid`.
31. **Two extra columns:** `geocode_confidence` and `geocode_source`. The spec asks us to
    "store geocode confidence", and these drive the review queue.
32. **Geocoding.** The geocoders are tried in order:
    - US Census first. One match gives confidence 0.95; several matches give 0.7.
    - Nominatim as a fallback. A hospital or building hit gives 0.85, any other hit
      0.6, and a city centroid 0.3.

    Below 0.8 a program goes to review (`GEOCODE_REVIEW_THRESHOLD`). Nominatim is called
    at most once every 1.1 s, with a generic User-Agent. Every answer is cached,
    including "not found", in `.cache/geocode.json`, which is git-ignored.
33. **Review queue reasons:** `no_geocode`, `low_confidence`, `possible_duplicate` and
    `outside_cbsa`.
    - A possible duplicate is a program with the same id, or with the same specialty,
      the same institution name and within 1 mile of an existing one. It is held back
      from the import instead of being added twice.
    - Specialties outside the NRMP (Urology, Ophthalmology) and unknown spellings are
      rejected rather than guessed.
34. **Who is "verified".** A cleanly imported row (confident geocode, no flags) is
    marked verified. Seed rows (manual coordinates) and user-added programs are not:
    user-added programs stay private to the couple until an admin approves them.
35. **The CBSA lookup has two versions.** Phase 4 will use PostGIS in the database. A
    TypeScript point-in-polygon version over the Census boundary GeoJSON lets imports be
    checked offline and in tests. Boundary files aren't committed (they are large); the
    import takes `--cbsa <file>`.
36. **SMS fellowship match names are an illustrative subset and unverified.** The list
    puts medicine and pediatric fellowships under "Medicine and Pediatric Specialties".
    The full fellowship list should come from the approved data source.
37. **`supabase/seed/programs.sql` is generated** by `pnpm --filter @pairwise/data seed:sql`.
    It inserts the No Match sentinels (codes 999999999 and 888888888) and the seed
    programs, with `geom` as a PostGIS geography point. It targets the Phase 4 schema.

## Phase 4: Backend

38. *(Replaced by #50; see docs/DECISIONS-SUMMARY.md.)* **No Supabase project yet.** Creating one could cost money, and the spec says to ask
    first. Everything was therefore built as standard Supabase migrations
    (`supabase/migrations`) and tested against a plain local Postgres 16 + PostGIS.
    - `supabase/tests/supabase-shim.sql` supplies the bits of Supabase the migrations
      rely on: the anon, authenticated and service roles, `auth.users`, `auth.uid()`
      read from the request's JWT claims (the same mechanism PostgREST uses), and the
      `supabase_realtime` publication.
    - Every statement in the shim is guarded, so on real Supabase it does nothing.
    - The tests switch to the `authenticated` role with a given user's claims, so row
      level security is exercised exactly as it would be from the app.
39. **Couple membership.** It lives in `couples.partner_a` and `partner_b`, as in the
    spec, with a status of `pending`, `active` or `dissolved`.
    - "One active couple per match year" is a trigger with an advisory lock.
    - Partner A can start building their list while the invite is pending.
    - Members can change a couple's `settings` only. Partners, status and match change
      only through security-definer functions; column-level grants enforce this.
40. **Invites.**
    - Tokens are 32 random bytes, stored only as a SHA-256 hash.
    - `create_invite` returns the token once. The `send-invite` Edge Function calls it
      *as the user* and puts the token only in the email, so the browser never sees it.
    - Resending creates a new link and revokes the old one. There is one open invite at
      a time.
    - `accept_invite` requires the signed-in email to match the invite, checks expiry and
      single use, and refuses partners in different matches (the `specialties` table
      maps each specialty to its match).
    - `invite_preview(token)` lets the landing page show who invited you before you sign
      in.
41. **Leaving and deletion.**
    - `leave_couple` dissolves the couple. Former members can still read it but not
      change it.
    - A daily job (`pg_cron` on hosted Supabase) deletes couples dissolved more than 30
      days ago.
    - `delete_my_account` deletes the auth user. This cascades to their profile and rank
      list. Their past answers and versions stay with the couple, with the author shown
      as unknown. The couple is dissolved, or deleted outright if nobody is left.
42. **"Private tiers" hides tiers in the UI only.** The spec says the partner's tiers are
    still *used by the engine*, which runs in the browser. Both partners' rows are
    therefore readable by both, and the app hides the partner's tiers when
    `settings.privacy = 'private_tiers'`. True secrecy would need the engine to run
    server-side.
43. **Programs store `lat`/`lon`, and `geom` is generated from them.** The client reads
    and writes plain numbers, and PostGIS still gets a geography column for distances
    and metro lookup. Program CBSAs are assigned by a trigger once `cbsa_boundaries` is
    loaded; until then the given code is kept.
44. **Distances.** The spec asks for a "materialized helper", but a materialized view
    can't carry row-level security. `couple_pair_distances` is therefore a normal
    `security_invoker` view, plus `pair_distance_mi(a, b)`. The engine also computes
    distances itself from the coordinates, so the client never depends on the view.
45. **Activity feed.** Statement-level triggers write one `audit_events` row per change
    per couple, e.g. "individual_ranks.update, count 12" for a drag-and-drop, plus
    settings and status changes. Users can read the feed but never write it.
46. **Live sync.**
    - The eight shared tables are in the `supabase_realtime` publication, with full row
      images so deletes still carry `couple_id`.
    - Presence uses a private channel per couple, `couple:<id>`. A policy on
      `realtime.messages` admits only members; it is created only where Supabase
      Realtime exists.
    - `packages/db/src/realtime.ts` wraps both for the app, with last-write-wins rank
      edits (the undo toast is UI, Phase 5).
47. **The rank-uniqueness constraint is deferrable,** so a drag-and-drop reorder can
    rewrite many ranks in one statement.
48. *(Out of date: types are now generated into `supabase.types.ts`; see docs/DECISIONS-SUMMARY.md.)* **Database types (`packages/db/src/database.types.ts`) are hand-written** in the shape
    `supabase gen types` produces. Regenerate them once a project exists.
49. *(Replaced by #50; see docs/DECISIONS-SUMMARY.md.)* **Two pieces are not tested here:**
    - The `send-invite` Edge Function: no Deno or email service in this environment.
    - The `realtime.messages` policy: no Supabase Realtime here.

    Both should be checked on a real Supabase project, local or hosted.
50. **Deployed to a hosted Supabase project.** It is `pairwise`, ref
    `julbfusuwcjptyobguxm`, on the free plan in us-east-1, in the existing "Infinite
    Games" organization, chosen by the owner. Migrations 1–4 applied unchanged and the
    seeds loaded.
    - The two pieces that couldn't be tested locally exist and are wired up: the
      `realtime.messages` channel policy, and the `pg_cron` purge job (04:17 UTC daily).
51. **Migration 5 (hardening) fixes what Supabase's advisors flagged:**
    - The trigger helpers were executable over `/rest/v1/rpc`, because Postgres grants
      EXECUTE to PUBLIC on functions created after a blanket revoke. They are now
      revoked, and the schema's default privileges no longer grant EXECUTE.
    - `protect_list_version` was missing a pinned search_path.
    - Eleven foreign keys lacked indexes.

    The remaining advisor warnings are the intended API: nine invite and membership
    functions for signed-in users, and `invite_preview` for signed-out visitors (the
    token is the secret). A new test locks in exactly that list.
52. **`send-invite` checks its email settings first.** If `RESEND_API_KEY`,
    `INVITE_FROM_EMAIL` or `APP_URL` is missing, it returns 503 `email_not_configured`
    *before* creating an invite, rather than creating one and revoking it. It is
    deployed (JWT required) and compiles on Supabase's runtime. It is still untested
    end to end, because no email key exists yet.

## Phase 5: Web app (steps 1–3)

53. **Next.js 16 (App Router) with Tailwind 4.** Pages read data in server components;
    writes go through server actions, as the spec asks. Two things are new in Next 16:
    session refresh lives in `src/proxy.ts` (middleware was renamed), and Turbopack is
    the default bundler.
    - Turbopack can't map `./x.js` imports to `x.ts` files, so the packages now import
      their siblings without an extension. TypeScript, Vitest, tsx and Next all accept
      that.
54. **shadcn/ui-style components, written by hand.** The shadcn generator's site is
    blocked from the build environment. `src/components/ui/` follows the same pattern:
    Tailwind with `class-variance-authority`, no Radix needed so far.
    - Colors are CSS variables, with light, dark and system modes; the toggle is stored
      in localStorage.
    - One accent color (teal), and touch targets of at least 44px.
55. **Branding is in one file, `src/brand.ts`** (name, tagline, description, support
    email).
56. *(Replaced by #152; see docs/DECISIONS-SUMMARY.md.)* **Invite fallback while email isn't set up.** Partner A first tries the
    `send-invite` Edge Function. If it replies `email_not_configured`, the server creates
    the invite itself and shows partner A a copyable link to send.
    - The link still works only once, only for the invited email, and only for 7 days.
      The email-match check at accept time is what protects it.
    - Once email is configured, the token goes only into the email again.
57. *(Partly replaced: users sign in by email only (#135, #145, #151); see docs/DECISIONS-SUMMARY.md.)* **Dev-only password sign-in.** It is used by automated tests and is enabled only
    when `PAIRWISE_DEV_LOGIN=1` *and* `NODE_ENV` isn't production.
    - The two test accounts were created directly in `auth.users` with a random password
      kept in the git-ignored `apps/web/.env.local`.
    - Real users only get magic links or Google.
58. **The match year rolls over in April.** From April on, people are preparing for
    next year's March Match; setup offers that year and the one after.
59. **Rank and tier board.** It uses dnd-kit with three sortable lists. Saving rewrites
    the whole list in one statement (ranks 1..n: Tier A, then B, then C), relying on the
    deferrable unique constraint. Last write wins, and every move offers **Undo**.
    - Keyboard dragging needed a custom coordinate getter, because dnd-kit's default
      handles only a single list. ↑/↓ jump to the nearest row or empty tier box.
      Non-empty tier boxes aren't drop targets; otherwise ↑ from a tier's first row
      would land on its own box.
    - A keyboard move into another tier lands at the edge of that tier: the end of the
      tier above, or the start of the tier below. Pointer drags drop where released.
    - Each row also has a tier menu, up and down arrows, an acceptable switch, an NRMP
      code field (format-checked, saved per couple, confirmed with a toast) and remove.
    - The drag context has a stable `id` (`useId`), so its accessibility ids match
      between server and client rendering.
60. **Map.** MapLibre GL 6 with OpenFreeMap tiles (positron and dark styles, no API key).
    - My programs are filled teal dots; my partner's are rings, with a toggle to hide
      them.
    - MapLibre 6's worker can't be located by the bundler, so
      `scripts/copy-maplibre-worker.mjs` copies it to `public/maplibre/` before dev and
      build.
61. **Live sync** uses the Phase 4 helper: Postgres Changes trigger a debounced
    `router.refresh()`, and presence shows "<partner> is ranking/answering…". Both were
    verified live, including the private-channel access policy, which only real
    Supabase could test.
62. **"Private tiers" is a UI promise, as noted in decision 42.** The programs page shows
    the partner's programs but never their tiers. Phase 5 shows only my own tiers
    anyway.
63. *(Done in #84; see docs/DECISIONS-SUMMARY.md.)* **User-added programs ("Add a program not listed") are in Phase 8**, as the spec's
    build plan says. Phase 5 searches the shared program list only.
64. **End-to-end test** (`apps/web/e2e/couple-flow.spec.ts`). It drives two browsers
    against the real Supabase project.
    - It checks setup, invite, accept, search and add, the map pins, the tier menu,
      arrows, acceptable switch, code validation, keyboard drag across tiers, that
      everything is still there after a reload, presence, and live sync.
    - It also asserts no browser errors, and no sideways scrolling at 390px on every app
      page.
    - Running it in this sandbox needs `NODE_USE_ENV_PROXY=1`, because Node's fetch
      ignores HTTPS_PROXY. The Playwright config routes the browser through `HTTPS_PROXY`
      when it is set.

## Phase 6: Comparisons and conflicts

65. **The engine runs in the browser, in a Web Worker** (`src/lib/engine.worker.ts`),
    as the spec intends.
    - The server loads the couple's rows through RLS (`loadCoupleBundle`). The worker
      builds the engine input, fits the model, and returns the next question, list
      confidence and conflicts (`src/lib/analysis.ts`, which is pure and unit-tested).
    - If Web Workers aren't available, it runs on the main thread instead.
66. **Answers appear immediately** and save in the background. A "Saving… / All
    answers saved" status shows when it's safe to leave; leaving mid-save can lose the
    answer, which the e2e test caught. "Undo last" deletes the saved answer and its pin.
67. *(Replaced by #124; see docs/DECISIONS-SUMMARY.md.)* **"I'm certain"** saves the answer as `locked` and adds a pin (`source =
    comparison`). Breaking that pin in a cycle deletes the pin and unlocks the answer,
    which stays as a soft answer.
68. **Answering together vs. separately.**
    - Together: one answer counts for both partners (`both_agreed = true`).
    - Separately: each answer is the person's own. Each partner is first asked the
      questions the other answered and they haven't, so answers can be compared. A
      different answer becomes a disagreement, which doesn't count until it is settled
      on the conflicts page (an agreed answer is added).
    - In separate mode a lone answer counts until the other partner answers differently
      (decision 9).
69. *(Partly replaced: the Tier A priority choice is gone (#125–#126); see docs/DECISIONS-SUMMARY.md.)* **Conflict actions:**
    - *Cycle:* tap one statement to drop it. A pin is deleted; an automatic or rule link
      gets a `rule_exceptions` row scoped to those two pairs.
    - *Tier A collision:* "<Partner 1> / <Partner 2> gets priority" or "Decide case by
      case", stored as `settings.tierAPriority`.
    - *Surprising answer ("Still true?"):* "Yes" locks it and adds a pin, and it is never
      flagged again. The engine now skips locked answers. "Actually, the other one"
      flips it; "Remove" deletes it. Answers are never removed automatically.
70. **Mini-maps** are small, non-interactive MapLibre maps, one per pair card. They are
    updated in place between questions rather than recreated, so the browser doesn't run
    out of map (WebGL) contexts.
71. **The "Compare" step shows as done after 5 answers**, i.e. once the calibration
    questions are answered. The conflicts step has no checkmark, because whether it's
    clear depends on the engine run in the browser.

## Phase 7: Final list, versions, export

72. **The final list is the engine's full order** (up to 300 pairs), computed in the
    Web Worker (`src/lib/final-list.ts`). The couple's chosen length shows the first
    *n*.
    - The length slider updates the fee estimate and checklist instantly in the
      browser, and saves `settings.listLength` after a short pause.
    - "Why is this here?" explains each row relative to the row above it: either the
      chain of rules and answers, or "fits your answers better" with the two scores.
73. **Up to 300 rows, not a virtualized table.** The spec asks for virtualization, but
    300 rows render quickly without it, and drag-and-drop, keyboard navigation and
    find-in-page keep working. CSS `content-visibility` was tried; it was removed
    because rows of different heights on phones jumped and left blank gaps.
74. *(Partly replaced by #136; see docs/DECISIONS-SUMMARY.md.)* **Drag to reorder.** Dropping a row above (or below) another asks the engine
    (`proposeMove`):
    - If allowed, it saves a `manual_drag` pin, with Undo.
    - If blocked, it shows the blocking reasons in plain English with **Override with
      an exception** (each blocking link is broken as in Phase 6, then the pin is saved)
      or **Cancel**.
75. **Proximity styling** lives in one place (`src/components/proximity.tsx`). It is used
    by the final list, the comparison cards, the conflicts page and the version diff.
    Each band has a tint (or dashed border), a text badge and an icon; color is never
    the only signal.
76. **Fees** are computed from `rules.ts` for whatever length is chosen (`feesFor`):
    unique program codes per partner (No Match counts), extra-rank fee, length fee,
    couples fee, and a warning when cutting a few pairs drops a fee tier. All are
    labelled as unverified estimates; base registration fees aren't included.
77. **Saving a version runs the engine on the server** (a server action using the same
    `computeFinalList` code), not in the browser. What's frozen therefore can't be
    affected by a stale browser tab. The spec suggests an Edge Function; a server
    action runs the identical TypeScript without a Deno port.
    - It stores `inputs_snapshot` (the exact engine input), `engine_version`, and the
      ordered rows with names and NRMP codes.
    - The browser sends the length currently shown, and exactly that is frozen. The
      slider saves after a short pause, and an e2e run caught a version saved before
      the slider's value landed.
78. **Restore** uses a security-definer function (`restore_version`, migration 6),
    because it rewrites *both* partners' lists, which row level security doesn't let
    one partner do.
    - The app first saves the current list as a version ("Before restoring …"), so
      restoring never loses work.
    - It restores lists, answers (locked state included), pins, exclusions, exceptions
      and engine settings. App-only settings such as privacy are kept.
79. **Version diff** compares any two versions, or a version against the current list.
    Rows are shown in the newer order, marked moved up or down (old → new rank), added,
    or removed.
80. **Export.**
    - **CSV:** rank, each partner's program and NRMP code, distance and band, downloaded
      in the browser.
    - **PDF:** a printable page (`/print/list`, optionally `?version=`) the browser
      saves as PDF. It has one table per partner, because each partner types their own
      list into R3, then both side by side, plus the checklist and fee estimate. Using
      the browser's print-to-PDF avoids a PDF library and keeps text selectable; the
      e2e test renders it to a real PDF.
81. **The pre-certification checklist** checks: equal lengths (always true for a pair
    list), NRMP codes present for every program per partner (naming the missing ones),
    No Match pairs at the bottom, and no unresolved conflicts.
82. *(Done in #93–#95; see docs/DECISIONS-SUMMARY.md.)* **Not in Phase 7:** the whole-list map view, activity feed and account page that the
    spec lists under "other screens". They aren't in the Phase 7 plan; they belong to
    Phase 9 polish.

## Phase 8: Admin review, user-added programs, import

83. **Seed locations checked.** With the Census and OpenStreetMap geocoders allowed,
    `geocode:seed` placed all 57 hand-entered seed programs within 0.26 miles of where I
    had put them. 53 now use the geocoder's point; the 4 Stanford programs keep the
    hand-entered point, because OpenStreetMap was only 60% sure. They still need an
    admin to approve them.
84. **"Add a program not listed"** sits under the program search.
    - The address is looked up on save (Census, then OpenStreetMap, cached for each
      server process).
    - If an already-listed program in the same specialty is within a mile, the couple
      is asked "Is it one of these?" before a new program is created. This catches most
      duplicates at the source.
    - If the address can't be found, the couple can still save the program without a
      location, with a warning that distances won't work for it.
    - A couple's program is private to that couple (RLS, unchanged from Phase 4) and
      goes to the admin queue.
85. **Admins are marked by `profiles.is_admin`**, set by hand in the database. There is
    no screen for making someone an admin. The admin area is `/admin`, and anyone else
    gets a plain 404. Both the layout and each page check, because Next renders them in
    parallel.
86. **The review queue** has three groups.
    - **Possible duplicates.** "Keep this one" merges the other into it; "they're
      different" approves both.
    - **Needs a look.** Couple-added programs, programs with no location, and programs
      whose location confidence is under 0.8 (the pipeline's threshold).
    - **Imported, nothing flagged.** Approve them one at a time, or all at once.
87. **Duplicate rule.** The database lists every unverified same-specialty pair within
    a mile (`program_duplicates`). On medical campuses (Texas Medical Center, Longwood)
    that flags many different hospitals. So a pair is shown only if:
    - it's practically the same address (under 0.15 mi), or
    - the names are similar (at least 0.3 word overlap, ignoring the specialty's own
      words and generic words like "hospital"), or
    - the institutions are similar (at least 0.6 overlap).

    On the live data this took the list from 6 false alarms to 0.
88. **Merging** (`merge_programs`, migration 7, admin-only) moves everything that used
    the duplicate onto the kept program, for every couple:
    - **Rank rows.** If a partner listed both, the better rank is kept along with its
      tier, and a typed NRMP code or note carries over. Ranks are then renumbered with
      no gaps.
    - **Pair ids.** These are rewritten in comparisons, pins, rule exceptions and
      exclusions. Rows the rewrite makes meaningless are dropped, such as a pair
      compared with itself or a duplicate exception.
    - **Saved versions** are left alone, because they're frozen snapshots. Restoring an
      old version that mentions a merged program drops that program, the same as any
      program that no longer exists.
    - Merging into another couple's private program is refused.
89. **Approving** a couple's program sets `verified` and clears `created_by_couple`, so it
    becomes global for its match. The admin can edit its name and address first. A
    location set by hand gets `geocode_source = 'manual'` and confidence 1.
90. **Admin CSV import** (`/admin/import`) runs the Phase 3 pipeline. Nothing is saved
    until the admin confirms the preview.
    - The preview shows new, updated, flagged, skipped-as-duplicate and rejected rows.
      A row whose id is already in the database counts as an update, not a duplicate.
    - Saving goes through `import_programs`, an admin-only function, rather than letting
      admins insert rows directly. That keeps the `id` column closed to couples, who
      could otherwise claim an id a later import needs.
    - A re-import never overwrites a location an admin set by hand, never un-approves a
      program, and never touches a couple's program.
    - Each upload is limited to 300 rows, because geocoding takes about a second a row
      and the page waits for it. Larger files should be split; the command-line import
      (`pnpm --filter @pairwise/data import`) has no limit.
91. **Metro areas (CBSA)** are still not assigned. The database trigger assigns them from
    `cbsa_boundaries`, which is empty until the Census boundary file is loaded (it's
    large, so this waits for the full import). Until then "same metro" falls back to
    distance alone.
92. **End-to-end test** (`e2e/program-admin.spec.ts`) uses a third test account,
    `admin.e2e@example.test`, which is an admin. The test runs after the couple test
    and covers:
    - the "is it one of these?" offer;
    - adding a new program;
    - the couple's program appearing in the queue;
    - merging it into a listed program, after which the couple's list holds the listed
      program instead;
    - a couple getting a 404 on `/admin`;
    - a 3-row CSV with one new row, one duplicate and one rejected.

    Programs the test imports have source `e2e-import` and are removed by
    `e2e-reset.sql`.

## Phase 9: Polish, accessibility, deploy prep

93. **Map of the whole list** (`/app/map`, linked from the final list).
    - Each pair is a line between the two programs, styled by band: colour *and* line
      style (solid, dashed, dotted), so colour is never the only signal.
    - Partner A's programs are filled dots, partner B's are rings.
    - It shows the top 25 pairs by default (10, 25, 50, 100 or all). Bands can be
      hidden. Picking a pair, on the map or in the list beside it, highlights it.
    - The list beside the map is also the text alternative for screen readers.
    - No Match pairs, and pairs with a program that has no location, are counted under
      the map instead of drawn.
94. **Activity feed** (`/app/activity`, header icon). It shows the audit events from
    Phase 4 in plain words.
    - Events by the same person, of the same kind, within 30 minutes are merged into one
      line ("You reordered your list (25 changes)"), because autosave records many
      events.
    - Changes made by someone outside the couple can only be an admin merging duplicate
      programs, and they're described that way.
    - It shows the latest 500 events.
95. **Account page** (`/app/account`, header icon; sign-out moved here from the header).
    It shows your details and lets you leave the couple or delete your account (type
    DELETE to confirm).
    - Leaving uses the existing `leave_couple` and warns that the couple's data is
      deleted after 30 days.
    - The partner who stays sees a note on the setup page.
    - **Simpler than the spec:** an ended couple is *kept* for 30 days but there's no
      screen to view it read-only. The wording says "kept", not "read-only", and tells
      people to download a PDF or CSV before leaving.
96. **Accessibility pass.** axe checks every page (18 of them) in light and dark mode.
    It found no contrast problems. It did find two issues, both fixed:
    - **Maps were marked as images but contained the zoom buttons.** They're now
      labelled regions.
    - **The "Added" buttons were announced as "Remove …".** Speech-control users say
      the words they see, so the name must include them. They're now "Added: remove …".

    Also added a skip link, a `main` landmark on every page, and support for
    reduced-motion settings. The keyboard drag sensor dates from Phase 5.
97. *(Replaced by #142; see docs/DECISIONS-SUMMARY.md.)* **Landing page.** Added a six-step "How it works", matching the app's steps. I
    dropped a time estimate ("about an hour"), because nothing backs it up.
98. **Security headers** on every response:
    - a content security policy allowing only the app itself, its Supabase project
      (HTTPS and websockets) and the map tiles;
    - `frame-ancestors 'none'`, nosniff, a strict referrer policy, and camera,
      microphone and location switched off.

    Next needs inline scripts for hydration, so `'unsafe-inline'` stays. A
    nonce-based policy would force every page to render dynamically; revisit if needed.
99. *(Out of date: deployed on Vercel from `main`; see docs/DECISIONS-SUMMARY.md.)* **Deploy prepared, not done.** Deploying needs the co-founders' Vercel account, and
    for a commercial product Vercel's paid plan (Hobby is non-commercial only). Per the
    rule "ask before anything that costs money", `docs/deploy.md` lists the steps and
    costs instead.
    - `APP_URL` falls back to Vercel's production address.
    - A production build (`next build && next start`) was checked: it serves the
      security headers, has no console errors, and has no test sign-in.

## The NRMP Main Match program list

100. **Source:** the NRMP Main Residency Match Program Directory, saved and parsed on
     branch `claude/blissful-davinci-wyvz59` (merged here; `nrmp-directory/`). The owner
     approved its use (`docs/data-sources.md`).
101. **One program per NRMP track.**
     - Codes: in R3 a couple ranks codes, and a program can have several tracks
       (categorical, preliminary, advanced, physician-only, primary care, and extra
       tracks such as C1). So each track is its own program, `id = nrmp-<code>`, with
       its official code.
     - **Names:** "Institution — Specialty", plus a label where needed:
       "(Advanced)", "(Physician only)", "(Primary care)", "(Preliminary)", "(track 2)".
       The institution is the directory's own abbreviated name ("MGB-Massachusetts Gen
       Hosp"), minus the trailing "-City-ST".
     - **Specialties:** preliminary Internal Medicine and Surgery tracks go under the
       existing "Internal Medicine - Preliminary" and "Surgery - Preliminary"
       specialties, because that's how applicants look for them.
     - **Codes are 9 or 10 characters.** The directory has 10-character codes for a
       program's 11th track onwards (e.g. `2978140C10`). The code check in `rules.ts`
       and the database rule on typed codes now accept both.
102. **Only rankable tracks.** Active and Initial are loaded; Withdrawn (211) and Not
     Participating (185) are left out, giving 7,096 programs. "Initial" tracks haven't
     been activated yet, but usually will be before rank lists are due.
103. **Specialties.** The directory has 49 specialty names. 25 were added to the
     vocabulary: mostly combined programs such as "Emergency Medicine/Internal
     Medicine", plus a few smaller ones (Nuclear Medicine, Medical Genetics, and so on).
     Five more were alternative spellings of specialties we had.
104. **The official NRMP code wins.**
     - When a program has a code from the directory, that's the code on the final list,
       CSV and PDF, even if one was typed by hand.
     - The rank page shows it read-only. The typing box remains only for programs
       without one (couple-added ones).
     - So the "codes entered for every program" checklist item passes by itself for
       directory programs.
105. **Locations are city-level.**
     - The directory has city and state, no street address. Each of its 983 cities was
       looked up once on OpenStreetMap (allowing Puerto Rico) and saved in
       `packages/data/seed/nrmp-cities.json`.
     - The directory has 37 bad city values: typos ("Cincinnnati", "San Franciso"), a
       phone number, a room number, ".". They're corrected in a table in
       `nrmp-directory.ts`, using the program name where the city itself was junk
       (Yale → New Haven). That leaves 950 cities, all found. Each match was checked to
       be in the right state.
     - These locations are stored with confidence 0.5 (city centre).
     - Distance bands start at 30 miles ("together"), so city-level is enough for
       between-city trade-offs. Two programs in the same city count as 0 miles apart.
     - **Exact positions where we have them:** each seed program was matched by hand to
       its NRMP track (`seed/nrmp-seed-map.json`, 56 of 57). Its address is then used
       for *every* track at that institution in that city. That covers 696 tracks at
       big academic centres.
     - Admins can still fix any location by hand in Review, and a re-import keeps it.
106. **Seed programs are merged into their NRMP tracks** (`merge_programs`), so anyone who
     had listed one keeps their place, answers and codes. Boston Medical Center
     Pediatrics has no categorical track in the directory and stays as it was.
107. **Directory programs count as verified.** They're official, so they go straight into
     search for everyone and don't wait in the admin queue.
108. **Loading.** `nrmp:load` signs in as an admin and saves through `import_programs` in
     batches of 1,000. That's the same admin-only path as the CSV screen, with no
     service key. Migration 8 adds `nrmp_code` to it.
     - Re-running after a new directory export updates programs in place.
     - It was run with the admin test account; any admin account works.
109. **Search** now has to cope with thousands of programs and the directory's
     abbreviations:
     - each word must match, and common words also match their abbreviations
       (General → Gen, Hospital → Hosp, University → Univ, Medical → Med, Center → Ctr);
     - NRMP codes match too;
     - there's a state filter;
     - it shows "Showing 60 of 1,327" when there are more.
110. **Not done:** fellowship (SMS) programs. The directory export is Main Match only.
     Supplemental lists for advanced programs (the preliminary year to go with an
     advanced position) aren't modelled. Couples can rank preliminary and advanced
     tracks as separate programs.

111. **Supabase publishable key instead of the legacy `anon` key.**
     - Supabase retires the JWT-based `anon` and `service_role` keys at the end of 2026.
       Their replacement, the publishable key, has the same low privileges (row level
       security applies) and can be rotated on its own.
     - The app (browser, server and proxy) and the `nrmp:load` script now read
       `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. There's no fallback to the old variable:
       a missing key fails loudly instead of quietly using a legacy one.
     - The `send-invite` function reads `SUPABASE_PUBLISHABLE_KEYS.default`. It keeps
       the platform's JWT check, because it's called with the user's own session token,
       not with an API key.
     - We have no `service_role` key anywhere, so there's no secret key to migrate.
     - Once the deployed app uses the new key, the legacy keys can be switched off under
       Settings → API Keys. That's reversible.

## Bug-log fixes (November 2026)

112. **Moot comparisons are never asked** (bug log #9–#11). Take (a1, b1) and (a2, b2)
     where the partners are at different programs in each. If both pairs are reachable
     in the Match, partner 1 can get a1 and partner 2 can get b2, so the "swapped"
     pair (a1, b2) is reachable too, and likewise (a2, b1). If a swapped pair sits above
     both, the Match stops there first, and the order of the two never decides the
     outcome.
     - "Above" means a hard rule, or above in the current list with ≥ 90% model
       confidence (`MOOT_CONFIDENCE`). Hard rules alone wouldn't cover the case in the bug
       log: Hopkins–Penn is farther apart than Hopkins–X, so no rule puts it on top.
     - Pairs that share a program have no swapped pair and stay askable. An excluded
       swapped pair doesn't count, so the question comes back.
     - It's an approximation: it assumes whether you can get a program doesn't depend
       on your partner's outcome.
     - List confidence counts a moot neighbour as settled.
     - Benchmark (`pnpm --filter @pairwise/engine bench`), counting only orderings that
       can change the outcome: 0.974 → 0.970 after 40 questions, within noise. The old
       all-orderings figure fell from 0.962 to 0.943, as expected: it scores the moot
       orderings the engine no longer asks about. The bench now prints both.
113. **Drags land where they were dropped.** A drag pin used to say only "above", so a pair
     dragged up stayed behind everything that scored higher, and the target was pushed
     down to it instead. Pins now record which pair was moved (`pins.moved_pair`), and
     `rankPairs` replays the drags in the order they were made, each on the list as it
     stood just before it:
     - dragged up: the pair takes the target's place; the rows in between move down one;
     - dragged down: it lands right below the target; the rows in between move up one;
     - pairs that must stay above it by a hard rule come along.
     Older pins (no `moved_pair`) still constrain the order but aren't replayed.
114. **No Match rows end the list in a fixed order** (#15) while "No Match at the bottom"
     is on: partner 1 matches and partner 2 doesn't, in partner 1's order (1–NM, 2–NM, …),
     then the reverse (NM–1, NM–2, …). No Match–No Match is never a candidate. Their model
     scores no longer order them.
115. **Short program names** (#14) are derived from the full name
     (`packages/data/src/short-name.ts`): a table of well-known institutions (Hopkins, MGH,
     UCSF…), filler words dropped, and resident abbreviations for specialties (IM, Ortho,
     Plastics…). `programs.short_name` overrides it where an admin sets one. Used where
     space is tight (cards, the map, the final list's side panel); the full name stays in
     exports and print.
116. **A program list belongs to its person, not the couple** (bug log #1). Rank rows still
     live with a couple (the engine, row level security and versions all work per couple),
     but the list now outlives it:
     - When a couple ends (leaving, or a partner deleting their account), each partner's
       list is saved to them in `saved_rank_lists`: ranks, tiers, notes, NRMP codes.
     - Starting or joining the next couple in the same match brings it back automatically.
     - "Bring back my list" on the Programs step does it by hand, into an empty list only
       (for lists saved before this change). Lists from couples that had already ended were
       backfilled by the migration.
     - Programs a couple added by hand belong to that couple and are deleted with it, so
       they're left out.
     - One saved list per person: the latest couple to end wins. It's deleted with the account.
117. **Which comparisons and rows can matter** (`packages/engine/src/equivalence.ts`). Model:
     each partner has a set of reachable programs (No Match always is); the couple matches
     on the first row with both sides reachable. Explained for users in the "How the
     Couples Match Works" doc.
     - **Moot comparisons use the whole box.** The order of rows X = (a1, b1) and
       Y = (a2, b2) can't decide the match when some pair from
       {a1, a2, No Match} × {b1, b2, No Match} is above both: if X and Y are reachable, so
       is every pair in it. This adds the half-No-Match pairs to the two swapped pairs used
       before, so rows sharing a program can now be moot too. It only matters with No
       Match at the bottom turned off.
     - **A pair with both partners at one program is never a witness.** (q, q) needs two
       positions at q at once; q being reachable for each partner separately doesn't give
       that. Before this, (q, q) above (q, s) and (p, q) made them moot, and the question
       between them was skipped although its answer can decide the match.
     - **Unreachable rows** are rows below (A, No Match), (No Match, B) or a copy of
       themselves. They can never be the match but count toward the 300-rank limit and fees.
       The final list's checklist flags them ("Every row can be your match"). With No Match
       rows locked at the end they can't happen.
     - Both rules are checked in `test/equivalence.test.ts` against brute force over every
       reachable-program scenario of a small couple with shared programs.
     - The bench's "relevant" τ uses the same rule; its numbers are unchanged, since the
       simulated couples share no programs and keep No Match at the bottom. The README's
       table was refreshed to the bench's current output (it had drifted before this change).
118. **Every answer holds in the list.** Before this, answers were only evidence for the
     12-parameter model, which could overrule them: a couple's direct answer could be
     contradicted by the final list unless they marked it "I'm certain".
     - Each answer that counts (`effectiveComparisons`: the agreed one, else the latest;
       ties and disagreements don't) is an edge with reason `answer`
       (`packages/engine/src/answers.ts`, step 4 of `buildConstraintGraph`).
     - Answers that go in a circle, with each other or with the automatic rules, show up as
       a cycle on the Conflicts step. Breaking an answer's link creates a rule exception: the
       order goes back to the score, and the answer stays as evidence for the model.
     - "Still true?" (surprising answers) is unchanged. A strong preference still saves a
       pin and locks the answer, so it is never asked about again.
119. **Per-program values: built, measured, left off.** The model spaces programs evenly
     within a tier, so it cannot learn that #1 is far ahead of #2 while #5 to #10 are close.
     - `buildLayout` (`features.ts`) adds one offset per program per partner to θ. Each
       program's latent sets the gap before it within its tier; gaps are i.i.d. log-normal
       (`PRIOR_LOG_SD.spacing`) and rescaled to fill the tier, so a partner's own order and
       the tiers always hold. The offset is how far the learned spacing moves a program
       from even spacing, so the score stays linear in θ. Spacing latents use a separate
       random stream; random-walk steps shrink with the dimension.
     - **Measured, it does not help.** Bench, 12 couples, 40 answers, τ over the top 100
       (`--truth even|uneven`, `--model shared|per-program`):

       | Model | Even true spacing | Uneven true spacing (log-sd 0.8) |
       |---|---|---|
       | Shared parameters (the app) | 0.940 | 0.925 |
       | Per-program, prior log-sd 0.8 | 0.926 | 0.924 |
       | Per-program, prior log-sd 0.4 | 0.927 | 0.911 |
       | Per-program, prior log-sd 0.2 | 0.937 | 0.914 |

       Forty answers cannot pin down ~30 extra numbers, and the extra uncertainty costs more
       than the flexibility gains. So `runEngine` does not pass a layout; the code stays,
       tested, for the bench and for a later version where the couple marks big gaps
       themselves.
     - The bench rebuilds the graph after each answer, as the app does (#118). Its default
       is even true spacing and the shared model, which is what the README table reports.
120. **The final list is shown in a readable, outcome-equivalent order** (`tidyOrder`,
     `packages/engine/src/tidy.ts`). Two neighbouring rows may trade places when a row of
     their box is above both (#117): whenever both are reachable, that row is too. The pass
     bubble-sorts by a reading key using only such swaps, so the shown list matches exactly
     like the engine's order (brute-force tested over every scenario).
     - Keys: a partner's order first (the default is partner 1's), or both ranks together.
       "Engine order" turns it off. Stored as `settings.listOrder` (app-only).
     - Never swapped: rows a rule, an answer or a drag orders (so every "why" still reads
       right), and locked No Match rows.
     - A swapped row's "why" says the two can go in either order, and names the row above
       both. Exports, print and versions use the shown order.
121. **"Try an outcome" on the final list.** The couple ticks the programs each of them
     could get into (F₁, F₂), and for programs on both lists whether there is room for both.
     The list dims rows out of reach, rings the row they would match on (`matchOutcome`), and
     says where each would have matched applying separately. Only rows up to the NRMP limit
     count. Nothing is saved.
122. *(Replaced by #134; see docs/DECISIONS-SUMMARY.md.)* **Explore** (`/app/explore`, `apps/web/src/lib/explore.ts`). Drag (or send) any two pairs
     into "This" and "That". It shows their ranks, which is higher and why, whether a rule or
     answer fixes it, whether their order is moot, the answer so far and the model's guess.
     For each way round it previews what answering would do, by re-running the list with
     that answer added: rows that move (biggest first) and conflicts it would create. The
     answer is saved like a This or that answer (strong preference optional).
123. **Come back to this later, and flags** (This or that). Both are kept in the couple's
     settings as question keys (`deferredQuestions`, `flaggedQuestions`, app-only), so both
     partners see them. A deferred question is skipped (`QuestionOptions.skip`) until no
     other question is left, then asked again, labelled as saved for later; answering it
     clears it. The flag box applies to whatever is done next (answer or later); flagged
     questions are listed under the question with where they stand, a link to Explore, and
     Unflag.
124. **No "strong preference" answer.** Every answer is already a rule (#118), so a stronger
     kind of answer had nothing left to add, and the two buttons suggested that a plain answer
     could be overruled. This or that and Explore now save every answer the same way (not
     locked, no pin). "Still true?" → "Yes" still locks an answer so it isn't asked again;
     older strong answers keep their pins.
125. *(Partly replaced: the Tier C rule was removed (#126); see docs/DECISIONS-SUMMARY.md.)* **Tier C rule; tier clashes go to "this or that"; wider B–C gap.**
     - Tier meanings: A, almost no distance makes you drop to B; B, most programs, and only
       rarely would you drop to C to be together; C, you'd rather be long distance than
       match here.
     - **Tier C rule** (`settings.tierCRule`, per partner, on by default): a pair that gives
       you A or B, with your partner matched at any distance, goes above every pair that
       gives you C. C pairs still go above No Match pairs ("rather apart", not "rather
       unmatched"). B's "a few cases" are the exceptions the couple accepts in Conflicts
       when an answer says otherwise.
     - **Clashes.** When the two partners' tier rules point opposite ways for two pairs (one
       pair gives partner 1 a better tier, the other gives partner 2 one), neither rule orders
       them: the score and the couple's answers do. This replaces the Tier A priority
       question (`tierAPriority` is ignored; the `tier_a_collision` conflict is gone).
       `isTierClash` questions get a 1.5× boost so they are asked early.
     - **Prior:** base values A 1.4, B 1.0, C 0.3 (was 1.0, 0.6, 0.3), so the bottom of B is
       worth about the top of C plus being apart. `TIER_A_STRONG_BONUS` 3.0 → 4.0 to stay
       above the widest gap.
     - **Bench** (12 couples, 40 answers): τ over the true top 100 0.873 (was 0.940), but
       relevant τ 0.993 (was 0.969). The raw number fell because the rules push C pairs out
       of the top 100 and what's left is mostly moot; against the same hidden couple, the
       engine with the C rule scores 0.873 / 0.993 and without it 0.789 / 0.941. The
       learning test now checks relevant τ ≥ 0.9 per couple.
     - There is no screen to turn the tier rules off; the README no longer says there is.
126. **The Tier C rule is removed** (the wider B–C gap and "clashes go to this or that"
     from #125 stay). Tested against simulated couples who do and don't follow it, as τ on
     the orderings that can change the match (12 couples, 40 answers):

     | Couple's real preferences | Rule on | Rule off |
     |---|---|---|
     | Never drop to C to be together | 0.993 | 0.941 |
     | Sometimes drop to C to be together | 0.873 (worst 0.500) | 0.981 |
     | Same, only 2 Tier C programs each: follow / don't | 0.983 / 0.952 | 0.979 / 0.979 |

     The rule helps a little when true and hurts a lot when not, and "this or that" never
     asks about pairs a rule already orders, so a wrong rule is never questioned. With few
     Tier C programs (the advice: use A and C sparingly) its gain is near zero. The wider
     B–C gap in the prior keeps C below B unless an answer says otherwise.
     - Tier clashes are now only Tier A against Tier A (`isTierClash`), left to the score
       and answers, with the 1.5× question boost.
     - Bench now: τ 0.955 (lowest 0.892), relevant τ 0.982 (lowest 0.945); was 0.940 /
       0.969 before #125.
     - The "list confidence rises" test now averages four couples and builds the list with
       the answers as rules, as the app does: one couple can start confident and stay flat.

127. **Visual design: Sage & Plum, frosted glass, technical type** (docs/design-spec.md).
     Look only; copy, routes and behavior unchanged.
     - Fonts via `next/font` (Space Grotesk, IBM Plex Sans, IBM Plex Mono); numbers in lists
       are mono. Tokens per the spec in light and dark; controls use the ink `--action`, and
       sage/plum mean partner 1/partner 2 (avatars, map pins, presence) and tiers.
     - `.glass`, `.glass-strong`, `.glass-row` live in `@layer components` so utilities
       (hover fills, card tones) can override them; they go solid without
       `backdrop-filter`, with reduced transparency, and on print routes (`app/print/layout.tsx`).
     - The app shell is `max-w-6xl` on the final list and map, `max-w-5xl` elsewhere
       (`components/app-shell.tsx`).
     - Rank tiers stay stacked as full-width rows (three columns were tried and dropped:
       too cramped for the row controls).
     - Not done from the spec: tier squares on final-list rows (rows don't carry tiers, and
       private tiers would need care); the Strong-preference button and Tier-A priority card
       (those features were removed, #124, #126).

128. **One way to show a pair, in four sizes** (bug log #17–#19; docs/design-spec.md §7a). Nine
     separate pair layouts built from three data shapes had drifted apart. Now one shape
     (`lib/pair-view.ts`: short and full name, place, tier, each partner's own rank, NRMP code,
     band) feeds four components (`components/pair.tsx`): large cards, a medium details card,
     small rows and inline chips.
     - Final list rows show short names only (codes and full names moved to the details card,
       which opens on hover, focus or tap and replaces the "Why is this here?" toggle). No tier
       marks on rows: colour on a row means only whose program it is.
     - Conflicts: each statement in a circle is a row of two small pair tiles with where it comes
       from ("Your answer", "Rule", "You moved it"); Still true? and disagreements use large cards
       tagged with who picked which.
     - Explanations (final list, conflicts, Explore) use short names.

129. **My programs: details cards, my own short names, infinite scroll.**
     - Tapping a search result opens it into a card with everything we have on the program;
       one program is open at a time across the page.
     - "My list" shows short names as chips. A chip opens the program's card, where you can
       set your own short name. It's stored on your rank row (`individual_ranks.short_name`,
       migration 0011), so it never changes the shared catalog, shows on your side of every
       pair for both partners, and comes along with a saved list. Blank = automatic name.
     - Search loads 60 at a time (ordered by name, then id, so pages never overlap) and loads
       the next page when you scroll to the end of the list.

## Dashboard, lists and numbered versions (November 2026)

130. **Setup and Programs, then a dashboard.** `/app` is now the couple's home: every list,
     its saved versions, and "Start a new list". Setup and Programs are onboarding steps
     (their rail ends in "Dashboard"); inside a list the rail is just Rank, Compare,
     Conflicts and Final list, under a bar showing which list is open and its last save.
     The four step pages are unchanged.

131. **A list is a fresh start; versions are numbered X.Y.** `rank_lists` holds List 1, 2, 3…
     per couple; `list_versions` gained `list_id`, `minor` and `starred`. A trigger files every
     new version under the open list and gives it the next number, whatever the client sends,
     with the list row locked so two saves can't share a number. Existing couples got List 1,
     holding their versions numbered in the order they were saved (migration 12).
     - Any number of versions can be starred. Stars, names and notes are the only things
       that change on a saved version.
     - The name is optional now ("Untitled"); the save button says what it will create
       ("Save as 3.2").

132. **One open list per couple, shared by both partners.** The working tables (ranks,
     answers, pins, exclusions, rule exceptions, and the list settings in `couples.settings`)
     always hold the open list, so the engine, row level security, realtime and every query
     stay as they were. `open_list()` parks the open list's state as JSON in
     `rank_lists.draft` and loads the other's; `start_list()` parks it and starts List N+1.
     - Considered: a `list_id` on every working table, so partners could be in different
       lists at once. Much larger (every query, `merge_programs`, the distance view, restore),
       so not done. The cost: opening a list moves the partner too, so the dashboard asks
       first ("Jordan will be moved to List 1 too").
     - The program list is shared: a loaded list keeps exactly the programs each partner has
       now. Tiers, order and "acceptable" come from the list; programs added since go to
       Tier B at the end of it. Notes, NRMP codes and short names are about the program, so they're
       today's.
     - A new list starts from blank tiers (everything in Tier B, in today's order) or from a
       saved version's tiers. Answers, conflict choices and list settings start empty.
     - List settings: `listLength`, `includedPairs`, `noMatchUnlocked`, `listOrder`,
       `deferredQuestions`, `flaggedQuestions`. Everything else in `couples.settings` belongs
       to the couple.
     - Opening and starting lists set `pairwise.quiet` for their transaction, so the activity
       feed shows "opened List 1" rather than every row deleted and re-added.
     - A version restores only inside its own list (`version_in_other_list`).
     - Known gap: `merge_programs` doesn't rewrite parked drafts, so a merged program comes
       back as "added since" (Tier B) the next time that list is opened.

133. **Guides from the app header.** A "Guides" link at the top right goes straight to the
     list of guides (`/guides`). A dropdown of the guides was tried first and dropped: one
     click to the list is simpler.

134. **Explore merges into This or that as "Make a specific comparison".** Choosing a
     specific comparison is just asking a this-or-that question of your own, so it lives on
     the Compare page (`?mode=specific`, optionally `&a=` and `&b=` pair ids).
     - Two cards, This and That, each with a map and a plate per partner. A plate opens that
       partner's rank list: numbered, shaded by tier (hidden when their tiers are private to
       me), a search box past 15 programs, No Match last.
     - With all four picked, the engine's explore result (unchanged, `lib/explore.ts`) says
       which pair the list puts higher (bold frame) and why, and what swapping would do:
       rows moved, or the conflicts it would create. Keep this order, Swap order and Too
       close to call each save a normal answer; "Flag to discuss together" rides along.
     - The final list's "Explore" button and each row's "Open in Explore" now go here (the
       row's pair fills "This"); flagged questions link here with both pairs. `/app/explore`
       redirects, so old links still work.

135. *(Partly replaced: the landing page is now #142; see docs/DECISIONS-SUMMARY.md.)* **A simpler front door, and email-only sign-in.**
     - The landing page is one panel ("The smart way to couples match." and the line under it,
       from `brand.ts`) over an animated background; the feature cards, "How it works" and the
       preview cards are gone.
     - The background (`components/merge-backdrop.tsx`, timing and layout in
       `lib/merge-animation.ts`): two short lists (sage and plum) fill in, link, slide together
       into one list of two-tone pairs, multiply and shuffle, about 9.5 s a loop. It is laid out
       in real pixels from the screen size: on wide screens the lists start at both edges and
       meet right of centre (the panel sits on the left); on phones it plays below the panel.
       Behind it, a sage-to-plum wash with four slowly drifting glows. With reduced motion
       the glows stay put and the lists hold one still frame. Colors are theme tokens, so it
       works in dark mode. The sign-in page uses the same background.
     - Sign-in is email only (magic link). "Continue with Google" and its server action are
       removed; the page says the same link creates an account for new people.

136. **A move that breaks a rule is kept, not refused** (bug log #20). Dragging a row against a rule
     used to bounce it back, with a warning at the top of the page that was often off-screen.
     Now the move is saved where it was dropped and a floating notice says what it clashes
     with, offering **Undo move** or **Resolve on Conflicts** (the clash listed first there).
     The clash is a circle on the Conflicts step like any other; dropping the rule keeps the row
     where it is, dropping the move sends it back. While a clash is unresolved the list follows
     the move: edges inside a circle are already skipped, and the drag replay now also holds a
     row dragged down right under its target.
137. **Explanations name pairs as chips** (bug log #21). "Why here", blocked-move notices and the
     specific-comparison panel are built from parts (`WhyPart` in `lib/pair-view.ts`), so each
     pair renders as the same coloured short-name chips used elsewhere, and the "(rule)" and
     "(automatic)" tags are gone.
138. **Conflict statements: distance only, and dots not letters** (bug log #22). The pair tiles
     show just the miles, so the names have room; the A/B/C squares, which read like tiers, are
     dots on a timeline; where each statement comes from sits under its two pairs.

139. **Bug sweep, November 26** (bug log #23–#30).
     - **Final list follows the server again** (#23). Changes made on the page still show at once,
       but once no save is in flight a new server copy wins, so a partner's changes appear.
       Moves saved here are dropped from the page's own copy once the server has them, or after
       15 seconds if the server no longer does (undone or resolved elsewhere).
     - **Rank numbers have no gaps** (#24). Adding and removing a program renumber the list 1..n
       (one upsert, so the deferrable unique constraint holds); the 300 limit counts programs.
     - **Removing a program can be undone** (#25): the row comes back with its tier, note, NRMP
       code and short name, in its old place.
     - **Dates in the viewer's time zone** (#26): `LocalTime` formats them in the browser.
     - **Only the first 300 rows can be the outcome** in Try an outcome (#27).
     - **NRMP code message** says 9 or 10 characters (#28).
     - **Local Supabase runs Postgres 17** like production (#29); the CLI rejects 16.
     - **`list_versions.pair_count`** (#30, migration 13): a generated column, so the dashboard
       and Versions don't download every frozen list to count it.

140. **Theme warm-up** (`/warmup`, `lib/warmup.ts`, `lib/looks.ts`). A two-minute demo of the
     engine that also picks how the app looks: rank 4 fonts (partner 1's list), rank 4 color
     schemes (partner 2's), answer "this or that", and get all 16 looks in order. It runs the
     real candidates, constraint graph, model fit, scoring and ranking. Every look is
     "together", so the model learns one trade-off: font against colors.
     - **Its own question picker.** With no distance, the engine's moot rule (MOOT_CONFIDENCE in the engine's defaults) leaves
       nothing to ask, which is right for the Match: the best mutually available pair wins. A look
       isn't matched, it's chosen, so the warm-up asks about the most uncertain neighbouring pair
       the common-sense rule leaves open, at most 6 questions.
     - **Looks are tokens only.** `[data-font]` / `[data-palette]` on `<html>` (or on any element,
       for previews) swap the `--look-*` font variables and every color token, in light and dark.
       Text pairs were checked at 4.5:1 on the worst-case glass. Sage & Plum stays the default.
     - **Saved on the device** (localStorage), applied by an inline script before paint so there's
       no flash, including on the landing page. Account › Appearance lists the 16 looks to switch
       between. Not yet synced to the profile across devices.

141. *(Replaced by #142; see docs/DECISIONS-SUMMARY.md.)* **Landing page: swirling background and floating panels** (`app/page.tsx`, globals.css
     `.landing-swirl`, `.landing-float`). Four panels (the hero; built for couples; the logic
     engine's four steps; the theme warm-up with all 16 looks) float in and out as you scroll,
     using CSS scroll-driven animations (`animation-timeline: view()`), fading only at the screen
     edges and never blurring, so a panel taller than the screen stays readable. Browsers without them,
     and reduced motion, show the panels still. Behind them, four sage and plum color fields
     swirl slowly on a fixed background, coloured from the look in use. The merging-lists
     animation (`components/merge-backdrop.tsx`, `lib/merge-animation.ts`) is no longer shown
     but is kept, with its tests, in case it comes back. The warm-up intro is now just its
     heading, one paragraph and Start.

142. **Landing page v2** (`app/page.tsx`, `components/landing/*`, globals.css `.lp-*`). From the
     Landing v2 design board. The hero has a symbolic animation beside it (`ShuffleStack`): a
     stack of pairs where, every 3 s, two random pairs are half-pulled out, one is marked
     Preferred, and the list reshuffles, carrying on from the last order. The couples panel
     works an example (`PairReorder`): Maya's and Jordan's individual lists, then all six pairs
     in individual-preference order, reordered first by Maya's dependency, then by Jordan's.
     The engine panel is always dark, its four steps on a track that fills as it scrolls into
     view (2 × 2 on phones). In the theme panel, tapping one of the 16 tiles shows that look on
     the whole page without saving it; leaving the page or "Back to your look" restores the
     saved one. The logo's circles drift together once on load, a trust line sits under the
     hero buttons, and the panels are spaced closer instead of one per screen. All animation is
     decorative (aria-hidden, with the final list given to screen readers) and holds still
     with reduced motion.

143. **Sign-in links open a page; the button signs you in** (`app/auth/confirm`,
     `lib/email-link.ts`). Hospital and university mail systems (Outlook Safe Links,
     Proofpoint) open every link in an email seconds after it arrives, to check it. The old
     `/auth/callback` used the one-time token on that first visit, so the scanner was signed
     in and the person's own click failed with "That sign-in link didn't work". Requesting a
     new link just repeated it. Seen in production on 2 Dec 2026: a link was used 9 seconds
     after it was sent, then two real clicks were refused (`otp_expired`). Now opening the
     link only shows a "Sign In to Pairwise" button, and pressing it uses the token. Scanners
     open pages but don't press buttons. The page never presses the button by itself,
     because some scanners run scripts. Old links already in inboxes still work: the callback
     sends them to the same page. Google sign-in (`?code=`) is unchanged.

144. **"Beta is full" only when it is** (`lib/beta.ts`). When the signup trigger refuses an
     account, Supabase Auth hides the `beta_full` error behind the generic "Database error
     saving new user", which any failed signup also returns. The app used to show "We aren't
     accepting new users" for all of them, which would hide a real signup failure. Now, on
     that error, it asks `beta_is_full()`. If the beta is full, people see the beta message.
     If not, they see "We couldn't create your account", with the support address
     (`/login?error=signup` for Google sign-in). Pressing the button on a sign-in link (#143)
     never creates an account (that happens when the email is sent), so it never shows the
     beta message.

145. *(Partly replaced: codes are exactly 6 digits (#149); see docs/DECISIONS-SUMMARY.md.)* **Sign-in emails carry a 6-digit code too** (`supabase/templates/magic_link.html`,
     `confirm_signup.html`, `lib/otp-code.ts`). The confirm page (#143) beats scanners that
     only open links. Some scanners also run the page in a full browser, and a link opened
     on one device leaves the other signed out. A code typed on the sign-in page avoids
     both: nothing can use it except a person typing it. The "Check your email" screen now
     has a code box, a reminder to check spam, and "Send a new email". The code is
     Supabase's own one-time token (`{{ .Token }}`), checked with
     `verifyOtp({ email, token, type: 'email' })`. It works once, for the same 60 minutes as
     the link, and using either one uses up the other. The box accepts 6–10 digits, with
     spaces or dashes ignored, because Supabase's code length is a project setting. The
     templates are pasted into the Supabase dashboard (Authentication → Email Templates);
     they don't deploy with the app.

146. **One-press join for new partners; invites inside the app for existing accounts**
     (`functions/join-invite`, migration 21, `app/invite/[token]`, `app/app/invite/[id]`,
     `components/invite-banner.tsx`). An invited partner used to need two emails: the
     invite, then a sign-in email. Now:
     - **No account yet.** The invite page shows the two statements and "Create Account
       and Join". Pressing it calls the `join-invite` edge function. The function checks
       the invite, creates the account (admin `generateLink`, type `invite`, which sends
       nothing) and returns a one-time sign-in token. The server action uses the token
       straight away (`verifyOtp`), records the statement and accepts the invite. The
       invite email went to that address, so holding its link proves the person owns the
       address, just as a sign-in link does. Opening the invite still changes nothing, so
       mail scanners (#143) can't use it up. Accepting uses up the invite, so the link
       can't sign anyone in again. The web app holds no admin key; only the edge function
       does.
     - **Already has an account.** The invite link does not sign them in. It lasts 7 days,
       and a forwarded email would otherwise open an account that already holds a rank
       list. If they're signed in, they accept as before. If not, they sign in on the
       invite page itself, with a link or the code (#145), and accept. Once they're signed
       in anywhere in the app, a banner shows the open invite ("View Invite"), which they
       accept without the email (`my_pending_invites`, `accept_my_invite`). Signing in
       already proved the address. The banner is hidden once they're in an active couple.
     - `accept_invite`'s checks moved unchanged into `accept_invite_core(invite id)`,
       shared by the token and in-app ways. `invite_preview` also returns `has_account`.
       `invite_for_join` is for the service role only.

147. **Room under every page for the floating buttons** (globals.css, `#main`). The Feedback
     button (bottom left) and the coffee button (bottom right) stay on screen and rise
     above the footer. Pages ended only 3rem above the footer, so on a phone the last lines
     of the sign-in card, including "Send a new email", stayed under the Feedback button
     even when scrolled to the end. Below 1024px, `#main` now has 6rem of bottom padding:
     enough for a 44px button plus its 16–24px offset.

148. **We recommend personal email addresses** (`lib/email-tip.ts`, sign-in form, partner
     invite form, README). Hospital and school mail systems scan links, quarantine mail
     from new domains and can delay it (#143). Fixes in the app can't help an email that
     never arrives, so every place someone types an address to sign in, sign up or invite
     a partner now says so, and suggests a personal address like Gmail. The sign-in tip
     also says to use the same address every time, because the address is the account.
     The invite page's sign-in reuses the same form, so it shows the tip too. The
     placeholders were `you@school.edu` and `partner@school.edu`, which suggested the
     opposite; they are now Gmail addresses. Hints are linked to their fields
     (`aria-describedby`) so screen readers read them.

149. **Sign-in codes are exactly 6 digits** (`lib/otp-code.ts`, config.toml `otp_length`).
     The code box accepted 6–10 digits, in case Supabase's code length was set higher
     (#145). Codes are now 6 digits only. Six is short enough to type from a phone and
     read off a notification. A guess is one in a million, and each code works once,
     expires in 60 minutes, and Supabase limits how often codes can be tried. The box
     allows 9 characters, so a code pasted as "123 456" or "123-456" still fits. The
     Supabase project must also send 6 digits: `otp_length = 6` locally, and on the hosted
     project, Authentication → Sign In / Providers → Email → Email OTP Length.

150. **Sign-out is per device; switching accounts returns to the invite; clearer resend
     limits** (`auth/signout`, `login/actions.ts`, `lib/sign-in-errors.ts`). Found in
     production logs on 2 Dec 2026, from a test of the partner invite:
     - **Sign-out ended every session.** `signOut()` defaults to `scope: 'global'`, so
       "Sign Out and Switch Account" on a laptop also signed you out on your phone. It now
       uses `scope: 'local'`. Deleting your account still signs out everywhere.
     - **Switching accounts skipped the one-press join.** It sent the invited partner to
       `/login`, so a new partner made an account the two-email way. The invite page now
       handles both cases itself (#146), so "Sign Out and Switch Account" goes straight
       back to it.
     - **Resending too soon said "try again in a few minutes".** Supabase allows one
       email per address per minute and says how long to wait. The message now gives the
       real wait ("You can ask for another in 42 seconds"). It also no longer drops you
       back to the email box: you stay on "Check your email", where the code you already
       have still works. A "Use a different email" link was added there too.

151. **Smoother sign-in: code first** (`login/login-form.tsx`, `lib/remember-email.ts`,
     config.toml subjects). Four changes, so someone on a new device signs in with as few
     steps as possible:
     - **The code signs you in by itself.** On "Check your email" the code box is already
       selected, so iPhones and Macs can offer the code from Mail above the keyboard. Six
       digits typed, pasted or filled in sign in at once, with no button. It only fires when
       the code changes, so a wrong code isn't sent again by itself. The button stays for
       anyone who wants it.
     - **The code is in the subject line** ("482913 is your Pairwise sign-in code"), so it
       can be read from the notification without opening the email. Supabase fills in
       `{{ .Token }}` in subjects (its own default reauthentication subject uses it). The
       hosted project's subjects are set in the dashboard, next to the templates.
     - **The address is remembered on the device** (browser storage, key
       `pairwise:sign-in-email`) and filled in next time, unless the page brings its own,
       as an invite does. If storage is blocked, nothing is remembered and sign-in works as
       before. On a shared computer the address is visible to the next person; it's only
       an address, and "Use a different email" or clearing the box replaces it. The privacy
       policy now says so.
     - **The waiting tab moves on by itself.** If the link is opened in another tab of the
       same browser, that tab's sign-in leaves a session cookie both tabs share. "Check
       your email" checks for it every 3 seconds, and whenever the tab comes back into
       view, then continues to where the person was going.
     The wording now leads with the code: "Email Me a Sign-In Code", and "We sent a 6-digit
     code to … Type it here, or tap the link in the same email."

152. **Signing in and couples are separate; invites work like joining a party**
     (`supabase/migrations/20261203000022_party_invites.sql`, `lib/invite-leaving.ts`,
     `invite/[token]`, `app/invite/[id]`, `auth/confirm`, `app/setup/forms.tsx`). Found on
     3 Dec 2026 in a test with two real accounts:
     - **The email link's button "did nothing".** The code and the link in one email share
       one token. The code fills in by itself, so it usually signs you in first; the link's
       button then failed, sent you to `/login`, and `/login` (seeing you signed in) sent you
       back to where you started. The confirm page now goes straight on when you're already
       signed in, and a failed button press goes on too if this browser has a session. Only a
       real failure shows "That link has already been used or has expired".
     - **An invite could block an existing couple.** Accepting while in another couple for
       the same year failed with "You're already in a couple". Now accepting moves you, like
       joining a party in a game: the couple you were in ends (your own list is saved and comes
       along, as on any leave) and you join. A couple still waiting for a partner closes
       without asking and its invite is cancelled. If yours has a partner, the invite page
       says so before the button ("Leave Sam and Join"); the database refuses without
       `p_leave_current` (`in_active_couple`). Invites now show in the app banner even while
       you're in a full couple.
     - **No more copyable invite links.** "Create New Link" cancelled the email the partner
       had just been sent. Partners now join only from the email. Resending to the same address
       keeps earlier emails working (one email per 2 minutes, enforced in `create_invite`,
       with a countdown on the button); another address, or Cancel Invite, closes them all.
       Local development, with no email set up, still shows the link so the flow can be
       tested.
     - **Who you invited, everywhere.** The invite status, resend and cancel are on the Account
       page as well as Setup.
     - **The "Your couple" card is always on Setup.** A partner who joined by invite may never
       have picked a specialty. When their couple ended, the card disappeared, so they seemed
       unable to start a couple. It now says to pick a specialty first.
     - `invite_preview` now calls an invite invalid once its couple has ended or is full,
       instead of letting the partner press Accept and get an error.
     - **Either partner can leave from Setup.** "Leave This Couple" was only on the Account
       page, so a partner looking at the "Your couple" card on Setup found no way out. Both
       partners now see it on the card as well.
153. **Bug sweep, 3 Dec 2026** (`packages/engine/src/graph.ts`, `app/rank/actions.ts`,
     `app/conflicts/actions.ts`, `components/pair.tsx`, `components/logo.tsx`).
     - **Faster dominance graph.** Building the graph is now best-first with bitsets only for
       pairs still to come, and it keeps only the edges a kept child doesn't already imply. The
       output is the same edge for edge. At 120 programs each it takes 0.8 s instead of 20 s.
       `src/bench/fuzz.ts` checks the engine's promises on 300 random couples;
       `src/bench/scale.ts` times it.
     - **A stale tab can't bring back a removed program.** Saving the rank list merges with
       what's stored instead of overwriting it.
     - **Answering again in Conflicts** only deletes pins of this couple, and reports a failed
       delete.
     - **List rows' visible names match their label** (a space between the two short names;
       WCAG 2.5.3).
     - **The app header fits a phone when your partner is online.** The presence pill pushed it
       to 441 px; below 420 px the logo shows only its mark.
     - `e2e-reset.sql` also clears the e2e users' saved lists, which otherwise came back in the
       next run's couple.
154. **You can decline an invite** (`supabase/migrations/20261203000023_decline_invite.sql`,
     `invite/[token]/decline-form.tsx`). Before this, an invite you didn't want stayed in your
     banner for 7 days, and the only button joined. Now the invite page (from the email or the
     banner) also has "Decline Invite", or "Decline and Stay with Jordan" while you're linked.
     Declining needs you signed in as the invited address. It closes every email of that
     invite to you and records `declined_at`. The sender's "Your couple" card then says
     "sam@… declined your invite on December 3" until they send a new one. They can invite
     the same address again; declining doesn't block them. We show the sender a decline,
     rather than letting the invite quietly expire, so they aren't left waiting.
155. **Invite clean-up after a sweep of sign-in and couples**
     (`supabase/migrations/20261203000024_invite_cleanup.sql`, `functions/send-invite`,
     `app/setup/actions.ts`).
     - **A failed email no longer cancels the invite your partner already has.** When Resend
       refused an email, send-invite withdrew it with `revoke_invite`, which since #152
       closes every open invite of the couple. It now calls `withdraw_unsent_invite`, which
       closes only the one that wasn't sent.
     - **When a couple ends, its open invites close.** A trigger does it for every way a
       couple ends (Leave, account deletion, joining another couple). Before, the links
       already read as invalid, but the rows stayed open, and the beta cap lets anyone with
       an open invite sign up.
     - **A partner who joined without a specialty can't pick one from another match.** The
       check was skipped when no specialty was set yet.
     Checked end to end in a browser with real code emails: 22 situations, from a new
     email signing in to leaving and re-inviting.
156. **The invite banner goes away after you join** (`invite/[token]/actions.ts`,
     `app/invite/[id]/actions.ts`). Accepting redirected to Setup, but the app layout, which
     holds the banner, came from Next.js's cache, so the old invite stayed on screen until a
     reload. Every accept now refreshes the `/app` layout, as Decline already did. The couple
     flow e2e test accepts from the banner and checks it disappears.
157. **"This or that" says how to answer** (`compare/compare-view.tsx`, the "How to Use
     Pairwise" guide). Couples found the questions hard and weren't sure what to assume: is
     each pair reachable? Do other programs matter? The page now has a "How to answer these"
     panel: imagine you were offered both, ignore your chances, ignore the rest of the list,
     picture a normal week, and use Too Close to Call rather than guess. This is the right
     frame, not a simplification: the order of two rows only decides the match when both
     are reachable and nothing above them is (#117), and ranking a "safer" pair higher can
     only lose the one you wanted. It's open until the 5 calibration answers are in (#71),
     then folded. The guide has the same text.
158. **Scenarios: tried and dropped (December 2026).** We prototyped a "scenarios" step in
     the engine to give the learner a better starting point, benchmarked it, and removed it.
     The code is in commit `82f63b2` (`packages/engine/src/scenarios.ts`, a benchmark at
     `src/bench/scenarios.ts`, CLI support and tests). Bring it back with
     `git checkout 82f63b2 -- <paths>`.
     - **The idea.** Each partner re-ranks their own programs assuming the other matched in a
       given city: "If Sam is in Boston, how would you rank your programs?" Asking for every
       program the partner could match at (an M×N matrix) is too much work, and most of it
       repeats the partner's own list. So we asked once per city, represented by the other
       partner's best program there. We skipped cities where all of the partner's programs
       are the same distance away. Each scenario started from the partner's own list.
     - **How it was used.** Only neighbouring rows of a scenario at different distances became
       observations for the learner. Rows at the same distance are already ordered by the
       partner's list, and using every pair in a ranking would count the same information
       many times. Scenarios were soft: never hard rules in the list, and a later answer to
       the same question replaced them. A scenario that disagreed with a hard rule (for
       example, the Tier A rule) lost quietly; in an app version it would need to show up in
       Conflicts.
     - **What it can't do.** With one partner's program fixed, a scenario never weighs one
       partner's gain against the other's loss. "This or that" still has to settle that.
     - **Benchmark** (12 simulated couples, 40 active questions, relevant τ). Simulated
       partners kept programs at the same distance in their own order, so noise only moved
       programs between distance bands. About 10 scenarios and 38 drags per couple, giving
       about 54 observations.

       | | 0 q | 5 q | 10 q | 20 q | 40 q |
       |---|---|---|---|---|---|
       | baseline (today) | 0.892 | 0.945 | 0.964 | 0.979 | 0.982 |
       | scenarios, ranking noise ×1 | 0.975 | 0.980 | 0.979 | 0.984 | 0.990 |
       | same, partners weigh distance alone differently (log-sd 0.5) | 0.958 | 0.963 | 0.973 | 0.980 | 0.985 |
       | scenarios, ranking noise ×3 | 0.948 | 0.958 | 0.966 | 0.976 | 0.984 |
       | same, log-sd 1 | 0.926 | 0.941 | 0.955 | 0.966 | 0.976 |

     - **Why we dropped it.** Scenarios give a much better start: with careful rankings,
       scenarios alone beat 10 baseline questions. But "this or that" closes most of the gap
       within 15–20 questions. The model has only 12 parameters, and scenarios and answers
       teach it the same ones, so scenarios only get there sooner. With sloppy rankings, and
       partners who weigh distance very differently alone, scenarios hurt after about 15
       questions: their evidence counts as much as an answer and never fades. So the benefit
       is a trade of about 10 rankings (38 drags) for some questions, and it is risky when
       rankings are careless. That isn't worth an extra step.
     - **When to revisit.**
       - We learn that most couples stop after only a few questions, so a better start matters.
       - The model gains something answers learn slowly but scenarios measure directly: a
         distance penalty for each partner, or city-specific preferences ("Boston only
         works if we're both there"). Test that first by giving the simulated couples those
         traits and checking whether scenarios keep a lasting lead.
       - Before building it, down-weight scenario observations so later answers outweigh them.

## Quality checks and the feature map (December 2026)

159. **CI, a skippable database suite, migration and doc checks, and a feature map.**
     - **CI** (`.github/workflows/ci.yml`) runs on every PR and push to `main`: migration
       check, doc-path check, typecheck, all unit tests, a production build with placeholder
       Supabase values, and the database tests against a `postgis/postgis:16` service. The
       e2e tests stay manual: they need the real Supabase project and its test accounts.
     - **`pnpm test` no longer fails without a database.** Every `packages/db` test needs
       Postgres + PostGIS. When neither `DATABASE_URL` nor a local PostGIS install is found,
       the suite is skipped with a notice so the other packages' tests still run. `pnpm
       test:db` sets `PAIRWISE_REQUIRE_DB=1`, which turns the skip into a failure; CI uses it.
     - **`pnpm check:migrations`** (`scripts/check-migrations.mjs`) checks names and that
       sequence numbers go up by one. Two parallel sessions both took 18, and both are
       applied in production, so that pair is allow-listed rather than renamed. With
       `--base origin/main` (CI on PRs) it also refuses edits to migrations already on main
       and new migrations that don't sort after main's newest.
     - **`docs/FEATURES.md`** maps each feature to its page, logic, tables, tests and
       decisions, so agents don't have to read all of this file to find their way.
       **`pnpm check:docs`** fails if a path it names no longer exists.
     - **`pnpm check`** runs all of the above except the build; `CLAUDE.md` asks for it
       before every commit.

160. **A summary of what holds today** (`docs/DECISIONS-SUMMARY.md`). This file is about
     95 KB, and later entries often change earlier ones, so reading it in order gives
     agents (and people) wrong ideas about the current design. The summary gives the
     rules that hold now, by area, each linked to its entries, plus a table of replaced
     entries. Replaced entries here are marked at their start, and nothing else in them
     changed. `pnpm check:docs` checks the summary's file paths. Found while writing it:
     `docs/deploy.md` still named an old production branch (Vercel now deploys `main`),
     and the database types are generated now (`supabase.types.ts`), not hand-written (#48).

161. **ESLint and Prettier** (`eslint.config.mjs`, `.prettierrc.json`; `pnpm lint`,
     `pnpm format`, both in `pnpm check` and CI).
     - **One ESLint config for the repo**: typescript-eslint's recommended rules
       everywhere, and Next.js's own config (`eslint-config-next/core-web-vitals`, with
       React and React Hooks rules) for `apps/web`. `eslint-config-prettier` turns off
       style rules, so the two never disagree.
     - **The first run found** unused imports and variables (removed) and one real bug:
       `AppShell` called `usePathname()` inside `.some()`, so the hook ran once or twice
       depending on the page. A full page load after deleting an account is intended, so
       that one rule is disabled on that line with a reason.
     - **React Compiler readiness rules are warnings for now** (`set-state-in-effect`,
       `refs`, `purity`): 19 places that work today, such as reading localStorage in an
       effect after hydration. Rewriting them is a refactor of its own; fix them when
       working in those files, then make the rules errors. `exhaustive-deps` stays a
       warning (5 places).
     - **Prettier**: single quotes, 120 characters (the code was already written about
       that wide; 100 would have changed more lines). Markdown, generated files, seeds,
       email templates and the NRMP source are left alone. The first format changed 209
       files, layout only.
     - `MapView` gets the list length but doesn't use it; its own Top menu picks how many
       pairs to show. Left as it was, with a comment.

162. **The final list page is split into files** (`apps/web/src/app/app/list/`). `list-view.tsx`
     was 1,400 lines; it's now about 440, and no file in the folder is over 450. Layout only:
     nothing a couple sees or does changed.
     - **Components** moved out as they were: rows and the column header (`list-rows.tsx`),
       the toolbar, the side cards (list settings, fees, checklist, trades), the
       available-pairs panel, the notices (held programs, rule clash, over-limit badge) and
       the save-version button.
     - **State moved into three hooks.** `useLocalList` holds what this page changed but the
       server copy doesn't have yet (settings, new moves, the slider's delayed save) and
       decides when the server copy wins (bug log #23). `useBrackets` works out the
       relationship brackets; `useBatchEdit` the batch remove and put back.
     - **The slider's delayed save lives in `useLocalList`**, next to the save counter it
       changes. React's lint rules don't allow a component to change a value a hook gave
       it, and the counter and the timer belong together anyway.
     - `ListView` itself keeps the drag and drop, moves, clashes and the shown order,
       because those share most of the page's state. Split them next if the file grows.

163. **The theme warm-up is split by step** (`apps/web/src/app/warmup/`). `warmup-flow.tsx`
     was 754 lines, the largest file in the app; it's now about 260 and keeps the step bar,
     the saved progress and the intro. Ranking (`warmup-rank.tsx`), this or that
     (`warmup-compare.tsx`) and the ordered themes (`warmup-themes.tsx`) moved out as they
     were. Layout only: nothing changed on screen. Its one lint warning (reading saved
     progress in an effect) is fixed with the other React warnings, in their own change.

164. **No lint warnings left; React's compiler rules are errors.** The 21 warnings from #161
     are fixed, and `set-state-in-effect`, `refs`, `purity` and `exhaustive-deps` now fail
     CI. Four patterns replaced them; use them in new code:
     - **Values only the browser knows** (time zone, settings saved on this device) are read
       with `useSyncExternalStore`, not set in an effect after mount: `useHydrated()` and
       `useNow()` (`lib/use-hydrated.ts`), `useSavedLook()` (`lib/use-saved-look.ts`), and the
       theme toggle reads its saved mode the same way. The server render, and so hydration,
       still sees the defaults; a component that mounts later gets the real value straight
       away instead of flashing the default.
     - **State that follows a prop** (a star, a program code, the board after a live update,
       the help panel closing on a new page) compares with the previous prop while rendering,
       React's documented pattern, instead of an effect.
     - **"Latest value" refs** for map and realtime callbacks are updated in a layout effect,
       not during render. The program map's partner colours read the same ref, so the map is
       still built once.
     - **Derived instead of reset:** the engine's `busy` flag is "the run for these inputs
       hasn't finished"; the brackets belong to the row they were measured for; the
       landing backdrop shows its still frame when motion is reduced. Nothing to clear.
     - The setup page is a server component, so its 30-day cut-off reads the clock in a
       small helper; the purity rule is about components that re-render in the browser.
     - The two unexplained `eslint-disable`s in `live.tsx` now say why.
     - Checked in a browser on a production build: theme toggle, theme try-out, warm-up
       (progress kept across a reload, Start Over, using a theme). `/warmup` sometimes logs
       a hydration mismatch (React #418) on `main` too, at the same rate; not this change.
       `MergeBackdrop` is fixed but not used on any page.

## Question tuning (December 2026)

165. **Easy comparisons first; no cap on answers; "done" at 95%**
     (`packages/engine/src/questions.ts`, `packages/engine/src/defaults.ts`,
     `compare/question-block.tsx`). Benchmarks: `packages/engine/src/bench/window.ts`, 12
     simulated couples per cell, 1 in 10 answers wrong, relevant τ over the top 100
     (lowest couple in brackets).
     - **Easy comparisons first.** A comparison is easy when the two pairs share a program
       (one partner's outcome is the same in both), or one pair is Together and the
       partners aren't at odds. "At odds" means each partner gets a better program in a
       different pair: one gains where the other gives way. Those questions are hard to
       picture and set a couple against each other. The engine asks easy comparisons while
       any is useful, then every open question, so no row is left that can't be asked.
       "Make a specific comparison" still allows any two pairs.
     - **The box shortcut.** Take an at-odds question between X and Y, and let S be the
       pair from their box (#117) that gives each partner their better program. When a rule
       already puts S above one of them, the engine asks S against the other one instead.
       Those two share a program. If S loses, the other pair is above both; if S wins, S is
       above both and X against Y is moot. Either answer settles the original question.
       The simpler question is asked even when its pairs are more than 20 rows apart. In
       the simulated couples, 32–49% of open questions are "Together, at odds", and about
       two thirds of those have this shortcut.
     - **At-odds questions with no shortcut** come last. They are the only direct way to
       learn how a couple weighs one partner's program against the other's. Within 80
       answers a couple gets 3.6 of them on average at 15 programs each, 0.9 at 25 and none
       at 40. The page marks them ("A harder one…"). The calibration template that asked
       one up front (#22) no longer fires.
     - **Results**, after 40 / 60 / 80 answers:

       | | 15 programs each | 25 | 40 |
       |---|---|---|---|
       | Every comparison (before) | 0.982 / 0.983 / 0.984 (0.945) | 0.982 / 0.982 / 0.983 (0.953) | 0.976 / 0.981 / 0.983 (0.926) |
       | Easy first + shortcut (now) | 0.984 / 0.986 / 0.987 (0.959) | 0.982 / 0.987 / 0.988 (0.967) | 0.971 / 0.976 / 0.979 (0.956) |
       | Random, every comparison | 0.957 / 0.964 / 0.965 | 0.985 / 0.986 / 0.986 | 0.976 / 0.978 / 0.983 |
       | Random, easy pool | 0.963 / 0.961 / 0.963 | 0.977 / 0.977 / 0.981 | 0.969 / 0.972 / 0.969 |

       Level or ahead at 15 and 25 programs, and the worst couple is better at every size.
       At 40 programs the mean is 0.004–0.005 behind, and the first 20 answers are slower
       (0.924 at 10 and 0.950 at 20, against 0.938 and 0.965). We accept that: the benchmark
       can't show the gain from questions that are easier to answer, and wrong answers are
       what hold the result near 0.98 (with no wrong answers, 25 programs reaches 0.992).
       The first row at 15 programs and 40 answers is #158's baseline (0.982). Raw τ at 15
       programs fell from 0.955 to 0.936; the difference is in moot orderings.
     - **A window that grows with the list was tried and not adopted.** The idea: a
       one-step trade-off (one partner up a program, the other down one) sits about as many
       rows apart as the lists are long, so look max(20, 1.5 × the longer list) rows apart
       instead of 20. With every comparison allowed:

       | Window | 15 programs each | 25 | 40 |
       |---|---|---|---|
       | 20 | 0.982 / 0.983 / 0.984 | 0.982 / 0.982 / 0.983 | 0.976 / 0.981 / 0.983 |
       | 30 | 0.981 / 0.983 / 0.985 | 0.978 / 0.982 / 0.982 | 0.973 / 0.977 / 0.982 |
       | Scaled (23 / 38 / 60) | 0.980 / 0.981 / 0.981 | 0.982 / 0.983 / 0.985 | 0.967 / 0.970 / 0.982 |

       With easy first and the shortcut, the scaled window gives 0.981 / 0.984 / 0.985 at
       15, 0.980 / 0.984 / 0.986 at 25 and 0.966 / 0.974 / 0.981 at 40: behind 20 rows
       almost everywhere. The shortcut already reaches the trade-offs outside the window.
       `QUESTION_WINDOW` stays 20; the bench keeps `--windows scaled`.
     - *The "done" rule in the next bullet and the known gap below are replaced by #173.*
     - **No cap on answers.** "Done" used to fire after 40 answers whatever the list looked
       like (`MAX_QUESTIONS`, removed). It now comes only from list confidence: at least
       90% of neighbouring rows in the top 100 settled. A row is settled by a rule, by a
       counted answer (also Too Close to Call, or an answer set aside in Conflicts: neither
       is asked again, so neither may hold "done" back), by being moot, or by the model
       being 95% sure of the order (`STOP_ORDER_CONFIDENCE`, was 0.9).
     - **Nothing useful left.** When the model is at least 95% sure of every open question,
       none is offered (`ASK_MIN_UNCERTAINTY`), and the page says so: "No more questions
       for now", with a way into a specific comparison. Couples can always keep answering
       after "done" while questions remain.
     - **Answers until "done"** (couples reaching it within 80 answers; median):
       15 programs 11 of 12, 56 answers; 25 programs 12 of 12, 25; 40 programs 5 of 12, 4.
       **Known gap:** on long lists "done" can fire after a handful of answers, when
       relevant τ is still about 0.9, and for other couples never. The rule only looks at
       neighbouring rows, which on long lists are mostly settled by rules or moot. Looking
       at the whole list (up to 300 rows) instead of the top 100 doesn't fix it: at 40
       programs the same couples are "done" after about 10 answers, and at 25 programs
       nobody is within 80. It needs a better measure; not changed here.
     - **Active against random.** On longer lists, random questions from the same pool do
       about as well as chosen ones once 40 answers are in; choosing helps most at 15
       programs. The pool's filters (20 rows, not rule-ordered, not moot) do much of the
       work, and the simulated couples are exactly the 12-parameter model, which any 20–40
       sensible answers pin down.
     - **Bigger simulated couples.** `simulatedInput(seed, perPartner)` scales its tiers
       with the list (drawn for 15 programs: 1–3 Tier A, 5–8 Tier B). The bench runs 15, 25
       and 40 programs each.
     - **Speed** (`src/bench/scale.ts`, 40 programs each, 1,680 pairs): choosing a question
       takes about 55 ms after the calibration questions and 90–110 ms during them (80–90
       ms before this change). The calibration search looks 40 rows apart; that is where
       the time goes. `src/bench/fuzz.ts`: 300 couples, no broken promises.

166. *(Replaced by #176.)* **The Tier A rule is tested with probe questions, and one answer against it turns it
     off** (`packages/engine/src/tier-a.ts`, `packages/engine/src/tier-a-probes.ts`,
     `packages/engine/src/graph.ts`). Changes #5 and #12: the rule is still on by default,
     but no longer taken on trust.
     - **Why.** "This or that" never asks about two pairs a rule already orders, so a
       couple who doesn't really hold the Tier A rule was never asked anything that could
       show it. Their list stayed wrong however many questions they answered.
     - **Probes.** After the 5 calibration questions, each partner with a hard Tier A rule
       gets up to `TIER_A_PROBES` (2) questions across it. A probe keeps the other
       partner's program the same in both pairs, so it is an easy comparison (#165): "is
       your Tier A program worth being farther apart than this other program of yours?"
       The Tier A pair is in a farther distance band, so only the Tier A rule orders the
       two. Of those, the engine asks the one the model doubts most. The page says what
       the question is checking.
     - **Dropping the rule.** One counted answer against a partner's rule turns it off for
       that partner only. There is no conflict to resolve. Two answers across it, none
       against, and the rule is confirmed and not probed again. The status (`off`,
       `strong`, `untested`, `confirmed`, `dropped`) is worked out from the answers each
       run and is not stored: change the answer and the rule comes back. Too Close to Call
       counts as an answer across the rule but not against it. An answer set aside in
       Conflicts doesn't count. The Compare page says when a partner's rule is off.
     - **Results** (`packages/engine/src/bench/tier-a.ts`, 12 simulated couples, 1 in 10
       answers wrong, relevant τ over the top 100 after 40 answers, 15 / 25 programs each).
       A couple either holds the rule or doesn't hold it at all:

       | The engine's rule | Couple follows the rule | Couple doesn't |
       |---|---|---|
       | Hard, never tested (before) | 0.984 / 0.982 | 0.833 / 0.722 |
       | Strong (score bonus) | 0.982 / 0.976 | 0.875 / 0.794 |
       | Off | 0.969 / 0.965 | 0.967 / 0.930 |
       | Hard, probed (now) | 0.975 / 0.972 | 0.967 / 0.928 |

       Probing costs a rule-following couple about 0.01 and brings a couple who doesn't
       follow it level with having no rule. A couple who follows the rule gets 3.8 probes on average; one who doesn't gets 2.4–2.7. Rules
       dropped: 18 of 24 and 21 of 24 for couples who don't follow the rule , and 3
       and 3 of 24 for couples who do. Those wrong drops are the 1 in 10 wrong
       answers: one slip turns the rule off. We accept that. The partner's Tier A programs
       still score highest, the page says the rule is off, and changing the answer brings
       it back.
     - **Tried: two answers against the rule before it is turned off** (`--drop-after 2`
       in the bench; the first answer against stands as an exception to the rule, and a
       partner gets up to three probes). Couples who follow the rule: 0.980 / 0.976, with
       0 and 1 of 24 rules wrongly dropped. Couples who don't: 0.944 / 0.911, with 15 and
       19 of 24 dropped, and the worst couple at 0.789 / 0.754 against 0.942 / 0.859 with
       one answer. It gains 0.005 for one group and loses about 0.02 for the other, more
       for the worst couple. A wrong drop is shown on the page and can be undone; a missed
       couple is silent. One answer stays.
     - **The cost of a wrong drop.** Over every ordering, moot ones included, a
       rule-following couple at 15 programs falls from 0.936 to 0.880 after 40 answers
       (lowest couple 0.586, was 0.865), below random questions (0.907). Three of the 12
       couples lose a rule to a wrong answer, and without it many Tier A pairs sit in the
       wrong place, mostly where the order can't change the match. On the orderings that
       can, it is the 0.984 to 0.975 above (lowest couple 0.902, was 0.959).
     - **Tried: skip a probe when the model is already sure it agrees with the rule.**
       Slightly better for couples who follow the rule (0.978 / 0.977), much worse for
       those who don't (0.904 / 0.836; only 15 and 14 of 24 rules dropped, and the worst
       couple is no better than with no probes). The model's own Tier A values make it
       sure in exactly the cases that need the question. Removed.
     - **Not chosen.** Making "strong" the default: better than hard for couples who don't
       follow the rule, but far behind probing. Probes that trade against the other
       partner's program (the prototype): they did no better (0.974 / 0.972 and 0.957 / 0.915),
       and they are at-odds questions (#165), the hardest kind to answer.
     - **Files.** The reachability helpers moved from `questions.ts` to
       `packages/engine/src/closure.ts` to keep it under 500 lines. `ENGINE_VERSION` is
       0.5.0: the same answers can now give a different list.

## Browser icon (December 2026)

167. **The browser icon is the two-circle mark, with no tile behind it.** The site had no
     icon, so tabs and Google results showed a blank globe. `apps/web/src/app/icon.svg`
     is the logo's two circles in the default look's sage and plum, filling the square so
     it still reads at 16 px. The overlap is drawn as its own shape, because an icon can't
     blend with what is behind it. The SVG switches to the dark-mode colours when the
     browser is dark. `favicon.ico` (16, 32, 48 px) is for browsers and crawlers that ask
     for it by name; `apple-icon.png` puts the mark on the page background, because iOS
     fills see-through corners with black. Both are drawn from the SVG by
     `apps/web/scripts/make-icons.mjs`. The icon does not follow the look a user picks:
     Google and bookmarks need one fixed image.

## Fixes from an end-to-end test (December 2026)

168. **Private tiers are hidden on the final list too.** #42 hides a partner's tiers in
     the UI, but only This or that and Conflicts did it. A row's details on the final list
     and the program picker in "Add pairs" showed both partners' tiers. Which partner to
     hide is now worked out in one place, `apps/web/src/lib/private-tiers.ts`
     (`hiddenTierSlot`), and the list bundle carries it (`hideTierOf`) to every pair the
     list draws. Still UI only (#62). Known gap: the text that explains a Tier A question
     or a dropped Tier A rule names the partner whose rule it is, which tells the other
     partner that a program is in Tier A.

169. **The dashboard counts answers the way This or that does.** The dashboard counted
     `comparisons` rows, so a question answered again (a specific comparison, a conflict,
     or each partner answering separately) counted twice: "43 answers" next to "42 answers
     so far". Both now use the engine's count: one per question, none for a question the
     partners still disagree on (#9). The open list is counted in the app
     (`countAnswers` in `apps/web/src/lib/lists.ts`); closed lists by the same rule in
     `list_draft_counts`, which still never sends a draft (#132).

170. **An answer set aside in a circle is not asked about again.** A set-aside answer stays
     as evidence for the model (#118), so "One more look" could ask about it straight
     after the couple had looked at it and chosen to set it aside. `findConflicts` now
     skips answers with an exception. The model still learns from them.

171. **Smaller fixes from the same test.**
     - **Short names.** Johns Hopkins All Children's (St Petersburg, FL) was "Hopkins
       Peds", the same as Baltimore. It is now "Hopkins All Children’s", and Bayview is
       "Hopkins Bayview".
     - **Database tests on a Supabase server.** `pg_cron` can only be created in the
       `postgres` database, and the tests build their own. The test setup now skips the
       `_schedule` migrations when the server has `pg_cron`; they only schedule jobs.
     - **Fuzz check.** The Tier A check in `packages/engine/src/bench/fuzz.ts` used the
       rule from the settings. Since #166 an answer can drop the rule, so it now checks
       the rule in force (`effectiveTierARule`).
     - **Prettier** ignores Playwright's output folders, so `pnpm check` passes after a
       local e2e run.

## Drags on the final list (December 2026)

172. **A drag that can't change the match is not a rule, and a newer drag replaces older
     ones** (`packages/engine/src/drags.ts`, `apps/web/src/lib/list-order.ts`). Changes
     #113 and #136: a drag is still replayed where it was dropped, but it is no longer
     always a rule.
     - **Why.** Every drag became a rule (#8, #113), and rules chain: "X above Y" plus
       "Y above Z" forces X above Z. A real list with 7 answers had five drags. Four of
       them moved a row past rows whose order could never change the match, and three of
       the five formed a circle with each other, so the couple had a conflict made only of
       their own drags.
     - **Arrangements.** When no rule orders the two pairs of a drag and a pair of their
       box (#117) is above both by rule, the drag is an arrangement (`graph.arranged`): the
       row is replayed where it was dropped and the readable order (#120) keeps it there,
       but no rule is added, so it can't clash with anything. Arrangements never clash with
       each other; the last one shows. If rules change so that the order starts to matter,
       the same drag counts as a rule again. Nothing extra is stored: it is worked out from
       the pins on every run, like the Tier A rule's status (#166).
     - **A newer drag replaces older drags.** When a drag goes against a chain of rules,
       the oldest link in the chain that exists only because of a drag is dropped
       (`graph.supersededPins`), and again until no chain is left or a chain has no such
       link. The couple moved this row last, so that is what they meant. Take the newer
       drag away (Undo) and the older ones count again. A drag against an answer or a
       built-in rule is still kept and still a conflict (#136). `proposeMove` allows the
       move and says how many drags it replaces; the page says "This replaces an earlier
       move of yours."
     - **Showing it.** Each row carries how many rows it can pass going up and down with
       the same match in every outcome (`freeSpan`, the same rule-based test). On the
       final list:
       - a small swap mark sits between two neighbours that can trade places;
       - opening a row, or dragging it, puts a dashed outline on the rows it can pass, and
         the row's details say how far it can move;
       - while a dragged row is over one of those rows it carries "Same match either way";
       - dropping it there says "Moved. This doesn't change where you match."
     - **Checked** by brute force in `apps/web/src/lib/list-order.test.ts`: dragging any
       row to either end of its free range gives the same match for every combination of
       programs each partner could get into, adds no rule and no conflict. On the list
       above, the conflict is gone and one of the five drags is still a rule.
     - **Not done.** The test for an arrangement asks for a pair that is above both *by
       rule*. The readable order also swaps rows when that pair is above both only by
       score, so some rows shown as "either order" in a row's "why" carry no swap mark; a
       drag across those is still a rule. Old drags without `moved_pair` are rules as
       before.
     - `ENGINE_VERSION` is 0.6.0: the same pins can now give a different list.

## Stopping (December 2026)

173. **"Done" when the model expects the top 100 to be 98.5% in order**
     (`packages/engine/src/stopping.ts`, `packages/engine/src/defaults.ts`). Replaces the
     "done" rule of #165 and closes its known gap. Benchmark:
     `packages/engine/src/bench/stopping.ts`, 24 simulated couples per size, up to 120
     answers, 1 in 10 answers wrong.
     - **Why the old rule failed.** It counted neighbouring rows in the top 100 that were
       settled, and asked for 90%. Before any answer, 15–17% of neighbouring rows are ordered
       by a rule and 55–67% are moot (55% at 15 programs each, 67% at 25, 64% at 40). So
       72–82% counted as settled with nothing learned, and a few lucky rows took a long
       list over 90%. The rows the model had to order itself were the small remainder, and
       rows further apart were not looked at. This confirms the guess in #165.
     - **The new measure** is the model's own estimate of relevant τ (#125) over every two
       rows in the top 100, not just neighbours. An ordering that can't change the match
       (moot) is left out. One fixed by a rule or a counted answer is right (also Too Close
       to Call, or an answer set aside in Conflicts, as before). Any other is worth
       2 × p − 1, where p is how sure the model is of the order the list has. "List
       confidence" is the average, and "done" is at 0.985 (`STOP_EXPECTED_TAU`).
     - **It tracks how right the list is.** Real relevant τ, by the model's estimate, over
       every answer of every couple:

       | Model's estimate | 15 programs each | 25 | 40 |
       |---|---|---|---|
       | 0.90–0.91 | 0.884 | 0.927 | 0.882 |
       | 0.93–0.94 | 0.933 | 0.949 | 0.928 |
       | 0.95–0.96 | 0.953 | 0.954 | 0.936 |
       | 0.97–0.98 | 0.963 | 0.964 | 0.966 |
       | 0.98–0.985 | 0.972 | 0.971 | 0.976 |
       | 0.985–0.99 | 0.977 | 0.973 | 0.984 |
       | 0.99 and up | 0.983 | 0.983 | 0.989 |

       The estimate runs about 0.01 high near the top, probably because it can't see the
       wrong answers (1 in 10) that the list has taken as rules. That is why the bar is
       0.985 and not 0.97.
     - **Rules compared.** Couples "done" within 120 answers; median answers to get there;
       relevant τ at that moment (lowest couple in brackets):

       | Rule | 15 programs each | 25 | 40 |
       |---|---|---|---|
       | Neighbours settled ≥ 90% (#165) | 21 of 24; 55; 0.981 (0.933) | 19; 33; 0.964 (0.832) | 6; 4; 0.908 (0.680) |
       | Same, leaving out rule-ordered and moot rows, ≥ 80% | 9; 104; 0.984 (0.966) | 2; 107; 0.990 (0.988) | 0 |
       | Same, rows up to 20 apart, ≥ 80% | 19; 82; 0.980 (0.933) | 9; 81; 0.983 (0.957) | 0 |
       | At most 50 useful questions left | 23; 61; 0.981 (0.930) | 20; 55; 0.978 (0.947) | 1; 48; 0.992 |
       | At most 25 useful questions left | 18; 79; 0.981 (0.932) | 11; 66; 0.984 (0.953) | 1; 68; 0.991 |
       | Expected τ, rows up to 20 apart, ≥ 0.95 | 24; 35; 0.975 (0.918) | 23; 46; 0.973 (0.932) | 10; 76; 0.981 (0.966) |
       | Expected τ, top 100, ≥ 0.97 | 24; 17; 0.964 (0.915) | 24; 27; 0.961 (0.891) | 22; 56; 0.948 (0.649) |
       | Expected τ, top 100, ≥ 0.98 | 24; 24; 0.969 (0.919) | 24; 39; 0.971 (0.932) | 17; 79; 0.966 (0.919) |
       | **Expected τ, top 100, ≥ 0.985 (now)** | 24; 35; 0.977 (0.922) | 23; 48; 0.976 (0.940) | 10; 76; 0.981 (0.966) |
       | Expected τ, top 100, ≥ 0.99 | 24; 50; 0.981 (0.928) | 20; 60; 0.978 (0.947) | 7; 113; 0.986 (0.972) |

       On the 12 couples per size the bar was not chosen on (seeds 13–24): 12 of 12 at 15
       programs (0.978, lowest 0.963), 12 of 12 at 25 (0.974, lowest 0.947), 4 of 12 at 40
       (0.978, lowest 0.966).
     - **Why not the others.** Leaving rule-ordered and moot rows out of the count fixes
       the early "done" but almost never fires on long lists: a list always has near-equal
       rows the model stays unsure of, and they cost nothing. Counting useful questions
       has the same fault. Expected τ doesn't: a near-equal pair is worth about 0 either
       way, not a failure. Expected τ over rows up to 20 apart at 0.95 does as well as the
       top 100 at 0.985; we took the top 100 because it is the number the benchmarks
       measure. A bar of 0.99 gains 0.004 at 15 programs for 15 more answers.
     - **Long lists: "done" is rarer because the list is less right.** At 40 programs each
       mean relevant τ is 0.940 after 40 answers, 0.963 after 80 and 0.970 after 120, and
       13 of 24 couples are at 0.97 or better after 120. "Done" fires for 10 couples, at
       0.981 on average and never below 0.966. The 14 it doesn't fire for end at 0.960. That is the
       learner being slow on long lists, not the stopping rule; it needs its own work.
       "Done" is not final on long lists: after it first fires at 40 programs, it holds
       at 64% of later answers (98% at 15 programs, 92% at 25), because relevant τ itself
       moves as answers come in.
     - **Not tried:** asking that "done" hold for several answers in a row. The status is
       worked out from the current list alone, and the page shows it as it is.
     - **Kept.** No cap on answers and no minimum: "done" comes only from the list.
       Couples can keep answering after it. "Nothing left to ask" (`ASK_MIN_UNCERTAINTY`)
       is unchanged, and with nothing open the list is done.
     - **On the page** "List confidence" is now this number, so it starts higher (about
       86–91%) and "done" is at 98.5%. The words on the page are unchanged.
     - **Files and bench.** `learningStatus` moved from `questions.ts` to `stopping.ts`,
       with `stoppingStats` (the counts behind every rule above). `STOP_ADJACENT_FRACTION`
       is gone. `simulateCouple` reports `relevantAtDone` and takes an `observe` hook;
       `src/bench/window.ts` prints "done: rel tau" and no longer has the "done (whole
       list)" columns. Speed (`src/bench/scale.ts`): the status takes 2–8 ms up to 40
       programs each and 23 ms at 60.

174. **"Free" becomes "free in beta for the first 50 couples".** The landing page, the
     thank-you card, the About page and the Terms no longer say Pairwise is simply free.
     - **Why.** A paid unlock is planned (idea so far: a few programs each for free, one
       payment per couple for the rest). Copy that promises "free" would be a broken
       promise then.
     - **Copy only.** Nothing counts couples or charges anyone yet. The first 50 couples
       are to be kept free when a paywall ships.
     - The Terms no longer call Pairwise a "free" tool, say paid features may come later,
       and carry a new effective date. Tips still buy nothing.

175. **Instagram videos on the landing page; the CSP allows Instagram frames there only**
     (`components/landing/reels.tsx`, `next.config.ts`). A "Follow us" panel shows, in a row
     that scrolls sideways, two of our reels, "How Pairwise Works" and "Meet the Creators". This loosens #98.
     - **What is allowed.** `frame-src https://www.instagram.com`, on `/` only. Every other
       page keeps the old policy, so no frame can load where rank lists are. Still no
       third-party scripts: the frame is Instagram's `/reel/<code>/embed/` page, not its
       `embed.js` snippet.
     - **Press play first.** Each video is a card with a play button; the frame is added
       only on that click. So a visitor who just reads the page sends nothing to Meta, the
       page stays fast, and the privacy policy's "no cross-site tracking cookies" stays
       true for them. The policy has a new line saying what happens on play.
     - **Not chosen.** Hosting the video files ourselves (no change to #98, no Meta at all,
       but needs the original files and loses the link to the post); Instagram's script
       embed (tracking on every visit, and it needs their script).
     - **Covers** are copies of each reel's cover image, kept in
       `components/landing/reel-covers/`. Instagram's own image addresses are signed and
       expire, and the CSP allows no outside images. A new reel needs its cover saved there.
     - The cards are a fixed 340 × 640 because, without Instagram's script, the frame can't
       report its own height.

176. **The Tier A rule is removed, and its probe questions with it** (`graph.ts`,
     `questions.ts`, `scoring.ts`). Replaces #5, #6 and #166. Tiers now only set the
     starting score (A 1.4, B 1.0, C 0.3), and answers move it. The Tier C rule went the
     same way in #126.
     - **Why.** The rule put a far-apart Tier A pair above every closer pair without Tier
       A until a probe turned it off. For couples who care about distance that was wrong
       from the start, and it stayed wrong for anyone who stopped before the probes, which
       came after 5 other questions. We also didn't like asking the probe questions.
     - **Results.** 12 simulated couples, 15 programs each, 1 in 10 answers wrong. How
       often the list matches a couple somewhere other than their true list would, after
       10 / 40 answers. These couples don't hold the rule:

       | How much distance matters to them | Rule, probed (before) | No rule (now) |
       |---|---|---|
       | Not at all | 26% / 10% | 33% / 18% |
       | As much as the model assumes | 12% / 4% | 10% / 4% |
       | Twice that | 18% / 6% | 12% / 4% |
       | Four times that | 22% / 9% | 14% / 4% |

       Couples who do hold the rule: 7% / 4% before and 10% / 4% now at the model's
       distance cost, 13% / 3% and 13% / 6% at twice it.
     - **What it costs.** Couples who don't care about distance do worse. "Done" comes
       later: for couples drawn from the model, a median of about 60 answers, where couples
       who held the rule reached it after about 40 (one of the 12 now doesn't reach it in
       80).
     - **Tried: a wider A–B gap in the starting score to make up for it** (A at 1.6 or
       1.8). It helps couples who don't care about distance and hurts the rest. Kept 1.4.
     - **Not chosen.** Asking the probes first, before the calibration questions: it got
       much of the gain, but keeps the questions we didn't like.
     - **Kept.** `isTierClash` questions (each partner has Tier A in a different pair) are
       still boosted. Tier descriptions on the Rank page are unchanged: they say what a
       tier means to the couple, as they did after #126.
     - **Saved data.** An old `tierARule` or `tierAPriority` in a couple's settings is
       ignored, so nothing needs migrating. Open lists reorder the next time they are
       worked out; saved versions keep their rows. The activity feed still has labels for
       old changes to those settings. `ENGINE_VERSION` is 0.7.0.

177. **Each partner says how much being together matters, and the model starts there**
     (`DISTANCE_LEVEL_PEN` in `defaults.ts`, `learning.ts`, `distanceStart` in
     `engine-input.ts`, `distance-question.tsx`). One question with five answers, from "My
     program comes first" (1) to "Being together comes before everything" (5).
     - **Why.** Every couple started from the same distance penalties. Most early errors
       came from that guess being wrong for the couple.
     - **What it does.** It sets the prior centers of the three distance penalties, nothing
       else. It is not a rule: answers move it. Level 2 is the old default, so a couple who
       hasn't both answered gets exactly the list 0.7.0 gave them. `ENGINE_VERSION` is 0.9.0.
     - **Level 5 counts only Together pairs as together** (30 miles unless the couple changed
       it). A commutable pair starts below every Together pair.
     - **Results.** 24 simulated couples, 25 programs each, 1 in 10 answers wrong. How
       often the list matches a couple somewhere other than their true list would, after
       0 / 10 / 40 answers:

       | Their true level | Started at 2 (before) | Started at their level |
       |---|---|---|
       | 1 | 72% / 41% / 22% | 21% / 11% / 4% |
       | 3 | 19% / 13% / 8% | 15% / 12% / 7% |
       | 4 | 21% / 14% / 8% | 13% / 10% / 6% |
       | 5 | 26% / 13% / 9% | 9% / 8% / 6% |

       Level 1 gains by far the most. At 15 programs the gains for levels 4 and 5 are bigger
       (35% to 13% and 40% to 8% before any answers).
       Run it with `src/bench/distance.ts --engines learned --worlds none --levels 1,2`.
     - **Partners who differ** start at the lower answer. When a couple misjudged
       themselves, starting too high cost more than starting too low from level 2 up.
     - **Two or more levels apart** (`distanceUnsure`): the prior on the penalties is wider
       (log-sd 1.4, not 0.8) and all 5 calibration questions are about distance. 12 couples
       with 15 programs who started at the lower level, how often the list matches them
       somewhere else, after 10 / 40 answers:

       | Started at → truly | Usual start | Looser start (now) |
       |---|---|---|
       | 1 → 2 | 26% / 11% | 16% / 6% |
       | 1 → 3 | 38% / 14% | 22% / 6% |
       | 2 → 2 | 10% / 4% | 13% / 4% |
       | 2 → 3 | 12% / 4% | 12% / 6% |
       | 2 → 4 | 14% / 4% | 12% / 5% |
       | 3 → 4 | 11% / 5% | 9% / 4% |

       The gain is almost all at level 1. **Tried:** 10 distance questions first instead of 5
       (no gain after 10 answers, worse after 40), and a log-sd of 2.0 (better from level 1,
       worse from level 2: 14% / 10%).
     - **Required, but only your own answer holds you up.** "Next" on Setup waits for it, and
       This or that shows the question first. The final list and versions never wait. The risk
       is people clicking anything to get past; nothing is preselected.
     - **No relationship labels.** "Married" doesn't say what a couple would give up.
     - **Stored as two columns on `couples`**, not in `settings`: either partner may write
       settings. Only `answer_distance()` writes them, and only the caller's side. Hiding an
       answer until both are in is done by the app; the row is readable by both, like private
       tiers (#42). `loadCoupleBundle` doesn't send a lone answer to the browser.
     - **Restoring a version** doesn't bring back an old starting level: `settingsFrom`
       always works it out from the two columns.
     - **Apply the migration before the app deploys.** Without it nobody can save an answer,
       and This or that waits for one.
     - **Not tested on real couples.** The simulations assume people pick the level that fits
       them.
178. **An invite link creates an account only if our server emailed it** (migration 27,
     `send-invite`). `join-invite` (#146) takes the link as proof of owning the address, but
     `create_invite` returns the token to whoever calls it. A signed-in person could call it
     directly for any address without an account, and sign in as that person.
     - **`invites.emailed_at`** is set by `send-invite` with the service role, once Resend has
       accepted the email. `invite_for_join` calls every other link invalid.
     - **Other links still work, after signing in** with an emailed code: ones sent before
       this, ones made in local development, or if marking fails. `invite_preview` says
       `has_account` for all of them, so it can't be used to look up who has an account.
     - **Not chosen:** taking `create_invite` away from signed-in users. Safer still, but
       `send-invite` runs it as the caller so its checks apply, and local development uses it.

179. **On phones, the list bar and the step rail are one row.** Inside a list, a phone
     now shows a back arrow, "List N" and the four steps as numbered circles in a single
     54 px row. Only the current step shows its name.
     - **Why.** The two bars took about 150 px (the list bar wrapped to two or three
       lines, and the rail scrolled sideways with "Final list" cut off). On This or that
       this pushed the question off the first screen. It is step 1 of
       `docs/phone-compare-conflicts-spec.md`.
     - **Left out on phones:** the list name, the "last saved" chip and the Versions
       link. The dashboard shows all three, and the final list links to Versions.
     - **Sizes.** The back arrow and the current step are 44 px tall and wide. The other
       steps are 44 px tall and 36 px wide: four at 44 px, plus "List N", do not fit in
       358 px next to the current step's name.
     - **640 px and up** is unchanged. Both versions are in the page; the one not shown is
       `display: none`, so screen readers and tests see one.
     - `apps/web/src/components/progress-rail.tsx` (`PhoneListBar`).

180. **A phone-size pair card that is the button.** `PairCompact` shows a pair in about
     140 px: per partner the short name, "Name · City" and "#rank · tier", with the
     distance chip between. Step 2 of `docs/phone-compare-conflicts-spec.md`; no page uses
     it yet.
     - **Why.** Two large cards are about 920 px on a phone, so answering a question means
       scrolling. Two compact cards are 280 px.
     - **Left off the card:** the map and the full program name. "Show maps and full
       names" puts both back on both cards and is remembered on the device
       (`lib/use-pair-details.ts`, the same pattern as the saved look, #164).
     - **The whole card is the button.** A real `<button>` covers the card and is named
       "Choose this pair: X and Y". The card's content sits under it, not inside it, since
       a button can't hold a map. That is also why the details switch is its own control
       and not a tap on the distance chip.
     - **Tiers** follow the private-tiers rule (#168): a hidden tier is not shown.
     - `apps/web/src/components/pair-compact.tsx`.

181. **On phones, This or that and Resolve conflicts are one screen each, and a tap is the
     answer.** Steps 3 to 5 of `docs/phone-compare-conflicts-spec.md`. Below 640 px:
     - **This or that:** the title with a "?" (opens "How to answer these" in a panel), one
       line of prompt, "List confidence" as one thin line (tap it for the full sentence),
       two compact cards (#180), then "Too Close to Call", "Later", a flag toggle and, after
       an answer, an undo icon. At 390 px wide the cards and the answer row end at about
       660 px. "Show Maps and Full Names" and "Make a Specific Comparison" sit just below.
     - **A tap on a card saves at once.** The card fills for 300 ms (not with "reduce
       motion"), then the next question shows. Nothing takes a tap while a card is filled
       or the list is recalculating, so a double tap is one answer.
     - **Every answer shows "Saved. Undo"**, also for Too Close to Call and Later, because a
       tap is easy to make by mistake. Undo of Later is new (`undeferQuestion`). A new one
       of these toasts replaces the last (`group` on a toast), so they don't pile up.
     - **Toasts sit at the top on phones.** At the bottom they covered the answer buttons
       for six seconds after every answer. 640 px and up is unchanged.
     - **Resolve conflicts:** one conflict per screen with "Conflict 1 of 2" and Previous
       and Next. A circle is ordered with two 44 px arrows per row, with no dragging: a drag
       fights the page scroll on a phone, and a circle is three to five rows. What the
       order sets aside is one line (`dropSummary`) that opens to the detail. A disagreement
       or a second look is two compact cards you tap, and "Too Close to Call".
       "Exceptions you’ve made" is one closed row. "Back to Questions" is left off; step 2 in
       the list bar goes there.
     - **Conflict choices can now be undone, at every width.** There was Undo only for a
       saved order. Settling a disagreement adds one shared answer, so Undo deletes it and
       the disagreement comes back. A second look returns what it changed (the old answer,
       its lock and its pins), and `undoAnswerAgain` puts that back. No schema change.
     - **One copy in the page, picked by width** (`lib/use-is-phone.ts`), not two with one
       hidden: these layouts are different controls, and two copies would mean two maps
       and doubled test ids. It is false on the server and while hydrating; both pages
       show a loading block until the engine answers, so the desktop layout doesn't flash.
       Plain styling still uses `sm:` classes (as #179).
     - **Not from the spec:** the help opens in its own panel, not the header's Help; the
       conflict counter is a line above the title, where it doesn't force a wrap; the "or"
       between cards is a thin line. Below 360 px "Later" is its icon only.
     - **Desktop is unchanged**, apart from Undo on conflict choices.
     - `apps/web/src/app/app/compare/phone-compare.tsx`,
       `apps/web/src/app/app/conflicts/phone-conflicts.tsx`.

182. **On phones, the floating Feedback button is off This or that and Resolve conflicts.**
     There a tap on a pair is the answer (#181), and the button sat on the second card or
     the answer row, so a tap could open Feedback. The footer now has a "Feedback" link on
     every page that opens the same panel. 640 px and up, and every other page, keep the
     floating button. `apps/web/src/components/feedback-button.tsx` (`FeedbackLink`).

183. **A dropdown keeps its value when React resets the form.** React resets a form after its
     action runs. Controlled text fields and radios come through that, but a `<select>` goes
     back to the option marked `selected` in the page, or the first one that can be picked. On
     Setup, saving your specialty switched the box to the first specialty in the list, and
     pressing Save again stored it. `Select` now keeps the option that matches `value` marked,
     so a reset changes nothing, in every form. Use `Select`, not a bare `<select>`.
     - `apps/web/src/components/ui/field.tsx`; its test needs a DOM, so `jsdom` is a dev
       dependency, turned on for that file only.

184. **"No unresolved conflicts" means everything on the Conflicts step.** The final list's
     checklist (and the printed one) only looked for circles, so a couple with 20 open
     disagreements saw a green check. It now counts what the Conflicts step shows: circles,
     disagreements and second looks (`FinalList.conflicts`). The floating notice about a clash
     is still only about circles.
     - A disagreement about a program since removed is no longer a conflict. It showed as a
       card with nothing to choose, and would have kept the check from ever passing. The
       answers are kept, so it comes back if the program does.
