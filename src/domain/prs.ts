import { estimateOneRepMax } from './strength'
import type { ExerciseConfig, ExerciseLog } from './types'

export type PRKind = 'weight' | 'e1rm' | 'reps' | 'time'

export interface PR {
  kind: PRKind
  value: number
  previous: number
}

export interface Bests {
  weight: number
  e1rm: number
  reps: number
  time: number // lowest; Infinity when unknown
}

export function bestsOf(logs: ExerciseLog[]): Bests {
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

/** Whether a log may count toward PRs: not tagged as excluded, and on/after the PR baseline date. */
export function countsForPRs(config: Pick<ExerciseConfig, 'prSince'>, log: ExerciseLog): boolean {
  return !log.excludedReason && (!config.prSince || log.performedOn >= config.prSince)
}

function compare(config: ExerciseConfig, before: Bests, now: Bests): PR[] {
  if (config.unit === 'sec') {
    return now.time < before.time ? [{ kind: 'time', value: now.time, previous: before.time }] : []
  }
  if (config.category === 'amrap') {
    return now.reps > before.reps ? [{ kind: 'reps', value: now.reps, previous: before.reps }] : []
  }
  if (config.category !== 'strength') return []

  const prs: PR[] = []
  if (before.weight > 0 && now.weight > before.weight) {
    prs.push({ kind: 'weight', value: now.weight, previous: before.weight })
  }
  if (before.e1rm > 0 && now.e1rm > before.e1rm) {
    prs.push({ kind: 'e1rm', value: now.e1rm, previous: before.e1rm })
  }
  return prs
}

/**
 * PRs set by `current` compared with earlier eligible logs of the same exercise.
 * A first eligible log is never a PR — there is nothing to beat yet.
 */
export function detectPRs(config: ExerciseConfig, history: ExerciseLog[], current: ExerciseLog): PR[] {
  if (!countsForPRs(config, current)) return []
  const earlier = history.filter((h) => h.performedOn < current.performedOn && countsForPRs(config, h))
  if (earlier.length === 0) return []
  return compare(config, bestsOf(earlier), bestsOf([current]))
}

export interface TimelinePoint {
  log: ExerciseLog
  bests: Bests
  prs: PR[]
  eligible: boolean
}

/** Every log of one exercise in date order, annotated with its bests and the PRs it set. */
export function prTimeline(config: ExerciseConfig, logs: ExerciseLog[]): TimelinePoint[] {
  const ordered = [...logs].sort((a, b) => a.performedOn.localeCompare(b.performedOn))
  return ordered.map((log) => ({
    log,
    bests: bestsOf([log]),
    prs: detectPRs(config, ordered, log),
    eligible: countsForPRs(config, log),
  }))
}
