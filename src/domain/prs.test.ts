import { describe, expect, it } from 'vitest'
import { detectPRs } from './prs'
import { config, log } from './testing'

describe('detectPRs', () => {
  const history = [
    log('2026-06-29', [
      [8, 160],
      [8, 160],
    ]),
    log('2026-07-06', [
      [8, 165],
      [7, 165],
    ]),
  ]

  it('never flags a first-ever log', () => {
    expect(detectPRs(config(), [], log('2026-06-08', [[7, 140]]))).toEqual([])
  })

  it('flags a heavier weight and a better e1RM', () => {
    const prs = detectPRs(
      config(),
      history,
      log('2026-07-13', [
        [8, 170],
        [8, 170],
      ]),
    )
    expect(prs.map((p) => p.kind)).toEqual(['weight', 'e1rm'])
    expect(prs[0]).toEqual({ kind: 'weight', value: 170, previous: 165 })
  })

  it('flags an e1RM PR from extra reps at the same weight', () => {
    const prs = detectPRs(config(), history, log('2026-07-13', [[10, 165]]))
    expect(prs).toEqual([{ kind: 'e1rm', value: 220, previous: 209 }])
  })

  it('judges a session only against earlier ones, so later sessions do not change it', () => {
    const withLater = [
      ...history,
      log('2026-07-13', [
        [8, 170],
        [8, 170],
      ]),
    ]
    const current = history[1]
    expect(detectPRs(config(), withLater, current)).toEqual(detectPRs(config(), history, current))
    expect(detectPRs(config(), withLater, current).map((p) => p.kind)).toEqual(['weight', 'e1rm'])
  })

  it('flags rep PRs for AMRAP exercises', () => {
    const amrap = config({ category: 'amrap', unit: 'bw' })
    const prs = detectPRs(amrap, [log('2026-07-01', [[12, null]])], log('2026-07-08', [[14, null]]))
    expect(prs).toEqual([{ kind: 'reps', value: 14, previous: 12 }])
  })

  it('ignores conditioning and rehab weight changes', () => {
    const rehab = config({ category: 'rehab' })
    expect(detectPRs(rehab, history, log('2026-07-13', [[12, 200]]))).toEqual([])
  })
})

describe('cardio PRs', () => {
  const run = (date: string, min: number, km: number | null, steps: number | null = null) => ({
    exerciseId: 1,
    performedOn: date,
    sets: [{ reps: null, weight: null, durationSec: min * 60, distanceM: km ? km * 1000 : null, steps }],
  })
  const cfg = config({ unit: 'min', category: 'conditioning' })
  it('compares pace and distance when distance is logged', () => {
    expect(detectPRs(cfg, [run('2026-12-01', 30, 5)], run('2026-12-03', 30, 5.5)).map((p) => p.kind)).toEqual([
      'pace',
      'distance',
    ])
  })
  it('compares steps when output is logged, otherwise the longest session', () => {
    expect(detectPRs(cfg, [run('2026-12-01', 25, null, 2015)], run('2026-12-03', 25, null, 2100))[0].kind).toBe(
      'output',
    )
    expect(detectPRs(cfg, [run('2026-12-01', 20, null)], run('2026-12-03', 30, null))[0].kind).toBe('duration')
  })
})
