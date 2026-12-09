import type { ExerciseConfig, ExerciseLog, LoggedSet } from './types'

export function config(overrides: Partial<ExerciseConfig> = {}): ExerciseConfig {
  return {
    id: 1,
    name: 'Barbell Bench Press',
    unit: 'lbs',
    category: 'strength',
    muscleGroups: [],
    targetReps: 8,
    increment: 5,
    progression: 'weight',
    cues: null,
    videoUrl: null,
    prSince: null,
    ...overrides,
  }
}

export function log(performedOn: string, sets: Array<[reps: number | null, weight: number | null]>): ExerciseLog {
  return {
    exerciseId: 1,
    performedOn,
    sets: sets.map(([reps, weight]): LoggedSet => ({ reps, weight, durationSec: null })),
  }
}
