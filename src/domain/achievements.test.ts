import { describe, expect, it } from 'vitest'
import { ACHIEVEMENTS, countSeries, evaluate, maxSeries, showcase, sumSeries } from './achievements'
import { computeStreak, streakSeries } from './streak'

const def = (id: string) => ACHIEVEMENTS.find((a) => a.id === id)!

describe('achievements', () => {
  it('dates each tier and measures progress to the next', () => {
    const dates = Array.from({ length: 12 }, (_, i) => `2026-01-${String(i + 1).padStart(2, '0')}`)
    const s = evaluate(def('workouts'), countSeries(dates))
    expect(s.tier).toBe(2)
    expect(s.title).toBe('Regular')
    expect(s.earnedOn).toBe('2026-01-10')
    expect(s.tiers[0]).toMatchObject({ name: 'First Rep', earnedOn: '2026-01-01' })
    expect(s.tiers[2]).toMatchObject({ at: 25, earnedOn: null })
    expect(s.next).toMatchObject({ remaining: 13, toGo: '13 workouts' })
    expect(s.next!.progress).toBeCloseTo(2 / 15)
  })

  it('is locked with no data and has no next tier once maxed', () => {
    const locked = evaluate(def('prs'), [])
    expect(locked).toMatchObject({ tier: 0, earnedOn: null, title: 'First PR' })
    const maxed = evaluate(def('balanced'), countSeries(Array(20).fill('2026-02-02')))
    expect(maxed.tier).toBe(3)
    expect(maxed.next).toBeNull()
  })

  it('explains landmark climbs as repeat laps', () => {
    const s = evaluate(def('stairs-liberty'), sumSeries([{ date: '2026-12-01', amount: 2015 }]))
    expect(s.tier).toBe(5)
    expect(s.tierCount).toBeNull()
    expect(s.title).toBe('Statue of Liberty ×5')
    expect(s.explain).toBe('Statue of Liberty ×5 = your 2,015 lifetime steps climb its 377 steps 5 times.')
    expect(s.next).toMatchObject({ remaining: 377 * 6 - 2015 })
    expect(s.tiers).toHaveLength(6)
  })

  it('dates landmark laps by the session that crossed them', () => {
    const s = evaluate(
      def('stairs-liberty'),
      sumSeries([
        { date: '2026-12-02', amount: 400 },
        { date: '2026-12-01', amount: 300 },
      ]),
    )
    expect(s.tiers[0].earnedOn).toBe('2026-12-02')
  })

  it('showcases pinned public badges first, then the most recent', () => {
    const states = [
      evaluate(def('workouts'), countSeries(['2026-01-01'])),
      evaluate(def('prs'), countSeries(['2026-03-01'])),
      evaluate(def('comeback'), countSeries(['2026-04-01'])),
      evaluate(def('streak'), []),
    ]
    expect(showcase(states, undefined).map((s) => s.def.id)).toEqual(['prs', 'workouts'])
    expect(showcase(states, ['comeback', 'streak', 'workouts']).map((s) => s.def.id)).toEqual(['workouts', 'prs'])
  })

  it('defaults to one badge per category before repeating one', () => {
    const steps = sumSeries([{ date: '2026-05-01', amount: 2000 }])
    const states = [
      evaluate(def('stairs-liberty'), steps),
      evaluate(def('stairs-eiffel'), steps),
      evaluate(def('stairs-empire'), steps),
      evaluate(def('workouts'), countSeries(['2026-01-01'])),
    ]
    expect(showcase(states, []).map((s) => s.def.id)).toEqual(['stairs-liberty', 'workouts', 'stairs-eiffel'])
  })

  it('keeps a running max', () => {
    expect(
      maxSeries([
        { date: '2026-01-03', value: 2 },
        { date: '2026-01-01', value: 1 },
        { date: '2026-01-02', value: 3 },
      ]),
    ).toEqual([
      { date: '2026-01-01', value: 1 },
      { date: '2026-01-02', value: 3 },
    ])
  })
})

describe('streak series', () => {
  it('matches the longest streak and dates the qualifying day', () => {
    // Weeks of Dec 1, 8 and 22 qualify; Dec 15 is shielded.
    const dates = ['2025-12-01', '2025-12-03', '2025-12-08', '2025-12-10', '2025-12-22', '2025-12-24', '2025-12-25']
    const series = streakSeries(dates, ['2025-12-15'])
    expect(series).toEqual([
      { date: '2025-12-03', value: 1 },
      { date: '2025-12-10', value: 2 },
      { date: '2025-12-24', value: 3 },
    ])
    expect(computeStreak(dates, '2025-12-28', ['2025-12-15']).longest).toBe(3)
  })

  it('resets on a missed week', () => {
    const series = streakSeries(['2025-12-01', '2025-12-02', '2025-12-15', '2025-12-16'])
    expect(series.at(-1)!.value).toBe(1)
  })
})
