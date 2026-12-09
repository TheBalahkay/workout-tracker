import { describe, expect, it } from 'vitest'
import {
  bossRaid,
  canUseShield,
  computeStats,
  computeXp,
  ghostBest,
  formRuns,
  isWorkingSet,
  WEEKLY_MUSCLE_CAP,
} from './game'
import { computeStreak } from './streak'

const set = (reps: number | null, weight: number | null, durationSec: number | null = null) => ({
  reps,
  weight,
  durationSec,
})

describe('isWorkingSet', () => {
  it('needs 3+ reps at 40% of your best weight', () => {
    expect(isWorkingSet(set(8, 135), 'lbs', 200)).toBe(true)
    expect(isWorkingSet(set(8, 45), 'lbs', 200)).toBe(false)
    expect(isWorkingSet(set(2, 185), 'lbs', 200)).toBe(false)
    expect(isWorkingSet(set(12, null), 'bw', 0)).toBe(true)
    expect(isWorkingSet(set(null, null, 60), 'sec', 0)).toBe(true)
  })
})

describe('computeXp', () => {
  const weights = () => ({ chest: 1 })
  it('doubles set XP when every set hit target, and caps sets per muscle per week', () => {
    const logs = [
      {
        performedOn: '2026-12-01',
        exerciseId: 1,
        unit: 'lbs' as const,
        sets: [set(8, 165), set(8, 165)],
        hitTarget: true,
      },
      {
        performedOn: '2026-12-02',
        exerciseId: 1,
        unit: 'lbs' as const,
        sets: Array.from({ length: 25 }, () => set(8, 100)),
        hitTarget: false,
      },
    ]
    const xp = computeXp(logs, weights, 2, 1, 0)
    expect(xp.sets).toBe(WEEKLY_MUSCLE_CAP)
    expect(xp.overloadBonus).toBe(2)
    expect(xp.capped).toBe(7)
    expect(xp.total).toBe((20 + 2) * 10 + 2 * 25 + 100)
  })

  it('ignores junk sets well below your best', () => {
    const logs = [
      { performedOn: '2026-12-01', exerciseId: 1, unit: 'lbs' as const, sets: [set(5, 200)], hitTarget: false },
      {
        performedOn: '2026-12-08',
        exerciseId: 1,
        unit: 'lbs' as const,
        sets: [set(30, 1), set(30, 1)],
        hitTarget: false,
      },
    ]
    expect(computeXp(logs, weights, 0, 0, 0).sets).toBe(1)
  })
})

describe('computeStats', () => {
  it('stays within 0–100 and rewards rank plus balance', () => {
    const stats = computeStats({
      rankOf: (m) => (m === 'chest' ? 5 : null),
      mvdHitRate: () => 1,
      currentStreak: 8,
      weeksTrainedOf8: 8,
    })
    expect(stats.push).toBe(100)
    expect(stats.legs).toBe(40)
    expect(stats.consistency).toBe(100)
  })
})

describe('bossRaid', () => {
  it('deals damage from this week’s working sets and scales HP with active members', () => {
    const sessions = [
      {
        memberId: 'a',
        performedOn: '2026-11-30',
        logs: [
          {
            performedOn: '2026-11-30',
            exerciseId: 1,
            unit: 'lbs' as const,
            sets: [set(8, 100), set(8, 100)],
            hitTarget: true,
          },
        ],
      },
      { memberId: 'b', performedOn: '2026-11-20', logs: [] },
    ]
    const raid = bossRaid(sessions, '2026-12-03', () => 100)
    expect(raid.hp).toBe(60)
    expect(raid.damage).toBe(4)
    expect(raid.byMember.get('a')).toBe(4)
    expect(raid.defeated).toBe(false)
  })
})

describe('rivals, purists and shields', () => {
  it('finds the rival’s best e1RM before a date', () => {
    expect(
      ghostBest(
        [
          { performedOn: '2026-11-01', sets: [set(5, 150)] },
          { performedOn: '2026-12-05', sets: [set(5, 300)] },
        ],
        '2026-12-03',
      ),
    ).toBe(175)
  })

  it('counts pain-free target-hit sessions in a row', () => {
    const logs = new Map([[1, ['01', '03', '05'].map((d) => ({ performedOn: `2026-12-${d}`, hitTarget: true }))]])
    const longest = (pain: string[]) => Math.max(0, ...formRuns(logs, () => new Set(pain)).map((p) => p.value))
    expect(longest([])).toBe(3)
    expect(formRuns(logs, () => new Set()).at(-1)).toEqual({ date: '2026-12-05', value: 3 })
    expect(longest(['2026-12-03'])).toBe(1)
  })

  it('allows a shield after 2 rehab days, at most twice in 8 weeks', () => {
    expect(canUseShield(2, [], '2026-11-30')).toBe(true)
    expect(canUseShield(1, [], '2026-11-30')).toBe(false)
    expect(canUseShield(3, ['2026-10-12', '2026-11-09'], '2026-11-30')).toBe(false)
  })

  it('keeps a streak alive through a shielded week', () => {
    const dates = ['2026-11-09', '2026-11-11', '2026-11-23', '2026-11-25']
    expect(computeStreak(dates, '2026-12-01').current).toBe(1)
    expect(computeStreak(dates, '2026-12-01', ['2026-11-16']).current).toBe(2)
    expect(computeStreak(dates, '2026-12-01', ['2026-11-16']).longest).toBe(2)
  })
})

describe('cardio', () => {
  const cardio = (date: string, min: number) => ({
    performedOn: date,
    exerciseId: 9,
    unit: 'min' as const,
    sets: [{ reps: null, weight: null, durationSec: min * 60 }],
    hitTarget: false,
  })
  it('earns 2 XP per minute, capped at 60 minutes a day', () => {
    const xp = computeXp([cardio('2026-12-01', 25), cardio('2026-12-02', 90)], () => ({}), 0, 0, 0)
    expect(xp.cardioMinutes).toBe(85)
    expect(xp.total).toBe(170)
    expect(xp.sets).toBe(0)
  })
  it('deals boss damage per 5 minutes', () => {
    const raid = bossRaid(
      [{ memberId: 'a', performedOn: '2026-11-30', logs: [cardio('2026-11-30', 25)] }],
      '2026-12-03',
      () => 0,
    )
    expect(raid.damage).toBe(5)
  })
})

describe('group week', () => {
  const lift = (date: string, id = 1, weight = 100, hitTarget = false) => ({
    performedOn: date,
    exerciseId: id,
    unit: 'lbs' as const,
    sets: [set(8, weight), set(8, weight)],
    hitTarget,
  })
  const s = (
    memberId: string,
    date: string,
    logs = [lift(date)],
    startedAt: string | null = null,
    routineTags: string[] = [],
  ) => ({ memberId, performedOn: date, logs, startedAt, routineTags })

  it('builds cumulative daily series', async () => {
    const { weekSeries } = await import('./game')
    const series = weekSeries([s('a', '2026-11-30'), s('a', '2026-12-02')], '2026-11-30', 'sets', () => 100)
    expect(series.get('a')).toEqual([2, 2, 4, 4, 4, 4, 4])
  })

  it('finds lifts two people share', async () => {
    const { sharedLifts } = await import('./game')
    expect(
      sharedLifts(
        [s('a', '2026-12-01'), s('b', '2026-12-02'), s('b', '2026-12-02', [lift('2026-12-02', 2)])],
        '2026-11-20',
      ),
    ).toEqual([1])
  })

  it('hands out superlatives', async () => {
    const { superlatives } = await import('./game')
    const awards = superlatives(
      [
        s(
          'a',
          '2026-12-01',
          [lift('2026-12-01', 1, 225, true), lift('2026-12-01', 2, 100, true), lift('2026-12-01', 3, 100, true)],
          '2026-12-01T06:15:00',
        ),
        s('b', '2026-12-02', [lift('2026-12-02')], null, ['rehab']),
      ],
      '2026-11-30',
      () => 100,
    )
    expect(awards.map((a) => `${a.id}:${a.memberId}`)).toEqual(['heavy:a', 'volume:a', 'sniper:a', 'early:a', 'grit:b'])
  })

  it('raises the boss tier on squad combo weeks', async () => {
    const { squadCombo } = await import('./game')
    const both = ['a', 'b'].flatMap((m) => [s(m, '2026-11-23'), s(m, '2026-11-25')])
    expect(squadCombo(both, '2026-11-30')).toBe(1)
    expect(bossRaid(both, '2026-12-01', () => 100).tier).toBe(2)
  })
})
