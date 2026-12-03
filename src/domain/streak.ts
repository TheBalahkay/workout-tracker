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
export function computeStreak(sessionDates: string[], today: string): Streak {
  const perWeek = new Map<string, number>()
  for (const d of new Set(sessionDates)) {
    const wk = weekStart(d)
    perWeek.set(wk, (perWeek.get(wk) ?? 0) + 1)
  }
  const qualifies = (wk: string) => (perWeek.get(wk) ?? 0) >= STREAK_MIN_SESSIONS

  const thisWeekStart = weekStart(today)
  const thisWeek = perWeek.get(thisWeekStart) ?? 0

  let current = 0
  for (let wk = addDays(thisWeekStart, -7); qualifies(wk); wk = addDays(wk, -7)) current++
  if (thisWeek >= STREAK_MIN_SESSIONS) current++

  let longest = 0
  let run = 0
  let prev: string | null = null
  for (const wk of [...perWeek.keys()].sort()) {
    const consecutive = prev !== null && daysBetween(prev, wk) === 7
    run = qualifies(wk) ? (consecutive ? run + 1 : 1) : 0
    longest = Math.max(longest, run)
    prev = wk
  }

  const daysLeft = 6 - daysBetween(thisWeekStart, today)
  const needed = Math.max(0, STREAK_MIN_SESSIONS - thisWeek)
  return { current, longest, thisWeek, needed, daysLeft, atRisk: needed > 0 && needed > daysLeft }
}
