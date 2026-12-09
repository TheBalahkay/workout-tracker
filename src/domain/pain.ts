import { addDays } from './dates'
import { MUSCLE_LABEL, type MuscleId, type MuscleWeights } from './muscles'

/** Ratings at or above this count as "pain" for pattern notes (0–10 scale). */
export const PAIN_THRESHOLD = 3

export interface PainLog {
  exerciseId: number
  loggedOn: string
  rating: number
}

export interface PainNote {
  kind: 'exercise' | 'muscle'
  key: string
  exerciseId?: number
  muscle?: MuscleId
  title: string
  message: string
}

const SUGGESTIONS =
  'Consider adjusting your form, dropping the load for a couple of weeks, adding some lighter recovery work, or swapping the exercise.'

/**
 * Observational notes only — never a diagnosis.
 *  • exercise: pain logged on each of the last two times the exercise was performed
 *  • muscle: pain on 2+ different days in the last 3 weeks across exercises that work a muscle
 */
export function painNotes(
  logs: PainLog[],
  performedDates: (exerciseId: number) => string[],
  exerciseName: (exerciseId: number) => string,
  weightsFor: (exerciseId: number) => MuscleWeights,
  today: string,
): PainNote[] {
  const notes: PainNote[] = []
  const painful = logs.filter((l) => l.rating >= PAIN_THRESHOLD)
  const flagged = new Set<number>()

  for (const exerciseId of new Set(painful.map((l) => l.exerciseId))) {
    const lastTwo = performedDates(exerciseId).slice(0, 2)
    if (lastTwo.length < 2) continue
    if (lastTwo.every((d) => painful.some((l) => l.exerciseId === exerciseId && l.loggedOn === d))) {
      flagged.add(exerciseId)
      const name = exerciseName(exerciseId)
      notes.push({
        kind: 'exercise',
        key: `exercise-${exerciseId}`,
        exerciseId,
        title: name,
        message: `You've logged pain the last 2 times you did ${name}. ${SUGGESTIONS}`,
      })
    }
  }

  const since = addDays(today, -21)
  const byMuscle = new Map<MuscleId, { days: Set<string>; exercises: Set<number> }>()
  for (const l of painful) {
    if (l.loggedOn < since) continue
    for (const [muscle, weight] of Object.entries(weightsFor(l.exerciseId)) as [MuscleId, number][]) {
      if (weight < 0.5) continue
      const m = byMuscle.get(muscle) ?? { days: new Set(), exercises: new Set() }
      m.days.add(l.loggedOn)
      m.exercises.add(l.exerciseId)
      byMuscle.set(muscle, m)
    }
  }
  for (const [muscle, m] of byMuscle) {
    // Skip when a single already-flagged exercise explains it.
    if (m.days.size < 2 || [...m.exercises].every((id) => flagged.has(id))) continue
    const names = [...m.exercises].map(exerciseName).join(', ')
    notes.push({
      kind: 'muscle',
      key: `muscle-${muscle}`,
      muscle,
      title: MUSCLE_LABEL[muscle],
      message: `Pain logged on ${m.days.size} days in the last 3 weeks on exercises that work your ${MUSCLE_LABEL[muscle].toLowerCase()} (${names}). ${SUGGESTIONS}`,
    })
  }
  return notes
}
