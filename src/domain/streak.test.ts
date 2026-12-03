import { describe, expect, it } from 'vitest'
import { computeStreak } from './streak'
import { weekStart } from './dates'

describe('weekStart', () => {
  it('returns the Monday of the week, treating Sunday as the last day', () => {
    expect(weekStart('2026-12-03')).toBe('2026-11-30') // Thursday
    expect(weekStart('2026-12-06')).toBe('2026-11-30') // Sunday
    expect(weekStart('2026-11-30')).toBe('2026-11-30') // Monday
  })
})

describe('computeStreak', () => {
  // Weeks starting Nov 9, Nov 16, Nov 23 each have 2+ sessions.
  const dates = ['2026-11-09', '2026-11-11', '2026-11-16', '2026-11-18', '2026-11-20', '2026-11-23', '2026-11-25']

  it('counts consecutive qualifying past weeks', () => {
    const s = computeStreak(dates, '2026-12-01') // Tuesday, nothing logged yet this week
    expect(s).toMatchObject({ current: 3, longest: 3, thisWeek: 0, needed: 2, daysLeft: 5, atRisk: false })
  })

  it('adds the current week once its minimum is met', () => {
    const s = computeStreak([...dates, '2026-11-30', '2026-12-02'], '2026-12-03')
    expect(s.current).toBe(4)
  })

  it('breaks on a skipped week', () => {
    const s = computeStreak(['2026-11-02', '2026-11-04', ...dates.slice(2)], '2026-12-01')
    expect(s.current).toBe(2)
    expect(s.longest).toBe(2)
  })

  it('counts multiple entries on the same day once', () => {
    expect(computeStreak(['2026-11-23', '2026-11-23'], '2026-11-24').thisWeek).toBe(1)
  })

  it('flags the streak at risk when there are not enough days left', () => {
    const s = computeStreak([...dates, '2026-12-05'], '2026-12-06') // Sunday, 1 of 2 done
    expect(s).toMatchObject({ needed: 1, daysLeft: 0, atRisk: true })
  })
})
