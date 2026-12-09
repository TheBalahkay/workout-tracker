import type { Category, ExerciseConfig, Progression, Unit } from './types'

export interface ExerciseDefaults {
  id: number
  name: string
  unit: string
  category: string
  muscle_groups: string[]
  target_reps: number | null
  weight_increment: number
  cues: string | null
  video_url?: string | null
}

export interface PersonalSettings {
  target_reps: number | null
  weight_increment: number | null
  progression: string | null
  cues: string | null
  pr_since?: string | null
  video_url?: string | null
}

/** Merge order (later wins): shared exercise → personal settings → routine item target. */
export function resolveExercise(
  exercise: ExerciseDefaults,
  settings?: PersonalSettings | null,
  routineTargetReps?: number | null,
): ExerciseConfig {
  return {
    id: exercise.id,
    name: exercise.name,
    unit: exercise.unit as Unit,
    category: exercise.category as Category,
    muscleGroups: exercise.muscle_groups,
    targetReps: routineTargetReps ?? settings?.target_reps ?? exercise.target_reps,
    increment: Number(settings?.weight_increment ?? exercise.weight_increment),
    progression: (settings?.progression as Progression | null) ?? 'weight',
    cues: settings?.cues || exercise.cues,
    videoUrl: settings?.video_url || exercise.video_url || null,
    prSince: settings?.pr_since ?? null,
  }
}
