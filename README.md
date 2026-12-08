# Iron

A mobile-first workout tracker for lifting with a small group of friends. Log a set with one tap, watch your lifts level up, and see how your training stacks up across the crew.

**App:** https://thebalahkay.github.io/workout-tracker/

Iron is free and ad-free, and nothing is locked behind a paywall. If you want to chip in, there's a [Ko-fi](https://ko-fi.com/balahkay).

## Joining

Iron is invite-only. Your data is shared with the group, so the group decides who's in.

1. Ask Blake to add the Google email you want to use.
2. Open the link above on your phone and tap **Continue with Google**.
3. Add it to your home screen (Safari: Share → Add to Home Screen; Chrome: menu → Install app). It runs like an app from there, and it works offline.

If you sign in with an email that isn't on the list, you'll see a message saying so, and nothing gets created.

**Admins** invite people from **More → Invite friends**: add the email, then tap **Share invite message**.

## What it does

- **Today:** suggests the next workout in your split. Every set starts with today's goal filled in, so if you hit it you just tap ✓.
- **Progressive overload:** hit the target reps on every set and the next goal adds weight. Fall short and you repeat the weight until you get it.
- **Survives a dead battery or bad signal:** the workout in progress lives on your phone after every tap. Finished workouts sync when you're back online.
- **History:** edit or delete any past workout, search it, and export everything to CSV.
- **Progress:** XP and levels, a chart per lift with PRs and a trend line, Beginner-to-Elite strength ranks, body weight, and a BMR/BMI calculator.
- **Muscles:** weekly sets per muscle measured against a minimum dose, plus a front/back body map you can view by volume or by rank.
- **PR controls:** mark an old PR as "not counted" (bad form, pre-injury) or start a fresh baseline from a date.
- **Group:** wins this week, streaks, leaderboards, a comparison chart, and the last 30 days of activity. Tap a workout to see it and leave a comment; tap a person to see their profile, level, best lifts, and current split (and copy their routines).
- **Routines:** build your split, tag routines (rehab, arm specialization, and so on), and create new exercises on the spot.
- **Resources:** a curated list of videos and articles. Admins add them from the app.
- **Pain & rehab:** rate discomfort per exercise and get a heads-up when a pattern shows up. Rehab ladders slot into your workouts as a warm-up or finisher.
- **Game layer:** XP that only counts real working sets (doubled when you hit every target), Push / Pull / Legs / Core / Consistency stats, earned titles, a weekly co-op boss raid for the group, a ghost rival to race on every lift, and recovery shields so a rehab week doesn't break your streak.
- **Customize:** five color themes, including a light one.
- **Coach with Gemini:** builds a coaching prompt from your training, copies it, and opens Gemini.

## Privacy

- **Visible to the group:** your workouts, PRs, routines, body weight, profile bio, and comments. That's what powers the Group tab.
- **Visible only to you:** pain ratings, rehab tracks, and rehab logs. The database enforces this (row-level security), so it's not just hidden in the UI. Friends can't read it even if they go looking.
- **Never leaves your phone without you:** the Gemini prompt. The app copies it, and nothing is sent until you paste it somewhere.

Iron spots patterns. It doesn't diagnose anything. See a professional for pain that's sharp, getting worse, or sticking around.

## Development

You need Node 22.

```sh
npm install
npm run dev      # http://localhost:5173/workout-tracker/
npm run check    # typecheck + lint + tests, run before every commit
npm run build
```

Pushing to `main` deploys to GitHub Pages through GitHub Actions. The workflow runs `npm run check` first, so a broken build never goes live.

### Stack

Vite, React, and TypeScript, with plain CSS modules. Supabase handles Postgres, Google sign-in, and row-level security. TanStack Query does data fetching and caching. Chart.js is only loaded on the Progress and Group tabs, so the logging screen stays small. Vitest covers the domain logic.

### Where things live

- `src/domain/`: pure TypeScript for the training math (progression, PRs, streaks, strength standards, muscle volume, pain patterns, rehab). No React and no Supabase imports, and every module has tests next to it. Start here if you're changing how something is calculated.
- `src/data/`: fetching, derived insights, and every write (`mutations.ts`).
- `src/workout/`: the in-progress workout and saving (one atomic `save_session` database call, safe to retry).
- `src/screens/`: one folder per tab.
- `supabase/migrations/`: the schema, as SQL. Never edit a migration that has already been applied; add a new one.

`AGENTS.md` has the full working notes: conventions, the database workflow, and the decisions behind them.

### Updating rehab plans and other built-in content

The built-in rehab ladders live in [`src/domain/rehab.ts`](src/domain/rehab.ts) as plain data. Each step has a name, a prescription, when to step up, and what to do if it flares.

To change a plan, edit that file and push. The diff shows exactly what changed, and the git history keeps every past version. Strength standards (`standards.ts`) and the muscle list (`muscles.ts`) work the same way.

Two things to know:

- **Template edits only affect new tracks.** Starting a track copies the template's steps, so anyone already on a track keeps their own version.
- **You can still tweak a plan for one person in the app:** Rehab → your track → Edit steps.

## Support

Bugs and ideas go in [GitHub issues](https://github.com/TheBalahkay/workout-tracker/issues). If Iron helps you, [Ko-fi](https://ko-fi.com/balahkay) is appreciated and never required.
