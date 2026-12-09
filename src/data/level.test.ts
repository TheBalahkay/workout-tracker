import { describe, expect, it } from 'vitest'
import { buildIndex, type AppData } from './appData'
import type { GroupData } from './groupData'
import { memberSummary } from './groupInsights'
import { buildInsights } from './insights'

const me = 'p1'
const bench = {
  id: 1,
  name: 'Barbell Bench Press',
  unit: 'lbs',
  category: 'strength',
  muscle_groups: ['Chest'],
  target_reps: 8,
  weight_increment: 5,
  cues: null,
  muscle_weights: null,
}
const session = (id: string, performed_on: string, weight: number, reps: number) => ({
  id,
  routine_id: null,
  performed_on,
  started_at: null,
  finished_at: null,
  notes: null,
  routine: null,
  session_exercises: [
    {
      id: `se-${id}`,
      position: 0,
      exercise_id: 1,
      superset_group: null,
      notes: null,
      pr_excluded_reason: null,
      sets: [1, 2, 3].map((n) => ({ id: `${id}-${n}`, set_number: n, reps, weight, rir: null, duration_sec: null })),
    },
  ],
})
const sessions = [
  session('s3', '2026-11-20', 185, 6),
  session('s2', '2026-11-10', 180, 6),
  session('s1', '2026-11-01', 200, 6),
]
// A PR baseline on Nov 5 and a personal target of 6 reps change PRs and target hits.
const settings = [
  {
    profile_id: me,
    exercise_id: 1,
    target_reps: 6,
    weight_increment: null,
    progression: null,
    cues: null,
    pr_since: '2026-11-05',
  },
]

const data = {
  profile: { id: me, sex: 'male', preferences: {} },
  exercises: [bench],
  settings,
  routines: [],
  sessions,
  bodyWeights: [],
  painLogs: [],
  rehabTracks: [],
  rehabLogs: [],
} as unknown as AppData

const group = {
  profiles: [{ id: me, display_name: 'Me', sex: 'male', preferences: {} }],
  sessions: sessions.map((s) => ({ ...s, profile_id: me })),
  routines: [],
  bodyWeights: [],
  comments: [],
  shields: [],
  reactions: [],
  settings,
} as unknown as GroupData

describe('levels', () => {
  it('reads the same on your profile as on Progress', () => {
    const insights = buildInsights(data, buildIndex(data))
    const summary = memberSummary(group, data, me)
    expect(summary.prs).toBe(insights.totalPrs)
    expect(summary.level.xp).toBe(insights.xp.xp)
  })
})
