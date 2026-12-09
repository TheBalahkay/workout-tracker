# Research: crews (2026-12-08, deep pass 2026-12-09)

For v3 step 4: small invite-only crews, each with its own weekly boss and squad combo.

## First pass (2026-12-08)
- Duolingo Friends Quests: weekly co-op with ONE friend, auto-paired, 5 days, shared goal; nudges. Following friends → 5.6x more likely to finish (blog.duolingo.com).
- Strava: Clubs are ongoing communities (many allowed); Group Challenges are private, invite-only, time-boxed shared goals created by athletes (support.strava.com).
- Social loafing: individual contributions should stay visible in groups (reviews on social loafing).

## Strava clubs and group challenges (support.strava.com, primary)
- **Clubs on Strava** (articles/15402172): join as many clubs as you like. Public clubs: anyone joins. Invite-only clubs: an owner or admin invites you or approves your request. The **owner can't leave until ownership is transferred**. Admins approve requests and remove members. The club leaderboard is weekly and resets Sunday 11:59 pm club time; only "Last Week" is kept. In-app invites need a mutual follow (email invites were disabled).
- **Group Challenges** (articles/15401736): private, visible only to participants. The creator invites people who follow them (up to 199); **invitees sit under "Pending" until they accept**. The creator can let participants invite others, and can remove people. One goal type, **Group Goal**, is a single shared target with **no leaderboard, "but you can see how you're contributing to the group effort."**
- CoachWeb, 2021-06-02 (secondary): Group Challenges launched for creator + 24 friends, pitched as private so a much fitter friend "can be excluded without their feelings being hurt."

## Duolingo Friends Quests (blog.duolingo.com/friends-quests, primary, 2022-09-09)
- Weekly co-op with one mutual follower, auto-paired, a random shared goal, 5 days to finish.
- Only active friends get paired "so you don't have to carry the quest all by yourself."
- Nudges are pre-written one-tap messages. Opt-out toggle in settings.

## Habitica parties (habitica.fandom.com wiki, read via its api.php; community-maintained)
- A party has max 30 and **min 1 member (single-player parties allowed)**. **Pending invites count toward the cap.** You join only by accepting an invite. One party at a time.
- The leader removes members, renames, cancels invites and picks a new leader. If the leader leaves without picking one, a random member becomes leader. **An inactive leader can't be replaced**: members have to all leave and re-form the party (a known pain point).
- Boss quests: everyone's completed tasks damage one shared boss. **Each player's damage is posted to party chat** after their day resets, but task details are never shown. (Habitica also makes missed dailies hurt the whole party; we won't copy negative mechanics.)

## Group motivation research
- Karau & Williams 1993, *JPSP*, meta-analysis of 78 studies (abstract via OpenAlex, doi 10.1037/0022-3514.65.4.681): social loafing is robust. Among the strongest moderators: **evaluation potential** (whether individual effort can be seen) and task meaningfulness.
- Irwin, Scorniaenchi, Kerr, Eisenmann & Feltz 2012, *Annals of Behavioral Medicine* 44(2) (author manuscript, krex.k-state.edu): 58 women cycled over 6 sessions. When the team result depended on them (conjunctive), they rode **21.89 min**, vs. 19.77 min side by side (coactive) and **10.6 min alone** (p < .05). This is the Köhler effect: the weaker member works harder when their effort visibly matters to the team.
- Feltz et al. 2013, *JMIR* 15(6):e104 (abstract via Semantic Scholar): online team planks were held 78.8 s longer than solo (P < .001), but **encouragement from the stronger partner cut the gain by ~31 s**. The authors advise making relative abilities known and keeping communication clear.

## Decisions for Iron (v3 step 4)
- **Many crews, cheap to join.** A workout counts in every crew you're in; nothing is split. Crew of 1 is allowed (Habitica).
- **Invite → accept.** Invites sit as pending until the invitee accepts or declines (Strava, Habitica). Only signed-in people can be invited, so imported, never-signed-in profiles never inflate a boss's HP. Pending invites count toward the cap (Habitica). Cap: 12 per crew, small enough that every member's damage matters (Köhler, social loafing).
- **No stuck owners.** Any member can invite. The creator owns the crew (rename, remove members). If the owner leaves, ownership passes to the longest-standing member automatically, and the crew is deleted when its last member leaves. This avoids Habitica's inactive-leader problem and Strava's "transfer before you leave".
- **Visible individual damage.** The boss card lists every member's damage this week, including members who haven't hit yet (evaluation potential, Strava's Group Goal). Damage counts working sets, not load, so a lighter lifter deals as much as a heavier one.
- **No pushy messages from the strongest member.** No auto-nudges in this step (Feltz 2013: encouragement from the stronger partner cut the gain).
- **Scope.** Boss raid, squad combo, This Week and Streaks follow the selected crew. Feed, kudos and the Progress leaderboard stay group-wide; everyone in Iron is already an invited friend.
- **Main crew.** The Crew tab opens your main crew (`preferences.mainCrew`); the switcher appears only when you're in 2+ crews.
