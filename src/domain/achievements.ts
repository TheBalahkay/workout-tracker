// Achievements: one catalog for every badge in the app. Each achievement tracks a single number that
// only ever grows (workouts, longest streak, lifetime steps…) and unlocks tiers as it crosses
// thresholds. Everything is derived from logged data, dated from history, and explainable: what it
// means, how each tier is earned, when you earned it and how far the next tier is.
// Design notes and sources: archive/research-achievements-2026-12-08.md (local only).
import { formatAmount, TRACKS, type ActivityTrack, type Landmark } from './landmarks'
import { LEVELS } from './standards'

export type AchievementCategory = 'consistency' | 'progress' | 'strength' | 'engine' | 'tracks' | 'recovery'

export const CATEGORY_LABELS: Record<AchievementCategory, string> = {
  consistency: 'Consistency',
  progress: 'Progress',
  strength: 'Strength',
  engine: 'Engine',
  tracks: 'Activity tracks',
  recovery: 'Recovery',
}

export interface Tier {
  at: number
  /** Badge name once this tier is reached, e.g. "Centurion". */
  name: string
}

export interface AchievementDef {
  id: string
  /** Name of the whole ladder, e.g. "Workouts". */
  name: string
  category: AchievementCategory
  /** What the number means, in one sentence. */
  description: string
  /** How a threshold is earned, e.g. 100 → "Log 100 workouts". */
  howEarned: (at: number) => string
  /** Fixed ladder (most achievements). */
  tiers?: Tier[]
  /** Open-ended ladder: a new tier every `every` units (landmarks: ×1, ×2, ×3 …). */
  repeat?: { every: number; name: string; unit: string; decimals: number }
  /** Short label for a value, e.g. "12 weeks", "×5". */
  format: (value: number) => string
  /** Built from private health data (Recovery): only the owner ever sees it, never showcased. */
  private?: boolean
}

function n(x: number) {
  return Math.round(x).toLocaleString('en-US')
}
function unit(word: string) {
  return (x: number) => `${n(x)} ${word}${Math.round(x) === 1 ? '' : 's'}`
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'workouts',
    name: 'Workouts',
    category: 'consistency',
    description: 'Every workout you’ve logged, all time.',
    howEarned: (at) => (at === 1 ? 'Log your first workout' : `Log ${n(at)} workouts`),
    tiers: [
      { at: 1, name: 'First Rep' },
      { at: 10, name: 'Regular' },
      { at: 25, name: 'Committed' },
      { at: 50, name: 'Gym Rat' },
      { at: 100, name: 'Centurion' },
      { at: 250, name: 'Iron Veteran' },
    ],
    format: unit('workout'),
  },
  {
    id: 'streak',
    name: 'Week streak',
    category: 'consistency',
    description: 'Your longest run of weeks with 2+ training days (recovery shields keep a streak alive).',
    howEarned: (at) => `Train 2+ days a week for ${n(at)} weeks in a row`,
    tiers: [
      { at: 4, name: 'Iron Streak' },
      { at: 8, name: 'Habit Forged' },
      { at: 12, name: 'Iron Will' },
      { at: 26, name: 'Half-Year Hero' },
      { at: 52, name: 'Year of Iron' },
    ],
    format: unit('week'),
  },
  {
    id: 'balanced',
    name: 'Balanced weeks',
    category: 'consistency',
    description: 'Weeks where Push, Pull, Legs and Core each got at least one muscle to its weekly minimum dose.',
    howEarned: (at) => (at === 1 ? 'Have one balanced week' : `Have ${n(at)} balanced weeks`),
    tiers: [
      { at: 1, name: 'Balanced' },
      { at: 4, name: 'Well-Rounded' },
      { at: 12, name: 'Total Package' },
    ],
    format: unit('week'),
  },
  {
    id: 'prs',
    name: 'Personal records',
    category: 'progress',
    description: 'Sessions where you beat your own best on a lift — you vs. past you.',
    howEarned: (at) => (at === 1 ? 'Set your first PR' : `Set ${n(at)} PRs`),
    tiers: [
      { at: 1, name: 'First PR' },
      { at: 10, name: 'On the Rise' },
      { at: 25, name: 'PR Machine' },
      { at: 50, name: 'Record Breaker' },
      { at: 100, name: 'Living Legend' },
    ],
    format: unit('PR'),
  },
  {
    id: 'form',
    name: 'Form Purist',
    category: 'progress',
    description: 'Your longest run of sessions on one lift where every set hit its target reps, pain-free.',
    howEarned: (at) => `Hit every target on one lift ${n(at)} sessions running, with no pain logged`,
    tiers: [
      { at: 3, name: 'Form Purist' },
      { at: 6, name: 'Dialed In' },
      { at: 10, name: 'Metronome' },
    ],
    format: unit('session'),
  },
  {
    id: 'working-sets',
    name: 'Working sets',
    category: 'progress',
    description: 'Lifetime working sets: 3+ reps at 40% or more of your best weight on that lift (timed holds count).',
    howEarned: (at) => `Log ${n(at)} working sets`,
    tiers: [
      { at: 100, name: 'Workhorse' },
      { at: 500, name: 'Grinder' },
      { at: 1000, name: 'Thousand Sets' },
      { at: 5000, name: 'Iron Mountain' },
    ],
    format: unit('set'),
  },
  {
    id: 'rank',
    name: 'Strength rank',
    category: 'strength',
    description:
      'The highest strength-standard rank any of your lifts has reached (estimated 1RM vs. your latest body weight).',
    howEarned: (at) => `Get any ranked lift to ${LEVELS[at]}`,
    tiers: [
      { at: 1, name: 'Novice Lift' },
      { at: 2, name: 'Intermediate Lift' },
      { at: 3, name: 'Advanced Lift' },
      { at: 4, name: 'Elite' },
    ],
    format: (v) => LEVELS[Math.max(0, Math.min(4, Math.round(v)))],
  },
  {
    id: 'cardio',
    name: 'Cardio minutes',
    category: 'engine',
    description: 'Lifetime minutes of cardio logged inside your workouts.',
    howEarned: (at) => `Log ${n(at)} cardio minutes`,
    tiers: [
      { at: 60, name: 'Warmed Up' },
      { at: 300, name: 'Big Engine' },
      { at: 1000, name: 'Diesel' },
      { at: 3000, name: 'Ultra' },
    ],
    format: unit('minute'),
  },
  ...TRACKS.flatMap((t) => t.landmarks.map((l) => landmarkDef(t, l))),
  {
    id: 'comeback',
    name: 'Comeback Kid',
    category: 'recovery',
    description: 'Recovery paths you’ve taken all the way to the final step.',
    howEarned: (at) => (at === 1 ? 'Reach the final step of a recovery path' : `Finish ${n(at)} recovery paths`),
    tiers: [
      { at: 1, name: 'Comeback Kid' },
      { at: 3, name: 'Resilient' },
    ],
    format: unit('path'),
    private: true,
  },
]

export function landmarkId(track: ActivityTrack, landmark: Landmark) {
  return `${track.id}-${landmark.id}`
}

function landmarkDef(track: ActivityTrack, l: Landmark): AchievementDef {
  const amount = (v: number) => formatAmount(track, v, 'up')
  return {
    id: landmarkId(track, l),
    name: l.name,
    category: 'tracks',
    description: `${amount(l.amount)} ${track.unit}, ${l.note}. Your lifetime ${track.unit} count toward it again and again.`,
    howEarned: (at) => `${capitalize(track.verb)} ${amount(at)} lifetime ${track.unit}`,
    repeat: { every: l.amount, name: l.name, unit: track.unit, decimals: track.decimals },
    format: (v) => `×${Math.floor(v / l.amount)}`,
  }
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export interface Point {
  date: string
  /** Running value as of `date`; non-decreasing (a running max is taken anyway). */
  value: number
}

export interface TierState extends Tier {
  /** Date first reached, or null if not yet. */
  earnedOn: string | null
}

export interface AchievementState {
  def: AchievementDef
  value: number
  /** Tiers reached (0 = locked). */
  tier: number
  /** Total tiers, or null for open-ended ladders. */
  tierCount: number | null
  /** Name of the reached tier (or of the first tier while locked). */
  title: string
  /** When the current tier was reached. */
  earnedOn: string | null
  /** Every tier with its date; open-ended ladders list reached tiers plus the next one. */
  tiers: TierState[]
  /** `toGo` reads like "13 workouts" / "362 steps" (null where a count makes no sense, e.g. ranks). */
  next: { tier: Tier; remaining: number; progress: number; toGo: string | null } | null
  /** Plain-language meaning of the current value. */
  explain: string
}

function tierAt(def: AchievementDef, i: number): Tier {
  if (def.repeat) return { at: def.repeat.every * (i + 1), name: `${def.repeat.name} ×${i + 1}` }
  return def.tiers![i]
}

/** Where an achievement stands, given its running value over time (oldest first). */
export function evaluate(def: AchievementDef, series: Point[]): AchievementState {
  let value = 0
  const reachedOn: string[] = []
  const count = def.repeat ? Infinity : def.tiers!.length
  for (const p of series) {
    value = Math.max(value, p.value)
    while (reachedOn.length < count && value >= tierAt(def, reachedOn.length).at) reachedOn.push(p.date)
  }
  const tier = reachedOn.length
  const tiers: TierState[] = Array.from({ length: def.repeat ? tier + 1 : count }, (_, i) => ({
    ...tierAt(def, i),
    earnedOn: reachedOn[i] ?? null,
  }))
  const nextTier = tier < count ? tierAt(def, tier) : null
  const floor = tier > 0 ? tierAt(def, tier - 1).at : 0
  return {
    def,
    value,
    tier,
    tierCount: def.repeat ? null : count,
    title: tier > 0 ? tierAt(def, tier - 1).name : tierAt(def, 0).name,
    earnedOn: reachedOn[tier - 1] ?? null,
    tiers,
    next: nextTier && {
      tier: nextTier,
      remaining: nextTier.at - value,
      progress: Math.max(0, Math.min(1, (value - floor) / (nextTier.at - floor))),
      toGo:
        def.id === 'rank'
          ? null
          : def.repeat
            ? `${formatAmount(def.repeat, nextTier.at - value, 'up')} ${def.repeat.unit}`
            : def.format(Math.ceil(nextTier.at - value)),
    },
    explain: explain(def, value, tier),
  }
}

function explain(def: AchievementDef, value: number, tier: number): string {
  if (def.repeat) {
    const track = TRACKS.find((t) => def.id.startsWith(`${t.id}-`))!
    const times = Math.floor(value / def.repeat.every)
    const u = def.repeat.unit
    const total = formatAmount(track, value)
    const size = formatAmount(track, def.repeat.every, 'up')
    if (times === 0) return `${total} of ${size} ${u} so far.`
    const howOften = times === 1 ? 'once' : times === 2 ? 'twice' : `${times} times`
    return `${def.name} ×${times} = your ${total} lifetime ${u} ${track.verb} its ${size} ${u} ${howOften}.`
  }
  if (def.id === 'rank')
    return tier > 0 ? `Your best lift is ranked ${def.format(value)}.` : 'No lift ranked Novice yet.'
  return `You’re at ${def.format(value)}.`
}

/** Achievements anyone can see (everything except private Recovery ones). */
export const isPublic = (s: AchievementState) => !s.def.private

export const MAX_SHOWCASE = 3

/**
 * The up-to-3 badges on a profile: the ones you pinned (earned and public only) first, then your most
 * recently earned fill any open slots.
 */
export function showcase(states: AchievementState[], picked: string[] | undefined): AchievementState[] {
  const eligible = states.filter((s) => s.tier > 0 && isPublic(s))
  const pinned = (picked ?? [])
    .map((id) => eligible.find((s) => s.def.id === id))
    .filter((s): s is AchievementState => !!s)
  // Latest first, one per category where possible, so three landmark laps don't crowd out the rest.
  const latest = eligible
    .filter((s) => !pinned.includes(s))
    .sort((a, b) => (b.earnedOn ?? '').localeCompare(a.earnedOn ?? '') || b.tier - a.tier)
  const seen = new Set<AchievementCategory>(pinned.map((s) => s.def.category))
  const varied = latest.filter((s) => !seen.has(s.def.category) && seen.add(s.def.category))
  return [...pinned, ...varied, ...latest.filter((s) => !varied.includes(s))].slice(0, MAX_SHOWCASE)
}

/** Running count from a list of event dates (any order), e.g. one date per workout. */
export function countSeries(dates: string[]): Point[] {
  return [...dates].sort().map((date, i) => ({ date, value: i + 1 }))
}

/** Running total from dated amounts (any order). */
export function sumSeries(items: { date: string; amount: number }[]): Point[] {
  let total = 0
  return [...items]
    .sort((a, b) => a.date.localeCompare(b.date))
    .filter((x) => x.amount > 0)
    .map((x) => ({ date: x.date, value: (total += x.amount) }))
}

/** Running maximum from dated values (any order). */
export function maxSeries(items: Point[]): Point[] {
  let best = -Infinity
  return [...items]
    .sort((a, b) => a.date.localeCompare(b.date))
    .flatMap((p) => (p.value > best ? [{ date: p.date, value: (best = p.value) }] : []))
}
