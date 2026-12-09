import { describe, expect, it } from 'vitest'
import { STAIRS, trackProgress, trackSeries, trackTotal } from './landmarks'

describe('landmark climbs', () => {
  it('counts conquered landmarks and the next target', () => {
    const p = trackProgress(STAIRS, 2015)
    expect(p.conquered.map((c) => c.landmark.id)).toEqual(['liberty', 'eiffel', 'empire', 'cn'])
    expect(p.conquered[0].times).toBe(5)
    expect(p.next).toMatchObject({ remaining: 134 })
    expect(p.next.landmark.id).toBe('willis')
  })

  it('keeps going past the tallest landmark', () => {
    expect(trackProgress(STAIRS, 3000).next).toMatchObject({ remaining: 2818 })
  })

  it('sums logged steps', () => {
    expect(trackTotal(STAIRS, [{ session_exercises: [{ sets: [{ steps: 2015 }, { steps: null }] }] }])).toBe(2015)
  })

  it('builds a dated running total', () => {
    const s = (performed_on: string, steps: number) => ({ performed_on, session_exercises: [{ sets: [{ steps }] }] })
    expect(trackSeries(STAIRS, [s('2026-12-03', 300), s('2026-12-01', 200), s('2026-12-02', 0)])).toEqual([
      { date: '2026-12-01', value: 200 },
      { date: '2026-12-03', value: 500 },
    ])
  })
})
