import { addDays, daysBetween, weekStart } from './dates'

export const STREAK_MIN_SESSIONS = 2

export interface Streak {
  current: number
  longest: number
  thisWeek: number
  needed: number
  daysLeft: number
  atRisk: boolean
}

/**
 * A streak week is a Monday–Sunday week with at least STREAK_MIN_SESSIONS distinct training days.
 * The current week counts once its minimum is met, and never breaks the streak while in progress.
 */
/** `shieldedWeeks` (Monday dates) neither break nor extend a streak — recovery weeks don't punish you. */
export function computeStreak(sessionDates: string[], today: string, shieldedWeeks: string[] = []): Streak {
  const shielded = new Set(shieldedWeeks)
  const perWeek = new Map<string, number>()
  for (const d of new Set(sessionDates)) {
    const wk = weekStart(d)
    perWeek.set(wk, (perWeek.get(wk) ?? 0) + 1)
  }
  const qualifies = (wk: string) => (perWeek.get(wk) ?? 0) >= STREAK_MIN_SESSIONS

  const thisWeekStart = weekStart(today)
  const thisWeek = perWeek.get(thisWeekStart) ?? 0

  let current = 0
  for (let wk = addDays(thisWeekStart, -7); qualifies(wk) || shielded.has(wk); wk = addDays(wk, -7)) {
    if (qualifies(wk)) current++
  }
  if (thisWeek >= STREAK_MIN_SESSIONS) current++

  let longest = 0
  let run = 0
  let prev: string | null = null
  for (const wk of [...new Set([...perWeek.keys(), ...shielded])].sort()) {
    const consecutive = prev !== null && daysBetween(prev, wk) === 7
    if (shielded.has(wk) && !qualifies(wk)) {
      if (!consecutive) run = 0
      prev = wk
      continue
    }
    run = qualifies(wk) ? (consecutive ? run + 1 : 1) : 0
    longest = Math.max(longest, run)
    prev = wk
  }

  const daysLeft = 6 - daysBetween(thisWeekStart, today)
  const needed = Math.max(0, STREAK_MIN_SESSIONS - thisWeek)
  return { current, longest, thisWeek, needed, daysLeft, atRisk: needed > 0 && needed > daysLeft }
}

/**
 * Longest streak so far, dated by the training day that made each week count (oldest first).
 * Same rules as `computeStreak().longest`, so the last value always matches it.
 */
export function streakSeries(sessionDates: string[], shieldedWeeks: string[] = []): { date: string; value: number }[] {
  const shielded = new Set(shieldedWeeks)
  const days = new Map<string, string[]>()
  for (const d of [...new Set(sessionDates)].sort()) days.set(weekStart(d), [...(days.get(weekStart(d)) ?? []), d])
  const out: { date: string; value: number }[] = []
  let longest = 0
  let run = 0
  let prev: string | null = null
  for (const wk of [...new Set([...days.keys(), ...shielded])].sort()) {
    const consecutive = prev !== null && daysBetween(prev, wk) === 7
    const qualifyingDay = days.get(wk)?.[STREAK_MIN_SESSIONS - 1]
    prev = wk
    if (!qualifyingDay) {
      if (!shielded.has(wk) || !consecutive) run = 0
      continue
    }
    run = consecutive ? run + 1 : 1
    if (run > longest) out.push({ date: qualifyingDay, value: (longest = run) })
  }
  return out
}
