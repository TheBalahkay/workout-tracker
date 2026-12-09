# Research: achievements (2026-12-08)

## Achievement design (2026-12-08)
- Duolingo (2023 redesign) splits **Personal Records** (you vs past you: most XP in a day, longest streak) from **Awards** (milestone badges with visible progress to next tier). PRs give new users something to earn on day one (trophy.so analysis of Duolingo; secondary).
- Strava pairs a hard, losable trophy (KOM) with a consistency one anyone can earn (Local Legend = most efforts in 90 days) — distinct paths for distinct motivations (trophy.so).
- Trophy.so platform data (vendor, self-reported): 43% of custom achievement unlocks happen on day one; 7-day retention rises with achievement difficulty (32% for <1x daily activity → 74% for 30–100x). Takeaway: mix early wins with long-haul tiers.
- Apple Fitness (support.apple.com, primary): awards for personal records, streaks and milestones; the Awards view lists earned AND in-progress awards, grouped by category; tapping an award explains it (secondary guides add: shows date earned + criteria).
- Strava Trophy Case (support.strava.com, primary): all finisher badges on one page in completion-date order; the 4 most recent show on your profile; tap a badge for details. Multi-milestone challenges only appear once the final milestone is reached.
- Steam (Steam Community forum + guides): one 'featured badge' next to your name plus an optional Badge Showcase where you hand-pick which badges to display — curation is the user's choice.
- Hamari 2017, Computers in Human Behavior 71:469–478 (2-yr field experiment, N=1410 pre / 1579 post; read via PDF): badges significantly increased posting, trading and commenting. Literature review in the paper: gains concentrate in users who **actively monitor their own and others' badges**; some users worried achievements push **undesirable usage patterns** → make badges visible + explainable, and never reward farmable behaviour.
- Kivetz, Urminsky & Zheng 2006 (J. Marketing Research; columbia.edu PDF): goal-gradient — effort accelerates as people near a reward, measured as the proportion of distance remaining; illusory head-starts help → always show **next-tier progress** as a bar + 'X to go'.

### Decisions for Iron
- One catalog with tiers (Bronze→Silver→Gold style thresholds), each badge: what it means, how earned, date earned, next-tier progress.
- Mix day-one wins (First Rep, first PR) with long-haul tiers (100 workouts, 52-week streak).
- Showcase = user-curated (Steam), max 3; default (nothing picked) = 3 most recent, like Strava's 4 most recent.
- Private-data badges (Recovery) are owner-only and can't be showcased.
- Avoid farmable criteria (Hamari's 'undesirable usage' concern): count working sets / real sessions, not raw taps.
