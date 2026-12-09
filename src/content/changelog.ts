// Release notes shown in the "What's new" modal. Add new entries at the TOP with a new, larger `id`.
// Keep items short and written for lifters, not developers.
export interface Release {
  id: number
  date: string
  title: string
  items: string[]
}

export const CHANGELOG: Release[] = [
  {
    id: 15,
    date: '2026-12-09',
    title: 'Form videos and a tidier library',
    items: [
      'Add a form video link to any exercise (or your own private one). It shows on the exercise card during your workout, next to your form cues.',
      'The exercise library and picker now show your exercises first. Friends’ one-offs stay a tap away and always show up in search.',
      'New exercises from friends are tagged New for two weeks.',
      'Typing a name that already exists? The app suggests the existing exercise so the library doesn’t fill with duplicates.',
      'Sign in with an emailed code: friends without Google can join too.',
      'Admins can share an invite link (More → Invite friends): anyone who opens it can sign themselves up until it expires or fills.',
      'Info sheets float above the bottom edge, so nothing looks cut off.',
      'Cardio on Progress shows your best distance or steps instead of “0 reps”.',
    ],
  },
  {
    id: 14,
    date: '2026-12-09',
    title: 'Run, walk and row to landmarks',
    items: [
      'New Run & walk routes: your logged miles cross the Golden Gate Bridge, lap Central Park, finish a marathon and head for the Appalachian Trail.',
      'New Rowing landmarks: Henley, the Boat Race, the English Channel… all the way across the Atlantic.',
      'Landmark climbs keep going past the Burj Khalifa: Kilimanjaro and Everest, counted in stair-climber steps.',
      'Only the matching cardio counts: rowing machine meters for rowing, runs and walks for miles.',
      'Every landmark has its own badge. Tap one to see what it means and how far the next lap is.',
    ],
  },
  {
    id: 13,
    date: '2026-12-09',
    title: 'Crews',
    items: [
      'Group → Crew now belongs to your crew: its own weekly boss, squad combo, This Week chart and streaks.',
      'Start a crew, invite friends and they join from their Crew tab. A crew of one works too.',
      'Be in as many crews as you like. Every workout counts in all of them.',
      'The boss card shows everyone’s damage this week, so every set you log visibly counts.',
      'In 2+ crews? Switch at the top, and pick your main crew in Manage.',
    ],
  },
  {
    id: 12,
    date: '2026-12-08',
    title: 'You vs. past you',
    items: [
      'Past you: every lift in a workout shows your own best from about a month ago — beat it and the card cheers.',
      'Kudos in one tap. Long-press it for the other reactions or to comment.',
      'The leaderboard now ranks % improvement since you started a lift. Best lift is one tap away.',
      'Compare progress charts everyone against their own starting point.',
      'The ghost rival and the Heavy Hitter award are gone.',
      'Fixed the tab bar and sheets floating up the screen in the installed app.',
    ],
  },
  {
    id: 11,
    date: '2026-12-08',
    title: 'Easier to find things',
    items: [
      'New Me page (More → Me): your level, stats, stat web, achievements, landmark climbs and profile in one place.',
      'Progress keeps a slim level bar — tap it to jump to Me.',
      'More is grouped into You, Training, Learn and App.',
      'Group has three tabs: Feed (wins and workouts), Crew (boss raid, this week, streaks) and Progress (leaderboard and compare).',
      'Rehab is now called Recovery everywhere.',
    ],
  },
  {
    id: 10,
    date: '2026-12-08',
    title: 'Achievements',
    items: [
      'Titles and landmark climbs are now achievements with tiers — Progress → Achievements shows them all.',
      'Tap any badge to see what it means, how each tier is earned, the date you earned it and how close the next tier is.',
      'Pin up to 3 badges to the showcase on your profile. Until you pin, friends see your latest.',
      'More → Profile: choose whether friends see your stat web and activity tracks.',
      'Your level now reads the same on your profile as on Progress.',
    ],
  },
  {
    id: 9,
    date: '2026-12-08',
    title: 'Landmark climbs',
    items: [
      'Log steps on the stair climber and watch them add up to real climbs: Statue of Liberty, Eiffel Tower, Empire State Building, CN Tower, Willis Tower, Manitou Incline, Burj Khalifa.',
      'See your next summit on Progress, and everyone’s on their profiles.',
    ],
  },
  {
    id: 8,
    date: '2026-12-08',
    title: 'Group got fun',
    items: [
      'This Week chart: everyone’s working sets or boss damage on one Mon–Sun graph.',
      'Weekly awards: Heavy Hitter, Volume Machine, Target Sniper, Engine Room, Early Bird, Night Owl, Rehab Grit.',
      'React to any workout with 🔥 💪 🛡️ 💀.',
      'Squad combo: when everyone trains 2+ days in a week, next week’s boss levels up.',
      'The leaderboard auto-rotates through lifts you share — pick one to pin it.',
      'Updates now show a “Reload” banner instead of crashing the app.',
    ],
  },
  {
    id: 7,
    date: '2026-12-08',
    title: 'Steal a split',
    items: [
      'Copy a friend’s whole split from their profile in one tap — it becomes your rotation.',
      'On any workout in Group: “Do this workout today” or “Copy as a routine”.',
      'New Engine stat on your profile web, powered by your weekly cardio minutes.',
      'Pick what a cardio exercise tracks (steps, floors, distance or calories) in the exercise library.',
    ],
  },
  {
    id: 6,
    date: '2026-12-08',
    title: 'Cardio counts',
    items: [
      'Log cardio inside any workout: minutes plus steps or floors, miles / km / meters, or calories.',
      'Cardio PRs for pace, distance, steps and longest session. Cardio earns XP and hits the boss too.',
      'Adding an exercise now opens a searchable list with Strength / Cardio / Rehab and muscle filters.',
    ],
  },
  {
    id: 5,
    date: '2026-12-04',
    title: 'Tell us what you think',
    items: [
      'More → Send feedback: report a bug or share an idea in a few taps.',
      'This “What’s new” window will pop up whenever new features land (More → What’s new to read it again).',
    ],
  },
  {
    id: 4,
    date: '2026-12-04',
    title: 'Game on',
    items: [
      'XP now counts real working sets — doubled when every set hits its target.',
      'New Push / Pull / Legs / Core / Consistency stats and earned titles on your profile.',
      'Weekly boss raid in Group: every working set the crew logs deals damage.',
      'Pick a ghost rival and race their best on every lift.',
      'Recovery shields keep your streak alive during a rehab week.',
      'More → Customize: five color themes, including a light one.',
    ],
  },
  {
    id: 3,
    date: '2026-12-04',
    title: 'Recovery paths',
    items: [
      'Start a knee, low back or shoulder recovery path in one tap (More → Rehab).',
      'Done / Level up / Flare-up buttons on every rehab step.',
      'Pain patterns on Today now suggest a matching recovery path.',
    ],
  },
  {
    id: 2,
    date: '2026-12-04',
    title: 'Friends & routines',
    items: [
      'Comment on friends’ workouts and lifts; tap anyone in Group for their profile.',
      'Tag routines, add them to your split with one tap, and create exercises on the spot.',
      'Resources: a curated list of videos and articles.',
    ],
  },
]

export const LATEST_RELEASE = CHANGELOG[0].id

const SEEN_KEY = 'iron.lastSeenRelease'

/** Releases the user hasn't seen yet. Someone who has never seen the modal gets just the latest one. */
export function unseenReleases(): Release[] {
  const raw = localStorage.getItem(SEEN_KEY)
  if (raw === null) return CHANGELOG.slice(0, 1)
  return CHANGELOG.filter((r) => r.id > Number(raw))
}

export function markReleasesSeen() {
  localStorage.setItem(SEEN_KEY, String(LATEST_RELEASE))
}
