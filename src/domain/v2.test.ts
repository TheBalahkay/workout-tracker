import { describe, expect, it } from 'vitest'
import { muscleGroupsFromWeights, muscleWeights, normalizeMuscle } from './muscles'
import { painNotes } from './pain'
import { rehabSuggestion } from './rehab'
import { analyzeVolume, DEFAULT_VOLUME_SETTINGS } from './volume'

describe('muscles', () => {
  it('maps library names to canonical muscles', () => {
    expect(normalizeMuscle('Anterior Delt')).toEqual(['front_delts'])
    expect(normalizeMuscle(' upper back ')).toEqual(['upper_back'])
    expect(normalizeMuscle('Back')).toEqual(['lats', 'upper_back'])
    expect(normalizeMuscle('Something new')).toEqual([])
  })

  it('derives fractional weights from list order: first = 1.0, the rest = 0.5', () => {
    expect(muscleWeights({ muscle_groups: ['Chest', 'Triceps', 'Anterior Delt'] })).toEqual({
      chest: 1,
      triceps: 0.5,
      front_delts: 0.5,
    })
  })

  it('prefers explicit weights and turns them back into display names', () => {
    const explicit = { muscle_groups: ['Chest'], muscle_weights: { triceps: 1, chest: 0.5 } }
    expect(muscleWeights(explicit)).toEqual({ triceps: 1, chest: 0.5 })
    expect(muscleGroupsFromWeights({ chest: 0.5, triceps: 1 })).toEqual(['Triceps', 'Chest'])
  })
})

describe('analyzeVolume', () => {
  const weights = (id: number) => (id === 1 ? { chest: 1, triceps: 0.5 } : { quads: 1 })
  const entries = [
    { performedOn: '2026-12-01', exerciseId: 1, exerciseName: 'Bench', sets: [{ rir: 1 }, { rir: 2 }] },
    { performedOn: '2026-12-03', exerciseId: 1, exerciseName: 'Bench', sets: [{ rir: 0 }, { rir: 5 }] },
    { performedOn: '2026-11-20', exerciseId: 2, exerciseName: 'Squat', sets: [{ rir: 1 }] },
  ]

  it('sums fractional sets and distinct days inside the window', () => {
    const v = analyzeVolume(entries, weights, DEFAULT_VOLUME_SETTINGS, '2026-11-30', '2026-12-06')
    const chest = v.find((m) => m.id === 'chest')!
    const triceps = v.find((m) => m.id === 'triceps')!
    expect(chest).toMatchObject({ sets: 4, sessions: 2, status: 'met', deficit: 0 })
    expect(triceps).toMatchObject({ sets: 2, status: 'below', deficit: 2 })
    expect(v.find((m) => m.id === 'quads')).toMatchObject({ sets: 0, status: 'untrained' })
    expect(chest.contributors).toEqual([{ exerciseId: 1, name: 'Bench', sets: 4, weight: 1, fractional: 4 }])
  })

  it('optionally counts only hard sets (RIR ≤ 3)', () => {
    const v = analyzeVolume(
      entries,
      weights,
      { ...DEFAULT_VOLUME_SETTINGS, hardOnly: true },
      '2026-11-30',
      '2026-12-06',
    )
    expect(v.find((m) => m.id === 'chest')!.sets).toBe(3)
  })

  it('flags heavy volume above the threshold', () => {
    const v = analyzeVolume(entries, weights, { mvd: 1, heavy: 3, hardOnly: false }, '2026-11-30', '2026-12-06')
    expect(v.find((m) => m.id === 'chest')!.status).toBe('heavy')
  })
})

describe('painNotes', () => {
  const dates: Record<number, string[]> = {
    1: ['2026-12-03', '2026-12-01', '2026-11-28'],
    2: ['2026-12-02', '2026-11-25'],
  }
  const weights = (id: number) => (id === 1 ? { adductors: 1 } : { adductors: 0.5, quads: 1 })
  const notes = (logs: { exerciseId: number; loggedOn: string; rating: number }[]) =>
    painNotes(
      logs,
      (id) => dates[id] ?? [],
      (id) => (id === 1 ? 'Cossack Squats' : 'Split Squats'),
      weights,
      '2026-12-03',
    )

  it('flags an exercise with pain on each of its last two sessions', () => {
    const n = notes([
      { exerciseId: 1, loggedOn: '2026-12-03', rating: 4 },
      { exerciseId: 1, loggedOn: '2026-12-01', rating: 3 },
    ])
    expect(n).toHaveLength(1)
    expect(n[0]).toMatchObject({ kind: 'exercise', exerciseId: 1 })
    expect(n[0].message).toContain('last 2 times you did Cossack Squats')
  })

  it('ignores mild ratings and single occurrences', () => {
    expect(
      notes([
        { exerciseId: 1, loggedOn: '2026-12-03', rating: 2 },
        { exerciseId: 1, loggedOn: '2026-12-01', rating: 2 },
      ]),
    ).toEqual([])
    expect(notes([{ exerciseId: 1, loggedOn: '2026-12-03', rating: 6 }])).toEqual([])
  })

  it('flags a muscle when pain shows up across different exercises that work it', () => {
    const n = notes([
      { exerciseId: 1, loggedOn: '2026-12-03', rating: 4 },
      { exerciseId: 2, loggedOn: '2026-12-02', rating: 5 },
    ])
    expect(n.map((x) => x.key)).toEqual(['muscle-adductors'])
    expect(n[0].message).toContain('Cossack Squats, Split Squats')
  })
})

describe('rehabSuggestion', () => {
  const log = (stepIndex: number, pain: number | null, loggedOn: string, completed = true) => ({
    stepIndex,
    pain,
    loggedOn,
    completed,
  })

  it('suggests stepping up after two comfortable completed sessions', () => {
    expect(rehabSuggestion([log(0, 1, '2026-12-03'), log(0, 2, '2026-12-01')], 0, 4)?.kind).toBe('advance')
  })

  it('suggests stepping back when discomfort spikes', () => {
    expect(rehabSuggestion([log(1, 6, '2026-12-03')], 1, 4)?.kind).toBe('step-back')
    expect(rehabSuggestion([log(0, 6, '2026-12-03')], 0, 4)?.kind).toBe('hold')
  })

  it('holds on moderate discomfort and stays quiet otherwise', () => {
    expect(rehabSuggestion([log(1, 3, '2026-12-03')], 1, 4)?.kind).toBe('hold')
    expect(rehabSuggestion([log(1, 0, '2026-12-03')], 1, 4)).toBeNull()
    expect(rehabSuggestion([log(3, 0, '2026-12-03'), log(3, 0, '2026-12-01')], 3, 4)).toBeNull()
  })
})
