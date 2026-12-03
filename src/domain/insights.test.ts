import { describe, expect, it } from 'vitest'
import { detectPRs, prTimeline } from './prs'
import { standingFor } from './standards'
import { config, log } from './testing'
import { trendLine } from './trend'
import { totalXp, xpStanding } from './xp'

describe('PR exclusions', () => {
  const hurt = { ...log('2026-06-01', [[5, 225]]), excludedReason: 'Pre-injury' }
  const history = [hurt, log('2026-07-01', [[5, 185]])]

  it('ignores excluded logs as the best to beat', () => {
    const prs = detectPRs(config(), history, log('2026-07-08', [[5, 195]]))
    expect(prs.map((p) => p.kind)).toEqual(['weight', 'e1rm'])
    expect(prs[0].previous).toBe(185)
  })

  it('never flags an excluded log as a PR', () => {
    const sloppy = { ...log('2026-07-08', [[5, 205]]), excludedReason: 'Bad form' }
    expect(detectPRs(config(), history, sloppy)).toEqual([])
  })

  it('only counts logs on or after the PR baseline date', () => {
    const fresh = config({ prSince: '2026-07-01' })
    const all = [log('2026-05-01', [[5, 250]]), log('2026-07-01', [[5, 185]])]
    expect(detectPRs(fresh, all, log('2026-07-08', [[5, 190]]))[0]).toMatchObject({ value: 190, previous: 185 })
  })

  it('builds a dated timeline with PRs and eligibility', () => {
    const timeline = prTimeline(config(), [log('2026-07-08', [[5, 195]]), ...history])
    expect(timeline.map((t) => t.log.performedOn)).toEqual(['2026-06-01', '2026-07-01', '2026-07-08'])
    expect(timeline.map((t) => t.eligible)).toEqual([false, true, true])
    expect(timeline.map((t) => t.prs.length)).toEqual([0, 0, 2])
  })
})

describe('standingFor', () => {
  it('places an e1RM between thresholds and reports progress to the next level', () => {
    const s = standingFor('Barbell Bench Press', 'male', 170, 209)!
    expect(s.thresholds).toEqual([85, 128, 213, 298, 340])
    expect(s).toMatchObject({ level: 1, label: 'Novice', nextLabel: 'Intermediate', nextThreshold: 213 })
    expect(s.progress).toBeCloseTo((209 - 128) / (213 - 128))
  })

  it('reports Untrained below the first threshold and caps at Elite', () => {
    expect(standingFor('Barbell Deadlift', 'male', 170, 100)!.label).toBe('Untrained')
    expect(standingFor('Barbell Deadlift', 'male', 170, 600)).toMatchObject({ label: 'Elite', progress: 1 })
  })

  it('matches exercise names case-insensitively and returns null for unknown lifts', () => {
    expect(standingFor('barbell ohp', 'female', 140, 60)).not.toBeNull()
    expect(standingFor('Cable Face Pulls', 'male', 170, 100)).toBeNull()
  })
})

describe('xp', () => {
  it('weights sets, workouts, PRs and streak weeks', () => {
    expect(totalXp({ sets: 10, workouts: 1, prs: 1, streakWeeks: 1 })).toBe(100 + 25 + 100 + 50)
  })

  it('derives a level with progress toward the next one', () => {
    expect(xpStanding(0)).toMatchObject({ level: 1, levelStartXp: 0, nextLevelXp: 250 })
    expect(xpStanding(1000)).toMatchObject({ level: 3, levelStartXp: 750, nextLevelXp: 1500 })
    expect(xpStanding(1000).progress).toBeCloseTo(250 / 750)
  })
})

describe('trendLine', () => {
  it('fits a straight line through the points, skipping gaps', () => {
    expect(trendLine([100, null, 110, 115])).toEqual([100, 105, 110, 115])
  })

  it('needs at least three points', () => {
    expect(trendLine([100, 110])).toBeNull()
  })
})
