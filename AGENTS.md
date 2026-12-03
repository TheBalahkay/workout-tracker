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
- Supabase (NEW dedicated project — never touch other projects in the account, e.g. "dnd beta"):
  Postgres, Google OAuth, row-level security (everyone can read shared data, users write only their own rows)
- Schema managed as SQL migrations in `supabase/migrations/`
- In-progress workout persisted locally on every tap; synced when online
- PRs and streaks are derived from logged sets, not stored separately
- Vitest for domain logic (progression, PRs, streaks, standards)
- Nightly GitHub Action backs up the database to a private data repo (data ownership)

## v1 scope

Today/logging, History, Progress charts, Routines editor, Body weight, Group/leaderboards,
Strength standards, Learn + BMR calculator.

Deferred: Cardio — to be redesigned as its own section later. Keep the data model open to
non-strength activity types.
