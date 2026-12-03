import { estimateOneRepMax } from './strength'
import type { ExerciseConfig, ExerciseLog } from './types'

export type PRKind = 'weight' | 'e1rm' | 'reps' | 'time'

export interface PR {
  kind: PRKind
  value: number
  previous: number
}

interface Bests {
  weight: number
  e1rm: number
  reps: number
  time: number // lowest; Infinity when unknown
}

function bestsOf(logs: ExerciseLog[]): Bests {
  const b: Bests = { weight: 0, e1rm: 0, reps: 0, time: Infinity }
  for (const log of logs) {
    for (const s of log.sets) {
      b.weight = Math.max(b.weight, s.weight ?? 0)
      b.reps = Math.max(b.reps, s.reps ?? 0)
      b.e1rm = Math.max(b.e1rm, estimateOneRepMax(s.weight ?? 0, s.reps ?? 0) ?? 0)
      if (s.durationSec) b.time = Math.min(b.time, s.durationSec)
    }
  }
  return b
}

/**
 * PRs set by `current` compared with all earlier logs of the same exercise.
 * A first-ever log is never a PR — there is nothing to beat yet.
 */
export function detectPRs(config: ExerciseConfig, history: ExerciseLog[], current: ExerciseLog): PR[] {
  const earlier = history.filter((h) => h.performedOn < current.performedOn)
  if (earlier.length === 0) return []

  const before = bestsOf(earlier)
  const now = bestsOf([current])
  const prs: PR[] = []

  if (config.unit === 'sec') {
    if (now.time < before.time) prs.push({ kind: 'time', value: now.time, previous: before.time })
    return prs
  }
  if (config.category === 'amrap') {
    if (now.reps > before.reps) prs.push({ kind: 'reps', value: now.reps, previous: before.reps })
    return prs
  }
  if (config.category !== 'strength') return prs

  if (before.weight > 0 && now.weight > before.weight) {
    prs.push({ kind: 'weight', value: now.weight, previous: before.weight })
  }
  if (before.e1rm > 0 && now.e1rm > before.e1rm) {
    prs.push({ kind: 'e1rm', value: now.e1rm, previous: before.e1rm })
  }
  return prs
}
