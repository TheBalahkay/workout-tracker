# Research: positive-first social features (2026-12-08)

For v3 step 3: replacing the ghost rival with "Past you", one-tap kudos with long-press extras, and an improvement-based leaderboard.

## Long-press menus (Apple HIG Context menus, primary — developer.apple.com/design/human-interface-guidelines/context-menus.md)
- Keep the items few and relevant; put the most-used items closest to the finger.
- **'Always make context menu items available in the main interface, too'**: long-press is a shortcut, never the only path.
- Support it consistently everywhere the same kind of item appears.
- Takeaway: kudos = one tap. Long-press opens the other reactions + Comment. The same reactions and comments also live on the workout page (SessionView), so nothing is long-press-only.

## Past-self comparison in the wild (Strava Help Center, primary — support.strava.com/en-us/articles/15401955)
- **Matched Activities** spot when you repeat a route and chart all your efforts on it as a trend, with your fastest marked. **Private: 'Only the activity owner will see the matched activities.'**
- Takeaway: 'Past you' is shown to you only, on your own workout card, and compares you with your own history, never with a friend's.

## Comparing with others vs with your past self
- Diel, Hofmann, Grelle, Boecker & Friese 2024, *Personality and Social Psychology Bulletin* (preregistered, 349 people, 8,137 comparisons over 6 days; abstract via Semantic Scholar):
  - Comparing upward with people who are better off **raised the urge to push in the moment but brought more negative emotion, and *lower* goal progress by the end of the day**.
  - Comparing downward meant coasting but feeling better, and higher goal progress by the end of the day.
  - Takeaway: making absolute leaderboards the default (always upward for most of the group) is a poor engine for daily training.
- Social vs. temporal comparisons in 2,129 adults aged 50–90 (PMC5546364, open access): sideways and upward comparisons were the most common, downward the least. People with low self-esteem leaned on **upward temporal** comparisons ("I'm better than I used to be") and downward social ones.
  - Takeaway: you-vs-past-you is the comparison people reach for to protect motivation.
- Not readable here: Wilson & Ross / ScienceDirect 2008 'Self-evaluative effects of temporal and social comparison' (paywalled; per its snippet, both kinds of information independently shape self-evaluation).

## Leaderboard design
- Li, Liang, Fryer & Shum 2024, *Journal of Computer Assisted Learning* (systematic review: 22 studies, 29 interventions; open access, abstract via Semantic Scholar): leaderboards *can* help motivation, engagement and performance, but **'their effectiveness largely depends on their designs'**. Half the studies lasted an hour or less, so long-term evidence is thin.
- Learning and Individual Differences 2024 longitudinal quasi-experiment (ScienceDirect S1041608024001651; **search snippet only, paywalled**): 'a relative ranking approach can enhance motivation and engagement, particularly for lower-performing students'; infinite absolute rankings 'can demotivate players depending on their performance'.

## Decisions for Iron (v3 step 3)
- **Past you replaces the ghost rival.** Each lift on the workout card shows your own best from about 4 weeks ago, for you only (Strava Matched Activities is owner-only too): 'Beat last month's you!', and a celebration once you pass it. Remove `preferences.rival`, `ghostBest` and RivalPicker.
- **Kudos is one tap.** A single kudos button with a count. Long-press opens a small bubble with the other reactions and Comment (HIG context menus: few items, most-used nearest the finger). Every long-press item also works from the workout page.
- **The leaderboard defaults to % improvement since you started** (relative ranking helps lower performers; upward absolute comparisons cost end-of-day goal progress). Absolute e1RM sits behind a toggle.
- **Drop Heavy Hitter.** It's the only weekly award that ranks absolute load.

