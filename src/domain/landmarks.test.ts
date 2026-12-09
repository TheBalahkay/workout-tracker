import { describe, expect, it } from 'vitest'
import {
  exerciseLookup,
  formatAmount,
  ROWING,
  RUN_WALK,
  STAIRS,
  TRACKS,
  trackProgress,
  trackSeries,
  trackTotal,
} from './landmarks'

const exerciseOf = exerciseLookup([
  { id: 1, name: 'Stair Climber', unit: 'min' },
  { id: 2, name: 'Run', unit: 'min' },
  { id: 3, name: 'Incline Walk', unit: 'min' },
  { id: 4, name: 'Rowing Machine', unit: 'min' },
  { id: 5, name: 'Barbell Rows', unit: 'lbs' },
  { id: 6, name: 'Sled Push', unit: 'min' },
  { id: 7, name: 'Bike', unit: 'min' },
])
const session = (
  exercise_id: number,
  sets: { steps?: number | null; distance_m?: number | null }[],
  performed_on = '',
) => ({
  performed_on,
  session_exercises: [{ exercise_id, sets }],
})

describe('landmark climbs', () => {
  it('counts conquered landmarks and the next target', () => {
    const p = trackProgress(STAIRS, 2015)
    expect(p.conquered.map((c) => c.landmark.id)).toEqual(['liberty', 'eiffel', 'empire', 'cn'])
    expect(p.conquered[0].times).toBe(5)
    expect(p.next).toMatchObject({ remaining: 134 })
    expect(p.next.landmark.id).toBe('willis')
  })

  it('climbs mountains after the towers, then laps Everest', () => {
    expect(trackProgress(STAIRS, 3000).next.landmark.id).toBe('kilimanjaro')
    expect(trackProgress(STAIRS, 50000).next).toMatchObject({ remaining: 2 * 43548 - 50000 })
  })

  it('sums logged steps from stair exercises only', () => {
    const sessions = [session(1, [{ steps: 2015 }, { steps: null }]), session(3, [{ steps: 900 }])]
    expect(trackTotal(STAIRS, sessions, exerciseOf)).toBe(2015)
  })

  it('builds a dated running total', () => {
    const s = (date: string, steps: number) => session(1, [{ steps }], date)
    expect(trackSeries(STAIRS, [s('2026-12-03', 300), s('2026-12-01', 200), s('2026-12-02', 0)], exerciseOf)).toEqual([
      { date: '2026-12-01', value: 200 },
      { date: '2026-12-03', value: 500 },
    ])
  })
})

describe('distance tracks', () => {
  const sessions = [
    session(2, [{ distance_m: 42195 }]),
    session(3, [{ distance_m: 1609.344 }]),
    session(4, [{ distance_m: 7000 }]),
    session(5, [{ distance_m: 5000 }]),
    session(6, [{ distance_m: 400 }]),
    session(7, [{ distance_m: 20000 }]),
  ]

  it('run/walk counts runs and walks in miles, not bike rides', () => {
    expect(trackTotal(RUN_WALK, sessions, exerciseOf)).toBeCloseTo(26.219 + 1, 2)
    expect(trackProgress(RUN_WALK, 27.2).conquered.map((c) => `${c.landmark.id}×${c.times}`)).toEqual([
      'golden-gate×16',
      'central-park×4',
      'marathon×1',
    ])
  })

  it('rowing counts the rower only, never barbell rows or sled pushes', () => {
    expect(trackTotal(ROWING, sessions, exerciseOf)).toBe(7000)
    expect(trackProgress(ROWING, 7000).next.landmark.id).toBe('channel')
  })

  it('keeps landmarks smallest first with unique ids', () => {
    for (const t of TRACKS) {
      const amounts = t.landmarks.map((l) => l.amount)
      expect(amounts).toEqual([...amounts].sort((a, b) => a - b))
      expect(new Set(t.landmarks.map((l) => l.id)).size).toBe(amounts.length)
    }
  })

  it('formats totals down and distances to go up', () => {
    expect(formatAmount(RUN_WALK, 41.0089)).toBe('41')
    expect(formatAmount(RUN_WALK, 6.15, 'up')).toBe('6.2')
    expect(formatAmount(RUN_WALK, 26.2, 'up')).toBe('26.2')
    expect(formatAmount(ROWING, 9200)).toBe('9,200')
  })
})
