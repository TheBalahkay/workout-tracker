# Workout Tracker

Mobile-first, multi-user strength/hypertrophy tracker for the owner and a small group of friends.
~99% of usage is on a phone at the gym — optimize every flow for one-handed, low-signal use.

## Status

Rebuild in progress. The original Google Apps Script app (Code.gs + Index.html) lives in
`archive/` (gitignored, local-only) for reference when porting logic — progression, PR detection,
streaks, strength standards. `archive/` also holds personal exports and unrelated notes; never
commit anything from it.

## GitHub identity (personal project — never use the Comcast account)

- Repos: `TheBalahkay/workout-tracker` (public, app code) and `TheBalahkay/workout-data` (private, backups)
- The machine's default `gh` account and SSH key are the Comcast work account. Run gh/git network
  commands with `GH_TOKEN="$(gh auth token --user TheBalahkay)"`; the remote is HTTPS so pushes go
  through the gh credential helper using that token. Do not `gh auth switch` globally.
- Commit author: `TheBalahkay <158695522+TheBalahkay@users.noreply.github.com>`

## Decided stack

- Vite + React + TypeScript, plain CSS (CSS modules), PWA via vite-plugin-pwa
- Hosted on GitHub Pages, deployed by GitHub Actions on push to `main`
- Supabase project: `https://txkxrvrnpcdwnofinkxp.supabase.co` (ref `txkxrvrnpcdwnofinkxp`).
  Only the URL and publishable/anon key may appear in the client or repo; service-role keys and the
  DB password never get committed.
- Supabase CLI: run via `npx -y supabase@<pinned version>` (account balahkay.b@gmail.com, already
  logged in via keychain). The Comcast network re-signs TLS with its own CA, which Node rejects
  ("Transport error"); always set `NODE_USE_SYSTEM_CA=1` for the CLI and any Node network tooling.
- Supabase (NEW dedicated project — never touch other projects in the account, e.g. "dnd beta"):
  Postgres, Google OAuth, row-level security (everyone can read shared data, users write only their own rows)
- Schema managed as SQL migrations in `supabase/migrations/`
- In-progress workout persisted locally on every tap; synced when online
- PRs and streaks are derived from logged sets, not stored separately
- Vitest for domain logic (progression, PRs, streaks, standards)
- Nightly GitHub Action backs up the database to a private data repo (data ownership)

## Commands

- `npm run dev` — local dev server
- `npm run check` — typecheck (`tsc -b`) + lint (oxlint) + tests (Vitest). Run before every commit.
- `npm run build` — production build into `dist/` (base path `/workout-tracker/`)
- Add dependencies with `npm install --before="$(date -u -v-7d +%Y-%m-%dT%H:%M:%SZ)" <pkg>` so only
  releases at least 7 days old resolve. Keep the dependency list lean.
- Deploys: GitHub Actions (`.github/workflows/deploy.yml`) builds and publishes to
  https://thebalahkay.github.io/workout-tracker/ on every push to `main`.

## Code layout

- `src/domain/` — pure TypeScript domain logic (progression, e1RM, PRs, streaks, standards), each with
  a colocated `*.test.ts`. No React or Supabase imports here.
- Styling: global tokens in `src/index.css`, component styles in colocated `*.module.css`.
  Mobile-first: 48px minimum tap targets, respect safe-area insets.

## v1 scope

Today/logging, History, Progress charts, Routines editor, Body weight, Group/leaderboards,
Strength standards, Learn + BMR calculator.

Deferred: Cardio — to be redesigned as its own section later. Keep the data model open to
non-strength activity types.
