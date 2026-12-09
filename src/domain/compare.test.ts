import { describe, expect, it } from 'vitest'
import { beats, improvement, metricValue, pastYou } from './compare'
import { log } from './testing'

describe('past you', () => {
  const today = '2026-12-08'

  it('picks your best session from about four weeks ago', () => {
    const logs = [
      log('2026-11-30', [[5, 300]]), // too recent
      log('2026-11-10', [[5, 200]]),
      log('2026-11-06', [[5, 210]]),
      log('2026-10-01', [[5, 250]]), // older than the window
    ]
    expect(pastYou('lbs', logs, today)).toEqual({ date: '2026-11-06', value: 245, metric: 'e1rm' })
  })

  it('falls back to your latest session before the window, and skips excluded logs', () => {
    const logs = [{ ...log('2026-11-10', [[5, 400]]), excludedReason: 'Bad form' }, log('2026-09-01', [[8, 100]])]
    expect(pastYou('lbs', logs, today)).toMatchObject({ date: '2026-09-01', metric: 'e1rm' })
  })

  it('compares reps for body-weight lifts and has nothing to show for new ones', () => {
    expect(pastYou('bw', [log('2026-11-10', [[12, null]])], today)).toMatchObject({ value: 12, metric: 'reps' })
    expect(pastYou('lbs', [log('2026-12-01', [[5, 100]])], today)).toBeNull()
    expect(pastYou('min', [log('2026-11-10', [[null, null]])], today)).toBeNull()
  })

  it('knows when today beats it', () => {
    expect(beats('e1rm', metricValue('e1rm', [{ sets: [{ reps: 5, weight: 215, durationSec: null }] }]), 245)).toBe(
      true,
    )
    expect(beats('time', 50, 60)).toBe(true)
    expect(beats('reps', 0, 0)).toBe(false)
  })
})

describe('improvement since you started', () => {
  it('measures your best against your first session', () => {
    const imp = improvement('lbs', [
      log('2026-10-01', [[5, 100]]),
      log('2026-11-01', [[5, 125]]),
      log('2026-11-15', [[5, 120]]),
    ])
    expect(imp).toMatchObject({ metric: 'e1rm', sessions: 3 })
    expect(imp!.pct).toBeCloseTo(25, 0)
    expect(imp!.trend.map((t) => Math.round(t.pct))).toEqual([0, 25, 20])
  })

  it('restarts from the PR baseline and needs two sessions', () => {
    const logs = [log('2026-06-01', [[5, 300]]), log('2026-10-01', [[5, 100]]), log('2026-11-01', [[5, 110]])]
    expect(improvement('lbs', logs, '2026-09-01')!.pct).toBeCloseTo(10, 0)
    expect(improvement('lbs', [log('2026-10-01', [[5, 100]])])).toBeNull()
  })

  it('counts faster times as improvement', () => {
    const run = (d: string, sec: number) => ({
      exerciseId: 1,
      performedOn: d,
      sets: [{ reps: null, weight: null, durationSec: sec }],
    })
    expect(improvement('sec', [run('2026-10-01', 100), run('2026-11-01', 80)])!.pct).toBe(20)
  })
})
