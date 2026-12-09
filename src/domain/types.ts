export type Category = 'strength' | 'amrap' | 'conditioning' | 'rehab'
export type Unit = 'lbs' | 'kg' | 'bw' | 'sec' | 'laps' | 'min'
export type Progression = 'weight' | 'reps'

/** An exercise with shared defaults, personal overrides, and routine overrides already applied. */
export interface ExerciseConfig {
  id: number
  name: string
  unit: Unit
  category: Category
  muscleGroups: string[]
  targetReps: number | null
  increment: number
  progression: Progression
  cues: string | null
  /** Form reference video (your own link wins over the shared one). */
  videoUrl: string | null
  /** Only logs on or after this date count toward PRs (fresh baseline, e.g. after injury). */
  prSince: string | null
}

export interface LoggedSet {
  reps: number | null
  weight: number | null
  durationSec: number | null
  /** Cardio extras (all optional). */
  distanceM?: number | null
  steps?: number | null
  floors?: number | null
}

/** One exercise as performed in one session. */
export interface ExerciseLog {
  exerciseId: number
  performedOn: string // YYYY-MM-DD
  sets: LoggedSet[]
  /** When set (e.g. "Bad form"), this log never counts as a PR or as the best to beat. */
  excludedReason?: string | null
}
