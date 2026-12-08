// Game mechanics built only from data the app already logs. Rules are deliberately simple and
// hard to farm: XP and boss damage come from real working sets, capped per muscle per week.
import { addDays, weekStart } from './dates'
import type { MuscleId, MuscleWeights } from './muscles'
import { estimateOneRepMax } from './strength'
import type { LoggedSet, Unit } from './types'

/** A working set: 3+ reps (or a timed effort) at ≥40% of your best weight for that lift. */
export function isWorkingSet(set: LoggedSet, unit: Unit, bestWeight: number): boolean {
  if (unit === 'min') return false // cardio earns by the minute instead
  if (unit === 'sec') return (set.durationSec ?? 0) > 0
  if ((set.reps ?? 0) < 3) return false
  if (unit === 'bw' || unit === 'laps') return true
  if (bestWeight <= 0) return (set.weight ?? 0) > 0
  return (set.weight ?? 0) >= 0.4 * bestWeight
}

export const WEEKLY_MUSCLE_CAP = 20
export const XP2 = { set: 10, workout: 25, pr: 100, streakWeek: 50, cardioMinute: 2 } as const
/** Cardio XP stops after this many minutes per day, so long walks can't outrun lifting. */
export const CARDIO_DAILY_CAP_MIN = 60

export const cardioMinutes = (logs: GameLog[]) =>
  logs
    .filter((l) => l.unit === 'min')
    .reduce((m, l) => m + l.sets.reduce((s, x) => s + (x.durationSec ?? 0), 0) / 60, 0)

export interface GameLog {
  performedOn: string
  exerciseId: number
  unit: Unit
  sets: LoggedSet[]
  /** Every set hit the target reps (the progressive-overload trigger). */
  hitTarget: boolean
}

export interface XpBreakdown {
  sets: number
  overloadBonus: number
  capped: number
  cardioMinutes: number
  workouts: number
  prs: number
  streakWeeks: number
  total: number
}

const primaryMuscle = (w: MuscleWeights): MuscleId | null =>
  (Object.entries(w).sort((a, b) => b[1] - a[1])[0]?.[0] as MuscleId | undefined) ?? null

/**
 * XP from logs (any order). Each working set earns XP once per week up to WEEKLY_MUSCLE_CAP sets for
 * its primary muscle; sets on a lift where every set hit the target earn double.
 */
export function computeXp(
  logs: GameLog[],
  weightsFor: (exerciseId: number) => MuscleWeights,
  workouts: number,
  prs: number,
  streakWeeks: number,
): XpBreakdown {
  const best = new Map<number, number>()
  const weekCount = new Map<string, number>()
  let sets = 0
  let overloadBonus = 0
  let capped = 0
  for (const log of [...logs].sort((a, b) => a.performedOn.localeCompare(b.performedOn))) {
    const muscle = primaryMuscle(weightsFor(log.exerciseId)) ?? 'other'
    const key = `${weekStart(log.performedOn)}|${muscle}`
    const bestWeight = best.get(log.exerciseId) ?? 0
    for (const set of log.sets) {
      if (!isWorkingSet(set, log.unit, bestWeight)) continue
      const count = weekCount.get(key) ?? 0
      if (count >= WEEKLY_MUSCLE_CAP) {
        capped++
        continue
      }
      weekCount.set(key, count + 1)
      sets++
      if (log.hitTarget) overloadBonus++
    }
    best.set(log.exerciseId, Math.max(bestWeight, ...log.sets.map((s) => s.weight ?? 0)))
  }
  const perDay = new Map<string, number>()
  for (const l of logs)
    if (l.unit === 'min') perDay.set(l.performedOn, (perDay.get(l.performedOn) ?? 0) + cardioMinutes([l]))
  const cardio = Math.round([...perDay.values()].reduce((s, m) => s + Math.min(m, CARDIO_DAILY_CAP_MIN), 0))
  const total =
    (sets + overloadBonus) * XP2.set +
    cardio * XP2.cardioMinute +
    workouts * XP2.workout +
    prs * XP2.pr +
    streakWeeks * XP2.streakWeek
  return { sets, overloadBonus, capped, cardioMinutes: cardio, workouts, prs, streakWeeks, total }
}

// ── RPG stats ───────────────────────────────────────────────────────────────
export const STAT_GROUPS: Record<'push' | 'pull' | 'legs' | 'core', MuscleId[]> = {
  push: ['chest', 'front_delts', 'side_delts', 'triceps'],
  pull: ['lats', 'upper_back', 'rear_delts', 'biceps', 'traps', 'forearms'],
  legs: ['quads', 'hamstrings', 'glutes', 'calves', 'adductors', 'tibialis', 'hip_flexors'],
  core: ['abs', 'obliques', 'lower_back'],
}
export type StatId = keyof typeof STAT_GROUPS | 'consistency' | 'engine'

/**
 * 0–100 per stat. Strength stats blend rank (60%: best standards rank among the group's muscles,
 * Beginner→Elite) with balance (40%: share of the group's muscles hitting the weekly minimum, averaged
 * over the last 4 weeks). Consistency blends the current streak with weeks trained in the last 8.
 */
export function computeStats(input: {
  rankOf: (m: MuscleId) => number | null // 0..5 continuous (level + progress), null = unranked
  mvdHitRate: (m: MuscleId) => number // 0..1
  currentStreak: number
  weeksTrainedOf8: number
  /** Average cardio minutes per week over the last 4 weeks. */
  cardioMinutesPerWeek?: number
}): Record<StatId, number> {
  const out = {} as Record<StatId, number>
  for (const [stat, muscles] of Object.entries(STAT_GROUPS) as [keyof typeof STAT_GROUPS, MuscleId[]][]) {
    const ranks = muscles.map(input.rankOf).filter((r): r is number => r !== null)
    const rank = ranks.length ? Math.max(...ranks) / 5 : 0
    const balance = muscles.reduce((s, m) => s + input.mvdHitRate(m), 0) / muscles.length
    out[stat] = Math.round(Math.min(1, 0.6 * rank + 0.4 * balance) * 100)
  }
  out.engine = Math.round(Math.min(1, (input.cardioMinutesPerWeek ?? 0) / 90) * 100)
  out.consistency = Math.round(Math.min(1, Math.min(input.currentStreak, 8) / 16 + input.weeksTrainedOf8 / 16) * 100)
  return out
}

// ── Titles ──────────────────────────────────────────────────────────────────
export interface Title {
  id: string
  title: string
  description: string
  /** Earned from private data (rehab/pain) — only ever shown to the owner. */
  private?: boolean
}

export const TITLES: Title[] = [
  { id: 'first-rep', title: 'First Rep', description: 'Logged your first workout' },
  { id: 'iron-streak', title: 'Iron Streak', description: 'A 4-week streak' },
  { id: 'iron-will', title: 'Iron Will', description: 'A 12-week streak' },
  { id: 'pr-machine', title: 'PR Machine', description: '25 PRs' },
  { id: 'centurion', title: 'Centurion', description: '100 workouts' },
  { id: 'balanced', title: 'Balanced', description: 'Every major muscle group hit the weekly minimum in one week' },
  { id: 'elite', title: 'Elite', description: 'An Elite-rank lift' },
  { id: 'form-purist', title: 'Form Purist', description: 'Hit every target on a lift 3 sessions running, pain-free' },
  {
    id: 'comeback-kid',
    title: 'Comeback Kid',
    description: 'Reached the final step of a recovery path',
    private: true,
  },
]

export function earnedTitles(input: {
  workouts: number
  longestStreak: number
  prs: number
  balancedWeek: boolean
  hasElite: boolean
  formPurist: boolean
  finishedRehab: boolean
}): Title[] {
  const has: Record<string, boolean> = {
    'first-rep': input.workouts >= 1,
    'iron-streak': input.longestStreak >= 4,
    'iron-will': input.longestStreak >= 12,
    'pr-machine': input.prs >= 25,
    centurion: input.workouts >= 100,
    balanced: input.balancedWeek,
    elite: input.hasElite,
    'form-purist': input.formPurist,
    'comeback-kid': input.finishedRehab,
  }
  return TITLES.filter((t) => has[t.id])
}

/** Any lift where the last 3 sessions all hit target with no pain logged. */
export function isFormPurist(
  logsByExercise: Map<number, { performedOn: string; hitTarget: boolean }[]>,
  painDays: (exerciseId: number) => Set<string>,
): boolean {
  for (const [id, logs] of logsByExercise) {
    const sorted = [...logs].sort((a, b) => a.performedOn.localeCompare(b.performedOn))
    const pain = painDays(id)
    let run = 0
    for (const l of sorted) {
      run = l.hitTarget && !pain.has(l.performedOn) ? run + 1 : 0
      if (run >= 3) return true
    }
  }
  return false
}

// ── Boss raid ───────────────────────────────────────────────────────────────
const BOSSES = [
  'The Plateau',
  'Sir Skips-Leg-Day',
  'The Couch Golem',
  'DOMS Hydra',
  'The Snooze Button',
  'Captain Deload',
  'The Excuse Wraith',
  'Gravity Itself',
]

export interface Raid {
  week: string
  boss: string
  /** 1 + squad combo (max 5); each tier adds 25% HP. */
  tier: number
  hp: number
  damage: number
  defeated: boolean
  byMember: Map<string, number>
}

export interface RaidSession {
  memberId: string
  performedOn: string
  logs: GameLog[]
}

/**
 * Weekly co-op boss. HP = 30 working sets per member who trained in the last 4 weeks (min 30).
 * Each working set deals 1 damage, 2 when every set on that lift hit its target.
 */
export function bossRaid(
  sessions: RaidSession[],
  today: string,
  bestWeight: (memberId: string, exerciseId: number) => number,
): Raid {
  const week = weekStart(today)
  const fourWeeksAgo = addDays(week, -28)
  const active = new Set(sessions.filter((s) => s.performedOn >= fourWeeksAgo).map((s) => s.memberId))
  const tier = Math.min(5, 1 + squadCombo(sessions, week))
  const hp = Math.round(Math.max(30, active.size * 30) * (1 + 0.25 * (tier - 1)))
  const byMember = new Map<string, number>()
  for (const s of sessions) {
    if (s.performedOn < week || s.performedOn > addDays(week, 6)) continue
    let cardio = 0
    for (const log of s.logs) {
      if (log.unit === 'min') cardio += cardioMinutes([log])
      const hits = log.sets.filter((set) => isWorkingSet(set, log.unit, bestWeight(s.memberId, log.exerciseId))).length
      byMember.set(s.memberId, (byMember.get(s.memberId) ?? 0) + hits * (log.hitTarget ? 2 : 1))
    }
    // Cardio deals 1 damage per 5 minutes, at most 12 per session.
    if (cardio > 0) byMember.set(s.memberId, (byMember.get(s.memberId) ?? 0) + Math.min(12, Math.floor(cardio / 5)))
  }
  const damage = [...byMember.values()].reduce((a, b) => a + b, 0)
  const index = Math.round(Date.parse(`${week}T00:00:00Z`) / (7 * 86_400_000)) % BOSSES.length
  return { week, boss: BOSSES[index], tier, hp, damage: Math.min(damage, hp), defeated: damage >= hp, byMember }
}

/** Best e1RM a rival had on a lift before a date — the "ghost" to beat. */
export function ghostBest(rivalLogs: { performedOn: string; sets: LoggedSet[] }[], before: string): number {
  let best = 0
  for (const l of rivalLogs) {
    if (l.performedOn >= before) continue
    for (const s of l.sets) best = Math.max(best, estimateOneRepMax(s.weight ?? 0, s.reps ?? 0) ?? 0)
  }
  return best
}

// ── Recovery shields ────────────────────────────────────────────────────────
export const SHIELD_RULES = { rehabDaysNeeded: 2, maxPer8Weeks: 2 } as const

/** Whether a recovery shield can be used for `week` (rehab days are the owner's private logs). */
export function canUseShield(rehabDaysThisWeek: number, shieldWeeks: string[], week: string): boolean {
  const recent = shieldWeeks.filter((w) => w >= addDays(week, -56) && w !== week)
  return rehabDaysThisWeek >= SHIELD_RULES.rehabDaysNeeded && recent.length < SHIELD_RULES.maxPer8Weeks
}

// ── This week in the group ──────────────────────────────────────────────────
export interface WeekSession extends RaidSession {
  startedAt: string | null
  routineTags: string[]
}

/** Cumulative working sets (or boss damage) per member for each day Mon–Sun of `week`. */
export function weekSeries(
  sessions: RaidSession[],
  week: string,
  metric: 'sets' | 'damage',
  bestWeight: (memberId: string, exerciseId: number) => number,
): Map<string, number[]> {
  const out = new Map<string, number[]>()
  for (const s of sessions) {
    const day = Math.round((Date.parse(`${s.performedOn}T12:00:00Z`) - Date.parse(`${week}T12:00:00Z`)) / 86_400_000)
    if (day < 0 || day > 6) continue
    let n = 0
    for (const log of s.logs) {
      const hits = log.sets.filter((set) => isWorkingSet(set, log.unit, bestWeight(s.memberId, log.exerciseId))).length
      n += metric === 'damage' ? hits * (log.hitTarget ? 2 : 1) : hits
      if (metric === 'damage' && log.unit === 'min') n += Math.min(12, Math.floor(cardioMinutes([log]) / 5))
    }
    const series = out.get(s.memberId) ?? Array(7).fill(0)
    for (let d = day; d < 7; d++) series[d] += n
    out.set(s.memberId, series)
  }
  return out
}

/** Lifts at least two people logged since `since`, most shared first. */
export function sharedLifts(sessions: RaidSession[], since: string): number[] {
  const who = new Map<number, Set<string>>()
  for (const s of sessions) {
    if (s.performedOn < since) continue
    for (const l of s.logs) who.set(l.exerciseId, (who.get(l.exerciseId) ?? new Set()).add(s.memberId))
  }
  return [...who]
    .filter(([, m]) => m.size >= 2)
    .sort((a, b) => b[1].size - a[1].size)
    .map(([id]) => id)
}

export interface Superlative {
  id: string
  title: string
  memberId: string
  detail: string
}

/** Fun weekly awards that celebrate effort, not just all-time PRs. */
export function superlatives(
  sessions: WeekSession[],
  week: string,
  bestWeight: (memberId: string, exerciseId: number) => number,
): Superlative[] {
  const inWeek = sessions.filter((s) => s.performedOn >= week && s.performedOn <= addDays(week, 6))
  const out: Superlative[] = []
  const top = <T>(items: [string, number, T][], pick: 'max' | 'min') =>
    items.length ? items.reduce((a, b) => ((pick === 'max' ? b[1] > a[1] : b[1] < a[1]) ? b : a)) : null

  const heaviest = top(
    inWeek.flatMap((s) =>
      s.logs
        .filter((l) => l.unit === 'lbs' || l.unit === 'kg')
        .flatMap((l) => l.sets.map((x) => [s.memberId, x.weight ?? 0, x.reps] as [string, number, number | null])),
    ),
    'max',
  )
  if (heaviest && heaviest[1] > 0)
    out.push({ id: 'heavy', title: 'Heavy Hitter', memberId: heaviest[0], detail: `${heaviest[1]} lbs top set` })

  const perMember = new Map<string, { sets: number; onTarget: number; cardio: number }>()
  for (const s of inWeek) {
    const m = perMember.get(s.memberId) ?? { sets: 0, onTarget: 0, cardio: 0 }
    for (const l of s.logs) {
      const hits = l.sets.filter((x) => isWorkingSet(x, l.unit, bestWeight(s.memberId, l.exerciseId))).length
      m.sets += hits
      if (l.hitTarget) m.onTarget += hits
      if (l.unit === 'min') m.cardio += cardioMinutes([l])
    }
    perMember.set(s.memberId, m)
  }
  const most = top(
    [...perMember].map(([id, m]) => [id, m.sets, null] as [string, number, null]),
    'max',
  )
  if (most && most[1] > 0)
    out.push({ id: 'volume', title: 'Volume Machine', memberId: most[0], detail: `${most[1]} working sets` })
  const sniper = top(
    [...perMember]
      .filter(([, m]) => m.sets >= 6)
      .map(([id, m]) => [id, m.onTarget / m.sets, null] as [string, number, null]),
    'max',
  )
  if (sniper && sniper[1] > 0)
    out.push({
      id: 'sniper',
      title: 'Target Sniper',
      memberId: sniper[0],
      detail: `${Math.round(sniper[1] * 100)}% of sets on target`,
    })
  const engine = top(
    [...perMember].map(([id, m]) => [id, m.cardio, null] as [string, number, null]),
    'max',
  )
  if (engine && engine[1] >= 10)
    out.push({
      id: 'engine',
      title: 'Engine Room',
      memberId: engine[0],
      detail: `${Math.round(engine[1])} cardio minutes`,
    })

  const hours = inWeek
    .filter((s) => s.startedAt)
    .map((s) => {
      const d = new Date(s.startedAt!)
      return [s.memberId, d.getHours() + d.getMinutes() / 60, null] as [string, number, null]
    })
  const early = top(hours, 'min')
  const late = top(hours, 'max')
  const clock = (h: number) =>
    new Date(2000, 0, 1, Math.floor(h), Math.round((h % 1) * 60)).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    })
  if (early && early[1] < 8)
    out.push({ id: 'early', title: 'Early Bird', memberId: early[0], detail: `started at ${clock(early[1])}` })
  if (late && late[1] >= 20)
    out.push({ id: 'late', title: 'Night Owl', memberId: late[0], detail: `started at ${clock(late[1])}` })

  const grit = inWeek.find((s) => s.routineTags.some((t) => t === 'rehab' || t === 'injury recovery'))
  if (grit) out.push({ id: 'grit', title: 'Rehab Grit', memberId: grit.memberId, detail: 'put in the recovery work' })
  return out
}

/**
 * Squad combo: consecutive finished weeks (before `week`) in which every member active that week
 * trained on 2+ days. Each combo week makes the boss one tier tougher (+25% HP), up to tier 5.
 */
export function squadCombo(sessions: RaidSession[], week: string): number {
  let combo = 0
  for (let wk = addDays(week, -7); combo < 52; wk = addDays(wk, -7)) {
    const days = new Map<string, Set<string>>()
    for (const s of sessions) {
      if (s.performedOn < addDays(wk, -21) || s.performedOn > addDays(wk, 6)) continue
      if (!days.has(s.memberId)) days.set(s.memberId, new Set())
      if (s.performedOn >= wk) days.get(s.memberId)!.add(s.performedOn)
    }
    if (days.size < 2 || [...days.values()].some((d) => d.size < 2)) break
    combo++
  }
  return combo
}
