import { describe, expect, it } from 'vitest'
import { nextGoal } from './progression'
import { config, log } from './testing'

describe('nextGoal — strength double progression', () => {
  it('starts at the target reps with no weight when there is no history', () => {
    expect(nextGoal(config(), null)).toEqual({ status: 'new', weight: null, reps: 8, durationSec: null })
  })

  it('advances by the increment when every set hits the target', () => {
    const goal = nextGoal(
      config(),
      log('2026-07-06', [
        [8, 165],
        [8, 165],
      ]),
    )
    expect(goal).toMatchObject({ status: 'advance', weight: 170, reps: 8 })
  })

  it('holds the weight when any set falls short', () => {
    const goal = nextGoal(
      config(),
      log('2026-07-06', [
        [8, 165],
        [7, 165],
      ]),
    )
    expect(goal).toMatchObject({ status: 'hold', weight: 165, reps: 8 })
  })

  it('evaluates every set, not just the first two', () => {
    const goal = nextGoal(
      config(),
      log('2026-07-06', [
        [8, 165],
        [8, 165],
        [6, 165],
      ]),
    )
    expect(goal.status).toBe('hold')
  })

  it('handles fractional increments without float noise', () => {
    const goal = nextGoal(
      config({ targetReps: 5, increment: 2.5 }),
      log('2026-07-06', [
        [5, 52.5],
        [5, 52.5],
      ]),
    )
    expect(goal.weight).toBe(55)
  })

  it('reports target-hit when no increment is configured', () => {
    const goal = nextGoal(
      config({ increment: 0 }),
      log('2026-07-06', [
        [8, 100],
        [8, 100],
      ]),
    )
    expect(goal).toMatchObject({ status: 'target-hit', weight: 100, reps: 8 })
  })

  it('adds reps instead of weight for rep-progression exercises', () => {
    const goal = nextGoal(
      config({ targetReps: 20, increment: 2, progression: 'reps' }),
      log('2026-07-06', [
        [20, null],
        [22, null],
      ]),
    )
    expect(goal).toMatchObject({ status: 'advance', weight: null, reps: 22 })
  })
})

describe('nextGoal — other categories', () => {
  it('asks to beat the best rep count for AMRAP', () => {
    const goal = nextGoal(
      config({ category: 'amrap', unit: 'bw' }),
      log('2026-07-06', [
        [12, null],
        [10, null],
      ]),
    )
    expect(goal).toMatchObject({ status: 'beat', reps: 13 })
  })

  it('repeats the last effort for conditioning and rehab', () => {
    const goal = nextGoal(
      config({ category: 'rehab' }),
      log('2026-07-06', [
        [12, 110],
        [12, 110],
      ]),
    )
    expect(goal).toMatchObject({ status: 'repeat', weight: 110, reps: 12 })
  })

  it('targets the best time for timed exercises', () => {
    const last = { exerciseId: 1, performedOn: '2026-07-06', sets: [{ reps: null, weight: null, durationSec: 172 }] }
    expect(nextGoal(config({ category: 'conditioning', unit: 'sec' }), last)).toMatchObject({
      status: 'repeat',
      durationSec: 172,
    })
  })
})
