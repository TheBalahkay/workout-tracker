// Canonical muscle groups used for volume tracking and the body map.
export const MUSCLES = [
  { id: 'chest', label: 'Chest', side: 'front' },
  { id: 'front_delts', label: 'Front delts', side: 'front' },
  { id: 'side_delts', label: 'Side delts', side: 'front' },
  { id: 'rear_delts', label: 'Rear delts', side: 'back' },
  { id: 'traps', label: 'Traps', side: 'back' },
  { id: 'lats', label: 'Lats', side: 'back' },
  { id: 'upper_back', label: 'Upper back', side: 'back' },
  { id: 'lower_back', label: 'Lower back', side: 'back' },
  { id: 'biceps', label: 'Biceps', side: 'front' },
  { id: 'triceps', label: 'Triceps', side: 'back' },
  { id: 'forearms', label: 'Forearms & grip', side: 'front' },
  { id: 'abs', label: 'Abs', side: 'front' },
  { id: 'obliques', label: 'Obliques', side: 'front' },
  { id: 'hip_flexors', label: 'Hip flexors', side: 'front' },
  { id: 'glutes', label: 'Glutes', side: 'back' },
  { id: 'quads', label: 'Quads', side: 'front' },
  { id: 'hamstrings', label: 'Hamstrings', side: 'back' },
  { id: 'adductors', label: 'Adductors', side: 'front' },
  { id: 'calves', label: 'Calves', side: 'back' },
  { id: 'tibialis', label: 'Tibialis', side: 'front' },
] as const

export type MuscleId = (typeof MUSCLES)[number]['id']
export type MuscleWeights = Partial<Record<MuscleId, number>>

export const MUSCLE_LABEL = Object.fromEntries(MUSCLES.map((m) => [m.id, m.label])) as Record<MuscleId, string>

// Free-text names used in the exercise library → canonical ids. Keys are lowercase.
const ALIASES: Record<string, MuscleId[]> = {
  chest: ['chest'],
  'upper chest': ['chest'],
  pecs: ['chest'],
  'anterior delt': ['front_delts'],
  'anterior delts': ['front_delts'],
  'front delts': ['front_delts'],
  shoulders: ['front_delts', 'side_delts'],
  'lateral delts': ['side_delts'],
  'side delts': ['side_delts'],
  'rear delts': ['rear_delts'],
  'external rotators': ['rear_delts'],
  traps: ['traps'],
  back: ['lats', 'upper_back'],
  lats: ['lats'],
  lays: ['lats'],
  rhomboids: ['upper_back'],
  'upper back': ['upper_back'],
  'lower back': ['lower_back'],
  'spinal erectors': ['lower_back'],
  biceps: ['biceps'],
  brachialis: ['biceps'],
  brachioradialis: ['forearms'],
  forearms: ['forearms'],
  grip: ['forearms'],
  triceps: ['triceps'],
  'long head': ['triceps'],
  'triceps long head': ['triceps'],
  core: ['abs'],
  abs: ['abs'],
  obliques: ['obliques'],
  'hip flexors': ['hip_flexors'],
  glutes: ['glutes'],
  quads: ['quads'],
  legs: ['quads', 'hamstrings'],
  hamstrings: ['hamstrings'],
  adductors: ['adductors'],
  calves: ['calves'],
  'tibialis anterior': ['tibialis'],
  tibialis: ['tibialis'],
}

export function normalizeMuscle(name: string): MuscleId[] {
  return ALIASES[name.trim().toLowerCase()] ?? []
}

/**
 * Fractional set credit per muscle for one exercise. Explicit weights win; otherwise the first listed
 * muscle group counts as a full set (1.0) and every later one as half a set (0.5).
 */
export function muscleWeights(exercise: { muscle_groups: string[]; muscle_weights?: unknown }): MuscleWeights {
  if (exercise.muscle_weights && typeof exercise.muscle_weights === 'object') {
    return exercise.muscle_weights as MuscleWeights
  }
  const weights: MuscleWeights = {}
  exercise.muscle_groups.forEach((group, i) => {
    for (const id of normalizeMuscle(group)) weights[id] = Math.max(weights[id] ?? 0, i === 0 ? 1 : 0.5)
  })
  return weights
}

/** Display names for an exercise's muscles, primary first — kept in sync when weights are edited. */
export function muscleGroupsFromWeights(weights: MuscleWeights): string[] {
  return (Object.entries(weights) as [MuscleId, number][])
    .filter(([, w]) => w > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => MUSCLE_LABEL[id])
}
