# Decisions: what's true today

`DECISIONS.md` is the full history: 159 numbered entries in the order they were made,
and later ones often change earlier ones. This page is the short version: the rules
that hold **now**, each linked to the entries to read for details. When the two
disagree, the newer numbered entry wins; fix this page.

**Keep it current.** When a new `DECISIONS.md` entry changes something below, update
the bullet here in the same PR. If it replaces an older entry, add a row to
[Replaced entries](#replaced-entries) and mark the old entry in `DECISIONS.md`.

## Ranking engine (`packages/engine`)

- **Two layers.** Hard rules form a graph the score can never break; a learned score
  orders everything else (#16).
- **Hard rules:**
  - common sense ("dominance"): at least as good for both and no farther apart goes higher (#4, #11);
  - No Match pairs go last, in a fixed order, unless the couple turns that off (#12, #114);
  - **every counted answer is a rule** (#118). There is no "strong preference" answer (#124);
  - manual drags are pins, replayed where they were dropped (#113, #136). A drag between
    two pairs whose order can't change the match is not a rule, and a newer drag replaces
    older drags it goes against (#172).
- **Tiers outrank ranks** within a partner's list (#2). There are **no tier rules
  between pairs**: tiers set the starting score and answers move it. A Tier A rule and a
  Tier C rule were both tried and removed (#126, #176). Questions where each partner has
  Tier A in a different pair are still asked early (#126).
- **Learning:** 12 parameters, particle filter with resample-move, seeded so a saved
  version reproduces exactly (#16–#19, #25). Per-program values were built and left off
  (#119). "Scenarios" were tried and dropped (#158).
- **Starting level on distance:** each partner answers "How much does being together
  matter to you?" (1 to 5) privately, and must before This or that. The lower answer sets
  the distance penalties the model starts from. Two or more levels apart, it starts looser
  and the first 5 questions are all about distance. It is never a rule, and until both
  have answered the start is level 2 (#177).
- **Questions:** 5 calibration questions first (#22), then the most uncertain ones
  near the top, among pairs up to 20 rows apart (#20, #23). **Easy comparisons come
  first:** the two pairs share a program, or one is Together and the partners aren't at
  odds. A question that sets the partners at odds is swapped for the shared-program
  question that settles it when there is one; the rest come last (#165). Questions whose
  answer can't change the match ("moot") are never asked (#112, #117).
- **Stopping:** "list confidence" is how much of the order that matters the model expects
  to be right, over every two rows in the top 100. Moot orderings are left out; ones fixed
  by a rule or an answer count as right. "Done" is at 98.5%. There is no cap on answers,
  and couples can keep answering after "done". When the model is near-certain of every
  question left, none is offered (#165, #173). On long lists "done" comes late or not at
  all, because the list gets right more slowly (#173).
- **Conflicts:** circles and rule breaks are shown, never block the list (#10), and are
  resolved with rule exceptions (#69, #118). Disagreements between partners don't count
  until settled (#9, #68). An answer set aside in a circle isn't asked about again (#170).
  The final checklist counts everything open on the Conflicts step, not only circles; a
  disagreement about a removed program isn't a conflict (#184).
  The dashboard and This or that count answers the same way: one per question (#169).
- **The list** is the engine's full order, up to 300 rows (#72, #73), shown in a
  readable order that matches exactly the same way (#120). Unreachable rows are flagged
  (#117).
- **Unknown distance counts as apart** (#3). Locations are city-level for directory
  programs (#105).
- **NRMP numbers live in `rules.ts` and are unverified** (`lastVerified: null`) (#1).
- Performance: the engine runs in a Web Worker in the browser (#65); the graph build
  was rewritten for speed (#153).

## The app (`apps/web`)

- Next.js 16 App Router: server components read, server actions write (#53).
  Hand-written shadcn-style UI (#54). Branding in `apps/web/src/brand.ts` (#55).
- **Flow:** Setup and Programs once, then a dashboard of lists; inside a list: Rank,
  This or that, Conflicts, Final list (#130). On phones the list bar and the steps are
  one row (#179), This or that and Conflicts fit one screen each, a tap on a pair is the
  answer, every answer can be undone, and toasts sit at the top (#181).
- **Lists and versions:** one open list per couple, shared by both partners; other lists
  are parked as JSON drafts (#132). Versions are numbered X.Y and frozen; saving runs the
  engine on the server (#77, #131). Restore saves the current state first (#78).
- **This or that** includes "Make a specific comparison", which replaced Explore (#134).
  It tells couples how to answer (#157). Questions can be deferred or flagged (#123).
- **Final list:** dragging against an answer or a built-in rule keeps the move and opens
  a conflict (#136). Rows that can trade places without changing the match are marked,
  and a drag among them says so and is never a conflict (#172).
  "Try an outcome" simulates the match (#121). Export is CSV and a printable PDF page (#80).
- **Private tiers** are hidden in the UI only; both partners' rows are readable (#42, #62).
  Every page that shows tiers hides them, the final list included (#168). A partner's answer
  on distance is hidden the same way until both have answered (#177).
- **One way to show a pair**, in four sizes (#128). Short names are derived, and each
  person can set their own (#115, #129). A fifth, phone-size card is the button itself
  and leaves out the map and full names unless asked (#180).
- **Looks:** 16 font and colour combinations, picked in the warm-up, saved on the device
  (#140). The default is Sage & Plum (#127). Landing page: #142.
- **Dropdowns** use `Select`, which keeps its value when React resets a form (#183).
- **Accessibility:** axe on every page in light and dark mode; colour is never the only
  signal (#75, #93, #96).
- **Security headers:** strict CSP, no third-party scripts (#98). One exception: the landing
  page may frame Instagram's video player, loaded only when a visitor presses play (#175).

## Accounts, sign-in and invites

- **Email only.** No Google sign-in for users (#135). Each email has a link *and* a
  6-digit code (#145, #149); the code is in the subject and signs you in by itself (#151).
  The link opens a page with a button, so mail scanners can't use it up (#143).
- Sign-out is per device (#150). The sign-in address is remembered on the device (#151).
  We recommend personal email addresses (#148).
- **Beta cap:** new accounts are limited; invited partners always get in (#144,
  `docs/deploy.md`).
- **Invites work like joining a party.** Accepting moves you out of your current couple,
  and your own list comes with you (#116, #152). New partners join in one press via the
  `join-invite` edge function, only from a link our server emailed (#178); existing accounts accept from an in-app banner (#146). Invites
  can be declined (#154). There are no copyable invite links except in local development
  (#152). A couple ending closes its invites (#155).
- **A program list belongs to its person**, saved when a couple ends (#116).
- Leaving dissolves the couple; it's deleted after 30 days (#41, #95).
- Dev-only password sign-in exists for tests and is never on in production (#57).

## Data and database

- **Programs come from the NRMP Main Match directory:** one program per track, official
  codes win, only rankable tracks (#100–#108). Fellowships (SMS) aren't loaded (#110).
- **Metro areas (CBSA) are not assigned yet**; "same metro" falls back to distance (#91).
- Couple-added programs are private until an admin approves them (#34, #84, #89).
  Admins merge duplicates and import CSVs (#85–#90).
- **Row-level security** everywhere; membership changes only through security-definer
  functions (#39, #51).
- **Types are generated:** `packages/db/src/supabase.types.ts` comes from
  `supabase gen types`. Regenerate it after every migration;
  `packages/db/src/database.types.ts` holds friendly names on top (#48 is out of date).
- Hosted Supabase project, publishable key only, no service-role key in the app (#50, #111).
- **Deployed** on Vercel from `main` (`docs/deploy.md`; #99 is out of date).
- Tooling: CI, migration and doc checks, the feature map (#159); ESLint and Prettier (#161),
  with React's compiler rules as errors and their replacement patterns (#164).

## Replaced entries

Entries whose main point no longer holds. Read the newer entry instead.

| Entry | What it said | Now |
|---|---|---|
| #5, #6, #12 (part), #69 (part) | A Tier A rule (hard or "strong"), and a question about whose Tier A comes first | No Tier A rule; the score and answers decide (#176) |
| #166 | The Tier A rule is probed, and one answer against it turns it off | Rule and probes removed (#176) |
| #113, #136 (part) | Every drag is a rule; a drag against any rule is a conflict | A drag that can't change the match is not a rule; a newer drag replaces older drags (#172) |
| #8 | Pins come only from the `pins` input | Every counted answer is also a rule (#118) |
| #165 (part) | "Done" when 90% of neighbouring rows in the top 100 are settled | "Done" when the model expects the top 100 to be 98.5% in order (#173) |
| #22, #23 (part) | Any open pair within 20 rows can be asked; one calibration question trades partner against partner | Easy comparisons first, with the box shortcut (#165) |
| #29 | 57 hand-entered seed programs | Geocoded (#83), then merged into NRMP tracks (#100–#106) |
| #38, #49 | No Supabase project; two pieces untested | Hosted project, both pieces checked (#50) |
| #48 | Database types are hand-written | Generated into `packages/db/src/supabase.types.ts` |
| #56 | Copyable invite link when email isn't set up | Email only, except local development (#152) |
| #57 (part) | Real users sign in with magic links or Google | Email only: link or code (#135, #145, #151) |
| #63 | User-added programs come later | Built (#84) |
| #67 | "I'm certain" locks an answer and pins it | No strong preference; every answer is a rule (#124) |
| #74 (part) | A blocked drag is refused unless overridden | The move is kept and becomes a conflict (#136) |
| #82 | Map, activity and account pages not built | Built (#93–#95) |
| #97, #135 (part), #141 | Earlier landing pages | Landing page v2 (#142) |
| #99 | Deploy prepared, not done | Deployed on Vercel from `main` |
| #122 | Explore page | Merged into This or that (#134) |
| #125 (part) | Tier C rule | Removed (#126) |
| #145 (part) | Codes of 6–10 digits | Exactly 6 digits (#149) |
