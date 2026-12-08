// Real-world climbs for cumulative stair-climber steps. Step counts researched 2026-12-08
// (organizer / official sources where possible); see AGENTS.md → Research.
export interface Landmark {
  id: string
  name: string
  steps: number
  note: string
}

export const LANDMARKS: Landmark[] = [
  { id: 'liberty', name: 'Statue of Liberty', steps: 377, note: 'to the crown' },
  { id: 'eiffel', name: 'Eiffel Tower', steps: 674, note: 'to the 2nd floor, the public stairs' },
  { id: 'empire', name: 'Empire State Building', steps: 1576, note: '86 floors, the Run-Up course' },
  { id: 'cn', name: 'CN Tower', steps: 1776, note: 'to the main deck' },
  { id: 'willis', name: 'Willis Tower', steps: 2149, note: '105 flights, SkyRise Chicago' },
  { id: 'manitou', name: 'Manitou Incline', steps: 2744, note: '~2,000 ft of gain' },
  { id: 'burj', name: 'Burj Khalifa', steps: 2909, note: 'to floor 160' },
]

export interface ClimbProgress {
  totalSteps: number
  /** Each landmark with how many full times it has been climbed. */
  conquered: { landmark: Landmark; times: number }[]
  next: { landmark: Landmark; remaining: number; progress: number } | null
}

/** Landmarks fully climbed with your lifetime steps, and the next one to chase. */
export function climbProgress(totalSteps: number): ClimbProgress {
  const conquered = LANDMARKS.filter((l) => totalSteps >= l.steps).map((l) => ({
    landmark: l,
    times: Math.floor(totalSteps / l.steps),
  }))
  const target = LANDMARKS.find((l) => totalSteps < l.steps)
  // Past the tallest one, chase the next full lap of it.
  const lap = LANDMARKS[LANDMARKS.length - 1]
  const next = target
    ? { landmark: target, remaining: target.steps - totalSteps, progress: totalSteps / target.steps }
    : {
        landmark: lap,
        remaining: lap.steps - (totalSteps % lap.steps),
        progress: (totalSteps % lap.steps) / lap.steps,
      }
  return { totalSteps, conquered, next: totalSteps > 0 ? next : { ...next, progress: 0 } }
}

/** Lifetime stair-climber steps from sessions (only entries that logged steps). */
export function totalSteps(sessions: { session_exercises: { sets: { steps?: number | null }[] }[] }[]): number {
  return sessions.reduce(
    (n, s) => n + s.session_exercises.reduce((m, se) => m + se.sets.reduce((k, x) => k + (x.steps ?? 0), 0), 0),
    0,
  )
}
