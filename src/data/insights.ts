import { prTimeline, type PR, type TimelinePoint } from '../domain/prs'
import { standingFor, type Sex, type Standing } from '../domain/standards'
import { xpStanding, type XpStanding } from '../domain/xp'
import { computeXp, type GameLog, type XpBreakdown } from '../domain/game'
import type { Unit } from '../domain/types'
import { weekStart } from '../domain/dates'
import type { MuscleId } from '../domain/muscles'
import type { ExerciseConfig } from '../domain/types'
import type { AppData, AppIndex, IndexedLog } from './appData'

export interface ExerciseInsight {
  config: ExerciseConfig
  timeline: TimelinePoint[]
  prCount: number
  bestE1rm: number
  bestWeight: number
  bestReps: number
  lastDate: string
  standing: Standing | null
  /** Change in best e1RM (or reps for AMRAP) between the first and last eligible logs. */
  gain: number
}

export interface Insights {
  profileId: string
  exercises: ExerciseInsight[]
  totalSets: number
  totalWorkouts: number
  totalPrs: number
  totalVolume: number
  streakWeeks: number
  xp: XpStanding
  xpBreakdown: XpBreakdown
  sex: Sex
  bodyWeight: number | null
  /** Session id → PR count, for badges in History. */
  prsBySession: Map<string, number>
  /** session_exercises id → PRs set by that logged exercise. */
  prsByLoggedExercise: Map<string, PR[]>
}

/** Weeks that met the streak minimum, ever. */
function qualifyingWeeks(dates: string[]): number {
  const perWeek = new Map<string, Set<string>>()
  for (const d of dates) {
    const wk = weekStart(d)
    perWeek.set(wk, (perWeek.get(wk) ?? new Set()).add(d))
  }
  return [...perWeek.values()].filter((days) => days.size >= 2).length
}

export function buildInsights(data: AppData, index: AppIndex): Insights {
  const sex: Sex = data.profile.sex === 'female' ? 'female' : 'male'
  const bodyWeight = data.bodyWeights[0]?.weight_lbs ?? null

  const exerciseIds = new Set(data.sessions.flatMap((s) => s.session_exercises.map((se) => se.exercise_id)))
  const exercises: ExerciseInsight[] = []
  for (const id of exerciseIds) {
    const config = index.config(id)
    if (!config) continue
    const timeline = prTimeline(config, index.history(id))
    const eligible = timeline.filter((t) => t.eligible)
    const bestE1rm = Math.max(0, ...eligible.map((t) => t.bests.e1rm))
    const metric = (t: TimelinePoint) => (config.category === 'amrap' ? t.bests.reps : t.bests.e1rm)
    exercises.push({
      config,
      timeline,
      prCount: timeline.reduce((n, t) => n + (t.prs.length > 0 ? 1 : 0), 0),
      bestE1rm,
      bestWeight: Math.max(0, ...eligible.map((t) => t.bests.weight)),
      bestReps: Math.max(0, ...eligible.map((t) => t.bests.reps)),
      lastDate: timeline.at(-1)?.log.performedOn ?? '',
      standing: bodyWeight ? standingFor(config.name, sex, bodyWeight, bestE1rm) : null,
      gain: eligible.length >= 2 ? Math.round((metric(eligible.at(-1)!) - metric(eligible[0])) * 10) / 10 : 0,
    })
  }
  exercises.sort((a, b) => b.lastDate.localeCompare(a.lastDate) || a.config.name.localeCompare(b.config.name))

  const prsBySession = new Map<string, number>()
  const prsByLoggedExercise = new Map<string, PR[]>()
  const sessionByExerciseLog = new Map<string, string>()
  for (const s of data.sessions) for (const se of s.session_exercises) sessionByExerciseLog.set(se.id, s.id)
  for (const ex of exercises) {
    for (const t of ex.timeline) {
      if (!t.prs.length) continue
      const loggedId = (t.log as IndexedLog).sessionExerciseId
      prsByLoggedExercise.set(loggedId, t.prs)
      const sid = sessionByExerciseLog.get(loggedId)
      if (sid) prsBySession.set(sid, (prsBySession.get(sid) ?? 0) + 1)
    }
  }

  const allSets = data.sessions.flatMap((s) => s.session_exercises.flatMap((se) => se.sets))
  const dates = data.sessions.map((s) => s.performed_on)
  const totalPrs = exercises.reduce((n, e) => n + e.prCount, 0)
  const streakWeeks = qualifyingWeeks(dates)
  const xpBreakdown = computeXp(gameLogs(data, index), index.weightsFor, data.sessions.length, totalPrs, streakWeeks)

  return {
    profileId: data.profile.id,
    exercises,
    totalSets: allSets.length,
    totalWorkouts: data.sessions.length,
    totalPrs,
    totalVolume: Math.round(allSets.reduce((v, s) => v + (s.weight ?? 0) * (s.reps ?? 0), 0)),
    streakWeeks,
    xp: xpStanding(xpBreakdown.total),
    xpBreakdown,
    sex,
    bodyWeight,
    prsBySession,
    prsByLoggedExercise,
  }
}

/**
 * A muscle's development rank = the best strength-standard rank among lifts that train it as a
 * primary mover (falling back to secondary movers). Muscles with no ranked lift return null.
 */
export function muscleRanks(insights: Insights, index: AppIndex): Map<MuscleId, { level: number; lift: string }> {
  const ranks = new Map<MuscleId, { level: number; lift: string; weight: number }>()
  for (const e of insights.exercises) {
    if (!e.standing || e.standing.level < 0) continue
    for (const [muscle, weight] of Object.entries(index.weightsFor(e.config.id)) as [MuscleId, number][]) {
      const current = ranks.get(muscle)
      const better =
        !current || weight > current.weight || (weight === current.weight && e.standing.level > current.level)
      if (weight > 0 && better) ranks.set(muscle, { level: e.standing.level, lift: e.config.name, weight })
    }
  }
  return new Map([...ranks].map(([m, r]) => [m, { level: r.level, lift: r.lift }]))
}

/** Whether every logged set reached the target reps (strength lifts with a target only). */
export function hitTarget(
  config: { category: string; targetReps: number | null } | null,
  sets: { reps: number | null }[],
): boolean {
  if (!config || config.category !== 'strength' || !config.targetReps || sets.length === 0) return false
  return sets.every((s) => (s.reps ?? 0) >= config.targetReps!)
}

/** The signed-in user's logs in the shape the game rules use. */
export function gameLogs(data: AppData, index: AppIndex): GameLog[] {
  return data.sessions.flatMap((s) =>
    s.session_exercises.map((se) => {
      const sets = se.sets.map((x) => ({ reps: x.reps, weight: x.weight, durationSec: x.duration_sec }))
      return {
        performedOn: s.performed_on,
        exerciseId: se.exercise_id,
        unit: (index.exercisesById.get(se.exercise_id)?.unit ?? 'lbs') as Unit,
        sets,
        hitTarget: hitTarget(index.config(se.exercise_id), sets),
      }
    }),
  )
}
