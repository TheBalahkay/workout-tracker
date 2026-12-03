// Strength standards as body-weight multipliers of estimated 1RM (Epley), from the original app's
// ExRx / Symmetric Strength composite. Pull-ups compare the e1RM of the ADDED weight; Bulgarian split
// squats compare the per-hand dumbbell weight.
export const LEVELS = ['Beginner', 'Novice', 'Intermediate', 'Advanced', 'Elite'] as const
export type Sex = 'male' | 'female'

const TABLE: Record<Sex, Record<string, number[]>> = {
  male: {
    'barbell bench press': [0.5, 0.75, 1.25, 1.75, 2],
    'barbell deadlift': [1, 1.5, 2, 2.5, 3],
    'barbell ohp': [0.35, 0.55, 0.8, 1.1, 1.4],
    'barbell rows': [0.5, 0.75, 1, 1.5, 1.75],
    'barbell rdls': [0.75, 1, 1.5, 2, 2.75],
    'weighted pull-ups': [0, 0.15, 0.44, 0.75, 1],
    'bulgarian split squats': [0.25, 0.5, 0.75, 1.25, 1.75],
    'db lateral raises': [0.05, 0.1, 0.2, 0.3, 0.45],
    'db bicep curls': [0.1, 0.15, 0.3, 0.5, 0.65],
  },
  female: {
    'barbell bench press': [0.3, 0.52, 0.72, 0.95, 1.18],
    'barbell deadlift': [0.56, 0.92, 1.28, 1.65, 2.06],
    'barbell ohp': [0.22, 0.37, 0.52, 0.7, 0.88],
    'barbell rows': [0.37, 0.56, 0.79, 1.02, 1.29],
    'barbell rdls': [0.37, 0.64, 0.96, 1.27, 1.59],
    'weighted pull-ups': [0, 0.05, 0.15, 0.3, 0.45],
    'bulgarian split squats': [0.1, 0.2, 0.32, 0.44, 0.56],
  },
}

export function hasStandard(exerciseName: string, sex: Sex): boolean {
  return exerciseName.toLowerCase() in TABLE[sex]
}

export function standardExercises(sex: Sex): string[] {
  return Object.keys(TABLE[sex])
}

export interface Standing {
  /** -1 = below Beginner ("Untrained"), 0..4 = index into LEVELS */
  level: number
  label: string
  thresholds: number[]
  nextLabel: string | null
  nextThreshold: number | null
  /** 0..1 progress from the current threshold to the next one */
  progress: number
}

export function standingFor(exerciseName: string, sex: Sex, bodyWeight: number, e1rm: number): Standing | null {
  const multipliers = TABLE[sex][exerciseName.toLowerCase()]
  if (!multipliers || bodyWeight <= 0) return null

  const thresholds = multipliers.map((m) => Math.round(m * bodyWeight))
  let level = -1
  thresholds.forEach((t, i) => {
    if (e1rm >= t && (t > 0 || e1rm > 0)) level = i
  })

  const next = level + 1 < thresholds.length ? level + 1 : null
  const floor = level >= 0 ? thresholds[level] : 0
  const ceiling = next !== null ? thresholds[next] : null
  const progress = ceiling === null ? 1 : Math.min(1, Math.max(0, (e1rm - floor) / Math.max(1, ceiling - floor)))

  return {
    level,
    label: level >= 0 ? LEVELS[level] : 'Untrained',
    thresholds,
    nextLabel: next !== null ? LEVELS[next] : null,
    nextThreshold: ceiling,
    progress,
  }
}
