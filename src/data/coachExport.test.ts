import { describe, expect, it } from 'vitest'
import { buildIndex, type AppData } from './appData'
import { buildCoachPrompt } from './coachExport'
import { buildInsights } from './insights'

const exercise = {
  id: 1,
  name: 'Barbell Bench Press',
  unit: 'lbs',
  category: 'strength',
  muscle_groups: ['Chest', 'Triceps'],
  muscle_weights: null,
  target_reps: 5,
  weight_increment: 5,
  cues: null,
  created_by: 'p1',
  archived_at: null,
  created_at: '',
}

const session = (id: string, date: string, weight: number) => ({
  id,
  routine_id: 'r1',
  performed_on: date,
  started_at: null,
  finished_at: null,
  notes: null,
  routine: { name: 'Push' },
  session_exercises: [
    {
      id: `se-${id}`,
      position: 1,
      exercise_id: 1,
      superset_group: null,
      notes: null,
      pr_excluded_reason: null,
      sets: [
        { id: `s1-${id}`, set_number: 1, reps: 5, weight, rir: 1, duration_sec: null },
        { id: `s2-${id}`, set_number: 2, reps: 5, weight, rir: 0, duration_sec: null },
      ],
    },
  ],
})

const data = {
  profile: { id: 'p1', display_name: 'Blake', sex: 'male', height_in: 70, birth_year: 1995, preferences: {} },
  exercises: [exercise],
  settings: [],
  routines: [
    {
      id: 'r1',
      name: 'Push',
      notes: null,
      rotation_position: 1,
      routine_items: [{ id: 'i1', position: 1, exercise_id: 1, set_count: 2, target_reps: null, superset_group: null }],
    },
  ],
  sessions: [session('b', '2026-12-02', 170), session('a', '2026-11-01', 160)],
  bodyWeights: [{ measured_on: '2026-12-02', weight_lbs: 168 }],
  painLogs: [
    {
      id: 'pl',
      profile_id: 'p1',
      exercise_id: 1,
      session_exercise_id: 'se-b',
      logged_on: '2026-12-02',
      rating: 4,
      note: 'shoulder twinge',
      created_at: '',
    },
  ],
  rehabTracks: [],
  rehabLogs: [],
} as unknown as AppData

describe('buildCoachPrompt', () => {
  const index = buildIndex(data)
  const insights = buildInsights(data, index)
  const prompt = (window: '7' | 'all') =>
    buildCoachPrompt({ data, index, insights, window, preset: 'volume', customGoal: '', today: '2026-12-03' })

  it('includes the goal, profile, split, volume table, lifts, pain and workouts', () => {
    const p = prompt('7')
    expect(p).toContain('Audit my weekly volume')
    expect(p).toContain('Body weight: 168 lbs')
    expect(p).toContain('Split (in order): Push')
    expect(p).toContain('| Chest | 2 | 1 | below target (−2) · 1x/wk |')
    expect(p).toContain('| Triceps | 1 | 1 |')
    expect(p).toContain('Barbell Bench Press: e1RM')
    expect(p).toContain('2026-12-02 Barbell Bench Press: 4/10 — shoulder twinge')
    expect(p).toContain('- Barbell Bench Press: 170×5 (RIR 1), 170×5 (RIR 0)')
  })

  it('limits workouts to the window, and all time includes everything', () => {
    expect(prompt('7')).not.toContain('### 2026-11-01')
    expect(prompt('all')).toContain('### 2026-11-01')
  })

  it('anchors the window to the last workout after a long break', () => {
    const p = buildCoachPrompt({
      data,
      index,
      insights,
      window: '7',
      preset: 'strength',
      customGoal: '',
      today: '2027-02-01',
    })
    expect(p).toContain('### 2026-12-02')
  })
})
