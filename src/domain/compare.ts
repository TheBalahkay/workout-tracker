// You vs. past you: the comparisons Iron leads with. "Past you" is your own best from about a month
// ago (shown only to you, on the workout card); improvement is how far you've come on a lift since
// you started it (the default leaderboard). See docs/research/positive-first.md.
import { addDays } from './dates'
import { bestsOf } from './prs'
import type { ExerciseLog, LoggedSet, Unit } from './types'

/** What "better" means for a lift: heavier (e1RM), more reps, or a lower time. */
export type CompareMetric = 'e1rm' | 'reps' | 'time'

export function metricFor(unit: Unit, logs: { sets: LoggedSet[] }[]): CompareMetric | null {
  if (unit === 'min') return null // cardio compares pace/distance elsewhere
  if (unit === 'sec') return 'time'
  const weighted = (unit === 'lbs' || unit === 'kg') && logs.some((l) => l.sets.some((s) => (s.weight ?? 0) > 0))
  return weighted ? 'e1rm' : 'reps'
}

/** Best value of a metric across logs (0 when nothing usable was logged). */
export function metricValue(metric: CompareMetric, logs: { sets: LoggedSet[] }[]): number {
  const b = bestsOf(logs.map((l) => ({ exerciseId: 0, performedOn: '', sets: l.sets })))
  if (metric === 'time') return Number.isFinite(b.time) ? b.time : 0
  return b[metric]
}

/** Whether `a` beats `b` (times: lower is better). */
export const beats = (metric: CompareMetric, a: number, b: number) => a > 0 && (metric === 'time' ? a < b : a > b)

export interface PastYou {
  date: string
  value: number
  metric: CompareMetric
}

/** Logs this old or older count as "last month's you". */
export const PAST_YOU_MIN_DAYS = 21
/** Prefer a session from this window (about 3–5 weeks ago). */
const PAST_YOU_MAX_DAYS = 35

/**
 * Your best single session on a lift from about four weeks ago: the best one 3–5 weeks back, or else
 * the most recent one before that. Excluded logs (bad form, pre-injury) never count.
 */
export function pastYou(unit: Unit, logs: ExerciseLog[], today: string): PastYou | null {
  const old = logs
    .filter((l) => !l.excludedReason && l.performedOn <= addDays(today, -PAST_YOU_MIN_DAYS))
    .sort((a, b) => b.performedOn.localeCompare(a.performedOn))
  const metric = metricFor(unit, old)
  if (!metric || !old.length) return null
  const window = old.filter((l) => l.performedOn >= addDays(today, -PAST_YOU_MAX_DAYS))
  const pool = window.length ? window : [old[0]]
  let best: PastYou | null = null
  for (const l of pool) {
    const value = metricValue(metric, [l])
    if (value > 0 && (!best || beats(metric, value, best.value))) best = { date: l.performedOn, value, metric }
  }
  return best
}

export interface Improvement {
  metric: CompareMetric
  /** Best in your first session (on or after `since`). */
  start: number
  best: number
  /** Percent better than your start (times: percent faster). */
  pct: number
  sessions: number
  /** Percent vs. your start after each session, oldest first (for trend charts). */
  trend: { date: string; pct: number }[]
}

/**
 * How far you've come on a lift since your first session (or since your PR baseline, `since`).
 * Needs two sessions; excluded logs are skipped.
 */
export function improvement(unit: Unit, logs: ExerciseLog[], since?: string | null): Improvement | null {
  const eligible = logs
    .filter((l) => !l.excludedReason && (!since || l.performedOn >= since))
    .sort((a, b) => a.performedOn.localeCompare(b.performedOn))
  const metric = metricFor(unit, eligible)
  if (!metric || eligible.length < 2) return null
  const start = metricValue(metric, [eligible[0]])
  if (start <= 0) return null
  const pctOf = (v: number) => Math.round(((metric === 'time' ? start - v : v - start) / start) * 1000) / 10
  const best = metricValue(metric, eligible)
  return {
    metric,
    start,
    best,
    pct: pctOf(best),
    sessions: eligible.length,
    trend: eligible.map((l) => ({ date: l.performedOn, pct: pctOf(metricValue(metric, [l])) })),
  }
}
