# Research: information architecture (2026-12-08)

For v3 step 2: grouping the More menu, Group sub-tabs, a "Me" profile hub.

## Platform guidance (Apple HIG, primary — developer.apple.com/design/human-interface-guidelines/*.md)
- **Segmented controls:** for closely related choices that affect a view; iOS: 'consider a segmented control to switch between closely related subviews'; **no more than about 5 segments on iPhone**; equal widths; text OR icons, not both; **nouns as labels**, title case, no intro text needed.
- **Tab bars:** navigate between top-level sections, never actions; keep it visible; fewer tabs are easier; **avoid overflow** — iOS's own More tab 'makes it harder for people to reach and notice content on tabs that are hidden'; don't hide/disable tabs, explain empty sections; single-word labels; badges only for critical info; default to five or fewer.

## Hidden navigation (NN/g, primary — nngroup.com/articles/hamburger-menus/)
- Quantitative study, 179 participants, 6 sites, phones + desktop: hiding navigation **cuts discoverability almost in half**, lengthens tasks and raises perceived difficulty.
- On mobile, hidden nav was used in 57% of cases vs **86% for combo nav** (some links visible, some hidden) — 1.5×. ~2 s slower to reach when hidden on phones.
- Takeaway for Iron: our More tab IS hidden navigation, so keep it short, make its rows self-describing (title + one-line subtitle), and put anything used weekly one tap from a visible tab (e.g. surface 'Me' and Recovery in context, not only in More).

## Menu-design checklist (NN/g, Laubheimer 2024, primary — nngroup.com/articles/menu-design/)
- Indicate the current location (the #1 menu mistake); show local navigation for closely related content instead of making people 'pogo-stick' up and down the hierarchy.
- Labels: clear, specific, familiar words — no cute made-up names or jargon; left-aligned and **front-loaded** with the key term so lists scan fast.
- Signal submenus with a caret/arrow; tap targets big and spaced; icons only as support for text labels.
- Takeaway: More rows keep a chevron + plain titles ('Recovery', not 'Rehab & pain ladders'); section headers group them; the Group sub-tabs act as local navigation across Feed / Crew / Progress.

## Profile hubs (Strava Help Center, primary — support.strava.com/en-us/articles/15401618)
- Strava's bottom bar has a **'You' tab**: your Progress section (progress summary chart by sport, 1W–1Y ranges, compare date ranges) sits there alongside your activities and profile — 'you' is one home, separate from the social feed. (Trophy Case also lives on the profile; see achievements.md.)

## Decisions for Iron (v3 step 2)
- More becomes four labelled sections — **You / Training / Learn / App** — each row a plain, front-loaded title + one-line subtitle + chevron (NN/g menu checklist). Sign out stays last under App.
- **Me** (More → You) is the one home for level, XP rules, stats, stat web, achievements, activity tracks and profile editing (Strava 'You' pattern). Progress keeps only a slim level bar that links to Me; Group profiles keep the public view.
- Group gets a **3-segment control: Feed / Crew / Progress** (HIG: segmented control for closely related subviews, ≤5 segments on iPhone, noun labels). Feed = wins + workouts; Crew = boss raid, This Week, streaks; Progress = leaderboard + compare chart.
- No new bottom tab: five tabs is the HIG ceiling, and hidden-nav costs (NN/g) are mitigated by linking Me from Progress.
- 'Rehab' → **Recovery** everywhere users read it (data values like the 'rehab' routine tag stay). WIP badge only inside Recovery.

