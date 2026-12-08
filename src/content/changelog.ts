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
