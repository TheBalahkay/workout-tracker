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
- Do NOT add `Co-Authored-By` or "Generated with" trailers — commits are attributed to the owner only.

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

## Database workflow

All Supabase CLI commands need `NODE_USE_SYSTEM_CA=1` and use `npx -y supabase@2.122.1` (v3 fails
on this network). The repo is already linked to the project.

- New schema change: add `supabase/migrations/<UTC timestamp>_<slug>.sql`; never edit an applied migration.
- `db push --linked --dry-run`, then `db push --linked --yes`
- `db advisors --linked` after every schema change — fix all findings except Supabase's own
  `rls_auto_enable`.
- Ad-hoc SQL: `db query --linked "<sql>"` (or `-f file.sql`)
- Model: `profiles` is the identity table (imported people exist before they sign in);
  `profiles.auth_user_id` links on first Google sign-in by email via `private.handle_new_user()`.
  Sign-up is rejected unless the email is in `members`. RLS helpers live in the `private` schema.
- Legacy import: `scripts/import_sheet.py` turns the Sheet `.xlsx` into SQL in `archive/` (never
  commit its output). Victor's 9 legacy runs (Conditioning tab) were imported as `Run` cardio via a
one-off generated `archive/victor_runs.sql` (deterministic UUIDs, idempotent).

## Research

Web research runs through the `web-research-curl` skill (`~/.config/devin/skills/web-research-curl/`):
headless curl search (DuckDuckGo + Bing), page/PDF reads and OpenAlex papers, from any terminal
(T3 Code included). The cmux `web-research` skill is only for JS-heavy pages or Gemini inside cmux.
Viewing and testing the app itself uses the T3 Code browser (`preview_*` tools). **Log every load-bearing finding (with its source) in `docs/research/`** —
one file per topic, indexed in `docs/research/README.md`, committed — so research never has to be redone.
End each topic with a short "Decisions for Iron" list. Never put personal data in those notes.

## Code layout

- `src/domain/` — pure TypeScript domain logic (progression, e1RM, PRs, streaks, standards), each with
  a colocated `*.test.ts`. No React or Supabase imports here.
- `src/data/appData.ts` — one parallel fetch of the signed-in user's data via TanStack Query, cached
  in localStorage for instant/offline startup; `buildIndex()` gives config/history lookups.
- `src/workout/` — workout draft (localStorage store, `useSyncExternalStore`), saving via the
  `save_session` RPC (atomic, idempotent by client-generated UUIDs), and an offline outbox.
  Only checked-off sets are saved.
- `src/data/insights.ts` — derived per-lift timelines, PR counts, XP/level and standards ranks
  (shared by Progress, History and Standards). `src/data/groupData.ts` + `groupInsights.ts` — everyone's
  data for the Group tab and copying friends' routines. `src/data/mutations.ts` — every write.
- `src/screens/` — tab screens (`progress/`, `group/` and `more/` subfolders). Progress and Group are
  lazy-loaded so Chart.js stays out of the logging bundle. `src/ui/` — shared controls (`Stepper`,
  `LineChart`, `Sparkline`, `common.tsx` + `common.module.css` building blocks).
- PR controls: `session_exercises.pr_excluded_reason` (per logged exercise) and
  `exercise_settings.pr_since` (per lift baseline). Excluded logs never count as a PR or best.
- v2 modules: `src/domain/muscles.ts` (canonical muscles, alias map, fractional weights — explicit
  `exercises.muscle_weights` or first-listed = 1.0 / rest = 0.5), `volume.ts` (weekly MVD analyzer),
  `pain.ts` (observational pain-pattern notes, threshold 3/10), `rehab.ts` (placeholder ladders +
  comfort-gated suggestions). `src/data/coachExport.ts` builds the Gemini prompt. Volume settings live
  in `profiles.preferences.volume`. UI: `src/ui/BodyMap.tsx`, `PainPicker.tsx`, `SupportLink.tsx`;
  screens `progress/Muscles.tsx`, `more/Coach.tsx`, `more/Recovery.tsx`; `workout/RehabBlock.tsx`.
- Health data (`pain_logs`, `rehab_tracks`, `rehab_logs`) is owner-only by RLS; `save_session` writes
  per-exercise pain and session rehab logs atomically. Never surface it in Group or shared views.
- Social + content: `comments` (group-readable; author or workout owner deletes; `session_exercise_id`
  deliberately has no FK because `save_session` replaces exercise rows), `resources` (admin-managed
  library, More → Resources), `routines.tags` (`RECOVERY_TAGS` in game.ts = recovery / rehab / injury recovery),
  `profiles.bio` + `show_split` (profile pages in Group). Group feed shows the last 30 days.
- Admins manage the invite list in-app (More → Invite friends); `members` has admin-only RLS.
- Invite links (`invite_links`, admin-only RLS; `?invite=CODE`, expiry + max uses + revoke): the code is
  kept in localStorage (`iron.inviteCode`, survives the Google redirect). Email sign-ups pass it as
  `options.data.invite_code` and `private.handle_new_user()` redeems it. Uninvited Google sign-ups are
  created WITHOUT a profile (no access), then `useAuth` calls `redeem_invite(code)`. That also attaches
  accounts whose email was added to `members` later. Uninvited email sign-ups are still rejected, so no
  codes go to random addresses. Redeeming adds the email to `members`.
- Sign-in: Google OAuth **or** an emailed one-time code (`signInWithOtp` + `verifyOtp`, typed into the
  app so it works in the installed PWA). Email delivery needs custom SMTP plus `{{ .Token }}` in the
  Magic link and Confirm sign up templates (see `docs/research/email-sign-in.md`); without it Supabase
  only emails project team members, 2/hour. Email sign-in stays ON (the old "turn it off" plan is dropped).
- Exercise library (`src/domain/exerciseLibrary.ts`): `myExercises(data)` = logged, in a routine or
  created by you; library and `ExercisePicker` show yours by default, everyone's on request or search.
  `isNewFromOthers` tags friends' additions for 14 days. `similarTo` warns while naming a new exercise.
  Admins review `findDuplicates` (same unit; same name / near spelling / one name contains the other)
  and merge via `merge_exercises(from, into)` (invoker wrapper → `private.merge_exercises`, admin-checked
  definer). It moves session_exercises, routine_items, pain_logs and exercise_settings, then archives
  the old row with `merged_into`. "Different lifts" dismissals live in localStorage (`iron.duplicatesDismissed`).
- Form videos: `exercises.video_url` (shared) and `exercise_settings.video_url` (personal, wins), https
  only via `cleanVideoUrl`. `ExerciseConfig.videoUrl` + cues show on the open workout card. Links open
  out (no iframes); YouTube links get an `i.ytimg.com` thumbnail in the editor.
- Ko-fi `SupportLink` renders once in the app shell footer, hidden during an active workout.
- Colors: rank tiers via `rankColor()` in `src/ui/constants.ts`; PRs use `--pr` (pink), not gold.
- Feedback: `feedback` table (author + admin read, admin updates status). Admins triage in More →
  Send feedback and "Make issue" opens a pre-filled GitHub issue. To pull open items from the CLI:
  `db query --linked "select kind, body, status, created_at from feedback where status = 'new'"`.
- Release notes: every user-facing feature ships with an entry at the TOP of
  `src/content/changelog.ts` (new, larger `id`; short lifter-friendly bullets). The "What's new"
  modal shows unseen entries on launch (never during an active workout); More → What's new reopens it.
- Formatting: Prettier (`npm run format`), no semicolons, single quotes, 120 columns.
- After any schema change run `npm run db:types` to regenerate `src/lib/database.types.ts`.
- Styling: global tokens in `src/index.css`, component styles in colocated `*.module.css`.
  Mobile-first: 48px minimum tap targets, respect safe-area insets.

## v1 scope

Today/logging, History, Progress charts, Routines editor, Body weight, Group/leaderboards,
Strength standards, Learn + BMR calculator.

Cardio lives inside normal workouts (not a separate section): exercises with unit `min`, minutes in
`sets.duration_sec`, plus optional `distance_m` / `steps` / `floors` / `calories` / `avg_hr`;
`exercises.cardio_metric` picks the default extra field. Cardio PRs compare pace/distance, then
steps/floors, then longest session; HR is stored but not compared. XP 2/min (60 min/day cap).

## v2 roadmap (decided with owner, from a Gemini-drafted spec)

Build order — cheapest wins first:
1. Gemini export: coaching prompt presets + date window, copy to clipboard + open gemini.google.com,
   preview with manual copy fallback, `.md`/`.csv` download. No BYOK API key (XSS risk).
2. Fractional volume / minimum viable dose (MVD): canonical muscle taxonomy; per-exercise muscle
   contributions (default: first listed muscle 1.0, others 0.5; editable); weekly fractional sets +
   sessions hit per muscle; defaults MVD 4.0 and heavy 14.0 sets/week, configurable; optional
   "hard sets only" filter via RIR <= 3 (app logs RIR, not RPE).
3. 5-tier rank colors (Beginner #94A3B8, Novice #10B981, Intermediate #3B82F6, Advanced #A855F7,
   Elite #F59E0B — PR markers must move off gold) + front/back SVG body heatmap
   (rank mode / weekly MVD mode, tap a muscle for details).
4. Rehab + pain: built-in ladders in `src/domain/rehab.ts`. Owner-requested "inspired by" presets
   (Knees Over Toes Guy, Low Back Ability, a linked shoulder video) paraphrase FREE public content
   in our own words, link the source, say "not affiliated", never use paid program names, and stay
   `reviewed: false` until the owner checks them against the videos. Plus generic and custom ladders. Pain is OBSERVATIONAL, never diagnostic: optional 0–10 pain
   rating per logged exercise; surface patterns ("pain logged the last 2 times on X / on exercises
   hitting muscle Y — consider form changes, a lighter rehab block, or swapping the exercise").
   Always show a not-medical-advice note.
   PRIVACY: rehab and pain data are owner-only (separate tables, owner-only RLS — unlike workouts,
   which the group can read). Future: optional sharing with selected friends.
5. Ko-fi support link in secondary places only. No ads, no feature gating, ever.
Game mechanics (built, `src/domain/game.ts`, all derived from logged data):
- XP v2: only working sets count (3+ reps at ≥40% of your best weight for that lift; timed/bw OK),
  ×2 when every set on a lift hits target, capped at 20 sets per primary muscle per week.
- RPG stats (Push/Pull/Legs/Core/Consistency, 0–100) and achievements via `src/data/character.ts`
  (`useMyCharacter` for the signed-in user everywhere; `buildCharacter` without `private` for friends).
- Achievements (`src/domain/achievements.ts`, v3 step 1): one catalog; each achievement is a single
  growing number (`Point[]` series → `evaluate()`) with fixed tiers or an open-ended `repeat` ladder
  (landmark laps ×N). Tiers are dated from history; `explain`/`howEarned`/`next.toGo` power the
  explainer sheet (`src/ui/Achievements.tsx`). `private` ones (Comeback Kid, from Recovery) only exist
  when built with owner inputs and can never be showcased. Showcase = `preferences.showcase` (pinned
  ids, max 3) first, then latest earned (one per category) fill open slots. Profile display settings
  live in `preferences.profile` (`showStats`, `showTracks`) + the `show_split` column; read them via
  `profileDisplay()` and write with `withProfileDisplay()` (keeps other preference keys).
- Activity tracks (`src/domain/landmarks.ts`): `ActivityTrack` = unit + verb + `matches(exercise)` +
  `measure(set)` + decimals + landmarks; `TRACKS` = stairs (steps), run & walk (miles from `distance_m`),
  rowing (meters) and drives `TrackCard` and landmark achievements. `matches` only accepts timed (`min`)
  exercises by name (so Barbell Rows / Sled Push / Bike never count); `trackTotal`/`trackSeries` need
  `exerciseLookup(exercises)`. Show amounts with `formatAmount` (totals round down, to-go rounds up).
  Every distance is sourced in `docs/research/landmarks-and-recovery.md`. Mountains are converted at an
  8-inch stair-climber step, and the landmark notes say so.
- Weekly boss raid per crew (HP = 30 × crew members active in the last 4 weeks; 1 damage per working
  set, 2 on a target-hit lift). (The ghost rival was removed in v3 step 3; stale `preferences.rival`
  keys may remain in the DB and are ignored.)
- Crews (v3 step 4, `src/domain/crews.ts`, tables `crews` / `crew_members` / `crew_invites`, all
  member-readable): max 12 seats incl. pending invites; any member invites, only signed-in profiles
  (`GroupProfile.signed_in`); join via `accept_crew_invite`, create via `create_crew` (both invoker RPCs);
  the `private.crew_member_left` trigger hands ownership to the longest-standing member and deletes
  empty crews. Boss raid / squad combo / This Week / Streaks use `crewSessions()`; `bossRaid` and
  `squadCombo` take `crewSize` so a crew of 1 can combo. Feed, kudos and the Progress leaderboard stay
  group-wide. Main crew = `preferences.mainCrew` (fallback: first joined). UI: `screens/group/Crew.tsx`
  (`CrewSection`, `CrewManage`). The migration seeded "The Crew" with everyone signed in, owned by the admin.
- You vs. past you (`src/domain/compare.ts`): `pastYou()` = your best single session ~3–5 weeks ago
  (fallback: latest before that), shown only on your own workout cards; `improvement()` = % vs. your
  first session (or `pr_since`), the default Group leaderboard and compare chart. Absolute bests are a toggle.
- Recovery shields (`streak_shields`, group-readable): a week that neither breaks nor extends a
  streak; requires 2 rehab days that week, max 2 per 8 weeks.
Group fun: This Week chart + weekly superlatives (`weekSeries`, `superlatives`), shared-lift
leaderboard auto-rotation (6 s, resets to auto on remount), `reactions` table (group-readable; `kudos` is the one-tap reaction, long-press opens fire/muscle/shield/skull + Comment; SessionView shows the full row), squad
combo raising boss tier (+25% HP per tier, max 5). `src/data/groupGame.ts` adapts group data.
iOS installed-app viewport: `src/lib/viewport.ts` heals a viewport stuck short (keyboard / dialogs /
long background) and the root is 100vh in standalone; sheets size with `%` of their fixed box, never
`dvh`, and float as cards (gap = 10px + safe-bottom, all corners rounded) so nothing reads as cut off. Evidence and sources: `docs/research/pwa-fixed-tab-bar.md` (confirm on device after changes).
PWA updates: `registerType: 'prompt'` + `src/ui/UpdatePrompt.tsx` banner; `lazyWithReload` reloads
once on a missing chunk; `ErrorBoundary` wraps tabs. Never switch back to autoUpdate.
Themes: `data-theme` on <html> (iron/ember/ocean/grape/light) via `applyTheme()`, saved per device.
Use `var(--accent)` / `color-mix(...)` for accent tints, never hard-coded lime.
Later / maybe a companion app: pixel avatar, quests.

## v3 cohesion pass (decided with owner 2026-12-08; ALL 5 STEPS DONE: 1–3 on 2026-12-08, 4–5 on 2026-12-09)

Why: features were added one request at a time and feel bolted on. Principles the owner wants:
1. **You vs. you first** — progress is framed against your own past, not others.
2. **Comparison is opt-in** — watching friends' trendlines is good; ranking by absolute strength is
   never the default ("don't throw a smaller lift in someone's face").
3. **Recognition costs one tap** (Strava kudos pattern); anything more is a deliberate second step.
4. **Everything is explainable** — every badge/stat/tag has an "i" sheet (what it means, how earned).
5. **One home per concept.**
Research notes: `docs/research/` (social, crews, achievements, information-architecture).

Screenshots without signing in: `archive/preview.html` (local only) is a 390×844 phone frame around
`archive/app.html`, which fakes auth + Supabase with `archive/preview-fixture.json` (adds a stair
session, sex = male; writes to `profiles` are applied in memory). With `npm run dev` running, open
`http://localhost:5173/workout-tracker/archive/preview.html?h=1900` in the cmux browser (`h` = frame
height; tall frames + scrolling the outer page capture whole screens). Fixture dates are shifted so the
latest workout was yesterday. The cmux pane counts as a hidden document (rAF paused), so the harness
polyfills `requestAnimationFrame` with a timer and disables CSS animations — otherwise charts and
sheets render blank. `archive/shot.sh open|tap "Label"|snap name|scroll px|close` drives it.
Outside cmux: `archive/t3shot.sh open|tap|snap|eval` drives the T3 Code preview browser (works only
while the T3 browser panel is visible; snapshots time out when it's hidden), and
`archive/headless.sh <name> "Group,Crew,Manage" [height]` screenshots with headless Chrome through the
390px frame: `app.html?tap=A,B,C` clicks those labels in order after load. Shots land in `/tmp/wt-<name>.png`.

Build order (owner approved; do one step per session, screenshot before/after each screen):
1. ~~**Achievements system**~~ (DONE) — catalog with description, how earned, date, next-tier progress; user
   picks up to **3** to showcase on their profile; tapping any badge opens an explainer (e.g.
   "Statue of Liberty ×5 = your 2,015 lifetime steps climb its 377 steps five times"). Current
   `TITLES` (src/domain/game.ts) and landmark climbs fold into it. Profile display settings: show/hide
   activity tracks (landmark climbs), stat web, split. Activity tracks are a generic structure so
   rowing (m) and run/walk (mi) landmarks can be added later (step 5).
2. ~~**IA clean-up**~~ (DONE: `more/Me.tsx` is the home of level/stats/achievements/tracks + Edit
   profile; Progress shows `LevelBar` → Me via App's `morePage`; Group has a Feed / Crew / Progress
   `Segmented`; user-facing "Rehab" → "Recovery", data values unchanged) — More grouped into sections: You (profile & achievements, customize) / Training
   (routines & split, exercise library, Recovery) / Learn (Learn, resources, coach) / App (what's
   new, feedback, invites[admin], sign out). Group split into sub-tabs **Feed / Crew / Progress**.
   Move level card + stat web from Progress to the profile ("Me"); Progress keeps a slim level bar.
   The achievements catalog currently opens from Progress (player card) and your Group profile —
   move its entry point to Me, and update the "picked in Progress → Achievements" hint in More → Profile.
   Rename rehab surfaces consistently to **Recovery**; WIP badge only inside Recovery.
3. ~~**Positive-first changes**~~ (DONE; Heavy Hitter dropped, superlatives never rank absolute load) — remove ghost rival (`preferences.rival`, `ghostBest`, RivalPicker)
   and replace with **"Past you"**: each workout card shows your own best from ~4 weeks ago with
   "Beat last month's you!". Reactions: single kudos button + count; **long-press** opens a bubble
   with the other emoji + Comment. Leaderboard defaults to **% improvement since you started**;
   the absolute e1RM leaderboard stays behind a toggle. Drop the Heavy Hitter award.
4. ~~**Crews**~~ (DONE; see the Crews bullet above and `docs/research/crews.md`) — multiple crews allowed but cheap: your effort counts in every crew you're in;
   invite → accept; only signed-in members (profiles.auth_user_id not null) can join, so imported
   never-signed-in people never affect balance; crew of 1 allowed; each crew has its own weekly boss
   + squad combo with visible individual damage; Crew tab shows your main crew, switcher only when
   in 2+. Boss raid / squad combo / This Week are currently computed over the whole group — scope
   them to the crew.
5. ~~**More activity tracks**~~ (DONE; see the Activity tracks bullet above) — rowing and run/walk landmarks with researched distances (use the
   web-research-curl skill; verify Gemini numbers, e.g. its Kilimanjaro/Everest step counts are unchecked).

Follow-ups (not built): "crew relay climbs" (pool a crew's track totals toward a big landmark), explicit
crew ownership transfer, crew-scoped feed, a Bike track, a next-morning pain check-in for recovery.

### Session workflow (how every v3 step was run; keep doing it this way)
1. Research with the web-research-curl skill (`read`/`deep`/`papers` on real sources, not snippets); log findings +
   sources + a "Decisions for Iron" list in `docs/research/<topic>.md` and index it in its README.
2. Before screenshots of every screen you'll touch, using the preview harness above.
3. Build; domain logic in `src/domain/` with tests; schema changes via the Database workflow.
4. After screenshots; a changelog entry at the top of `src/content/changelog.ts`; update this file.
5. `npm run check` + `npm run build`, commit as the owner, push, then confirm the deploy run:
   `GH_TOKEN="$(gh auth token --user TheBalahkay)" git -c credential.helper= -c credential.helper='!gh auth git-credential' push origin main`
   `GH_TOKEN="$(gh auth token --user TheBalahkay)" gh run list --repo TheBalahkay/workout-tracker --limit 1`
The preview harness and `archive/shot.sh` are local-only (gitignored) on the owner's Mac; on another
machine, rebuild them from the description above.

Waiting on the owner (device checks):
- The iOS tab-bar/sheet fix (`e98dbd2`) is deployed but unconfirmed on a phone. If the bar still floats,
  get the iOS version and whether it starts after typing or after a sheet; update
  `docs/research/pwa-fixed-tab-bar.md`.
- Kudos long-press was only simulated (contextmenu) in the preview; confirm on a real phone.
- `db advisors` warns "Leaked password protection disabled" — Auth-level; email sign-in uses codes, not
  passwords, so it's harmless (can be silenced by turning the setting on in the Dashboard).
- Email sign-in needs the owner to add custom SMTP + `{{ .Token }}` templates (docs/research/email-sign-in.md).

Other open items: owner to review the three draft creator-inspired recovery paths (`reviewed:
false`); "crew relay climbs" idea (pool steps toward big climbs) — fits step 4/5; next-morning pain
check-in for recovery; photo proof on cardio (later, opt-in); rewriting the 3 early commits with the Devin trailer is still unanswered.
