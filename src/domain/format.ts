import type { Goal } from './progression'
import type { ExerciseConfig, LoggedSet } from './types'

export function formatNumber(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—'
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100)
}

export function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}

export function formatDuration(totalSec: number | null | undefined): string {
  if (!totalSec) return '—'
  const s = Math.round(totalSec)
  const m = Math.floor(s / 60)
  return `${m}:${String(s % 60).padStart(2, '0')}`
}

/** "165 × 8" · "BW × 12" · "+25 × 5" (added weight on bodyweight moves) · "2:52". */
export function formatSet(config: Pick<ExerciseConfig, 'unit'>, set: LoggedSet): string {
  if (config.unit === 'sec') return formatDuration(set.durationSec)
  if (config.unit === 'min') {
    const extra = set.distanceM
      ? `${formatNumber(Math.round(set.distanceM / 16.09344) / 100)} mi`
      : set.steps
        ? `${set.steps.toLocaleString('en-US')} steps`
        : set.floors
          ? `${set.floors} floors`
          : ''
    return [set.durationSec ? `${Math.round(set.durationSec / 60)} min` : '—', extra].filter(Boolean).join(' · ')
  }
  const reps = formatNumber(set.reps)
  if (!set.weight) return config.unit === 'bw' ? `BW × ${reps}` : `${reps} reps`
  const weight = config.unit === 'bw' ? `+${formatNumber(set.weight)}` : formatNumber(set.weight)
  return `${weight} × ${reps}`
}

/** Same weight on every set collapses to "165 × 8, 7"; otherwise each set is listed. */
export function formatSets(config: Pick<ExerciseConfig, 'unit'>, sets: LoggedSet[]): string {
  if (sets.length === 0) return '—'
  if (config.unit === 'min') return sets.map((s) => formatSet(config, s)).join(', ')
  const sameWeight = config.unit !== 'sec' && sets.every((s) => (s.weight ?? 0) === (sets[0].weight ?? 0))
  if (!sameWeight) return sets.map((s) => formatSet(config, s)).join(', ')
  const head = formatSet(config, sets[0])
  const rest = sets.slice(1).map((s) => formatNumber(s.reps))
  return [head, ...rest].join(', ')
}

const STATUS_HINT: Record<Goal['status'], string> = {
  new: 'First time',
  advance: 'Level up',
  'target-hit': 'Target hit',
  hold: 'Same weight',
  beat: 'Beat it',
  repeat: 'Repeat',
}

export function goalHint(goal: Goal): string {
  return STATUS_HINT[goal.status]
}

export const PR_LABEL: Record<import('./prs').PRKind, string> = {
  weight: 'Weight PR',
  e1rm: 'e1RM PR',
  reps: 'Rep PR',
  time: 'Time PR',
  distance: 'Distance PR',
  pace: 'Pace PR',
  output: 'Steps PR',
  duration: 'Longest session',
}

/** Human value for a PR, e.g. "5.5 km", "5:27/km", "2,100", "30:00". */
export function formatPRValue(kind: import('./prs').PRKind, n: number): string {
  if (kind === 'time' || kind === 'duration') return formatDuration(n)
  if (kind === 'pace') return `${formatDuration(n)}/km`
  if (kind === 'distance') return `${formatNumber(Math.round(n / 10) / 100)} km`
  if (kind === 'output') return n.toLocaleString('en-US')
  return formatNumber(n)
}
