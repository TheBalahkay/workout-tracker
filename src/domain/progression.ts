import type { ExerciseConfig, ExerciseLog } from './types'

/**
 * new         — no history yet
 * advance     — every set hit the target last time; goal moves up by the increment
 * target-hit  — every set hit the target but there is no increment configured
 * hold        — at least one set fell short; same weight, aim for the target again
 * beat        — AMRAP; beat the best rep count
 * repeat      — conditioning / rehab; no automatic progression
 */
export type GoalStatus = 'new' | 'advance' | 'target-hit' | 'hold' | 'beat' | 'repeat'

export interface Goal {
  status: GoalStatus
  weight: number | null
  reps: number | null
  durationSec: number | null
}

const round = (n: number) => Math.round(n * 100) / 100

export function nextGoal(config: ExerciseConfig, last: ExerciseLog | null): Goal {
  const sets = last?.sets.filter((s) => s.reps || s.weight || s.durationSec) ?? []
  if (sets.length === 0) {
    return { status: 'new', weight: null, reps: config.targetReps || null, durationSec: null }
  }

  const repsDone = sets.map((s) => s.reps ?? 0)
  const workWeight = sets[0].weight ?? Math.max(...sets.map((s) => s.weight ?? 0))
  const weight = workWeight || null

  if (config.unit === 'sec') {
    const times = sets.map((s) => s.durationSec ?? 0).filter((t) => t > 0)
    return { status: 'repeat', weight, reps: null, durationSec: times.length ? Math.min(...times) : null }
  }

  if (config.category === 'amrap') {
    return { status: 'beat', weight, reps: Math.max(...repsDone) + 1, durationSec: null }
  }

  if (config.category !== 'strength') {
    return { status: 'repeat', weight, reps: Math.max(...repsDone) || config.targetReps, durationSec: null }
  }

  const target = config.targetReps ?? 0
  const allHit = target > 0 && repsDone.every((r) => r >= target)

  if (!allHit) return { status: 'hold', weight, reps: target || Math.max(...repsDone), durationSec: null }
  if (config.increment <= 0) return { status: 'target-hit', weight, reps: target, durationSec: null }

  if (config.progression === 'reps') {
    return {
      status: 'advance',
      weight,
      reps: Math.min(...repsDone) + config.increment,
      durationSec: null,
    }
  }

  return { status: 'advance', weight: round((workWeight || 0) + config.increment), reps: target, durationSec: null }
}
