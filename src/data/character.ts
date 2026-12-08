import { resolveExercise, type ExerciseDefaults } from '../domain/config'
import { addDays, weekStart } from '../domain/dates'
import { computeStats, earnedTitles, isFormPurist, STAT_GROUPS, type StatId, type Title } from '../domain/game'
import { muscleWeights, type MuscleId } from '../domain/muscles'
import { prTimeline } from '../domain/prs'
import { standingFor, type Sex } from '../domain/standards'
import { computeStreak } from '../domain/streak'
import type { ExerciseLog } from '../domain/types'
import { analyzeVolume, DEFAULT_VOLUME_SETTINGS, type VolumeEntry } from '../domain/volume'
import type { Session } from './appData'
import { hitTarget } from './insights'

export interface Character {
  stats: Record<StatId, number>
  titles: Title[]
  currentStreak: number
}

interface Input {
  sessions: Session[]
  exercises: (ExerciseDefaults & { muscle_weights?: unknown })[]
  sex: Sex
  bodyWeight: number | null
  today: string
  shieldWeeks: string[]
  mvd?: number
  /** Owner-only inputs; omitted when building a friend's character. */
  painDays?: (exerciseId: number) => Set<string>
  finishedRehab?: boolean
}

/** RPG stats and earned titles from training history. Works for you or (with public data only) a friend. */
export function buildCharacter(input: Input): Character {
  const exercises = new Map(input.exercises.map((e) => [e.id, e]))
  const weightsFor = (id: number) => (exercises.has(id) ? muscleWeights(exercises.get(id)!) : {})

  const logs = new Map<number, ExerciseLog[]>()
  const targetLogs = new Map<number, { performedOn: string; hitTarget: boolean }[]>()
  const entries: VolumeEntry[] = []
  for (const s of input.sessions) {
    for (const se of s.session_exercises) {
      const exercise = exercises.get(se.exercise_id)
      if (!exercise) continue
      const sets = se.sets.map((x) => ({ reps: x.reps, weight: x.weight, durationSec: x.duration_sec }))
      logs.set(se.exercise_id, [
        ...(logs.get(se.exercise_id) ?? []),
        { exerciseId: se.exercise_id, performedOn: s.performed_on, sets, excludedReason: se.pr_excluded_reason },
      ])
      targetLogs.set(se.exercise_id, [
        ...(targetLogs.get(se.exercise_id) ?? []),
        { performedOn: s.performed_on, hitTarget: hitTarget(resolveExercise(exercise), sets) },
      ])
      entries.push({
        performedOn: s.performed_on,
        exerciseId: se.exercise_id,
        exerciseName: exercise.name,
        sets: se.sets.map((x) => ({ rir: x.rir })),
      })
    }
  }

  // Strength rank per muscle (0..5, continuous) and PR / Elite totals.
  const rank = new Map<MuscleId, number>()
  let prs = 0
  let hasElite = false
  for (const [id, exLogs] of logs) {
    const exercise = exercises.get(id)!
    const timeline = prTimeline(resolveExercise(exercise), exLogs)
    prs += timeline.filter((t) => t.prs.length).length
    const e1rm = Math.max(0, ...timeline.filter((t) => t.eligible).map((t) => t.bests.e1rm))
    const standing = input.bodyWeight ? standingFor(exercise.name, input.sex, input.bodyWeight, e1rm) : null
    if (!standing || standing.level < 0) continue
    if (standing.level === 4) hasElite = true
    const score = Math.min(5, standing.level + 1 + standing.progress)
    for (const [m, w] of Object.entries(weightsFor(id)) as [MuscleId, number][]) {
      if (w >= 0.5) rank.set(m, Math.max(rank.get(m) ?? 0, score))
    }
  }

  // Weekly minimum-dose hits over the last 4 weeks, and whether any week ever covered every group.
  const settings = { ...DEFAULT_VOLUME_SETTINGS, mvd: input.mvd ?? DEFAULT_VOLUME_SETTINGS.mvd }
  const thisWeek = weekStart(input.today)
  const hits = new Map<MuscleId, number>()
  for (let i = 0; i < 4; i++) {
    const wk = addDays(thisWeek, -7 * i)
    for (const m of analyzeVolume(entries, weightsFor, settings, wk, addDays(wk, 6))) {
      if (m.status === 'met' || m.status === 'heavy') hits.set(m.id, (hits.get(m.id) ?? 0) + 1)
    }
  }
  const weeks = [...new Set(input.sessions.map((s) => weekStart(s.performed_on)))]
  const balancedWeek = weeks.some((wk) => {
    const v = analyzeVolume(entries, weightsFor, settings, wk, addDays(wk, 6))
    const met = new Set(v.filter((m) => m.status === 'met' || m.status === 'heavy').map((m) => m.id))
    return Object.values(STAT_GROUPS).every((muscles) => muscles.some((m) => met.has(m)))
  })

  const dates = input.sessions.map((s) => s.performed_on)
  const streak = computeStreak(dates, input.today, input.shieldWeeks)
  const eightWeeksAgo = addDays(thisWeek, -49)
  const weeksTrainedOf8 = new Set(dates.filter((d) => d >= eightWeeksAgo).map(weekStart)).size
  const fourWeeksAgo = addDays(thisWeek, -21)
  let cardioSec = 0
  for (const s of input.sessions) {
    if (s.performed_on < fourWeeksAgo) continue
    for (const se of s.session_exercises) {
      if (exercises.get(se.exercise_id)?.unit !== 'min') continue
      cardioSec += se.sets.reduce((n, x) => n + (x.duration_sec ?? 0), 0)
    }
  }

  return {
    stats: computeStats({
      rankOf: (m) => rank.get(m) ?? null,
      mvdHitRate: (m) => (hits.get(m) ?? 0) / 4,
      currentStreak: streak.current,
      weeksTrainedOf8,
      cardioMinutesPerWeek: cardioSec / 60 / 4,
    }),
    titles: earnedTitles({
      workouts: input.sessions.length,
      longestStreak: streak.longest,
      prs,
      balancedWeek,
      hasElite,
      formPurist: isFormPurist(targetLogs, input.painDays ?? (() => new Set())),
      finishedRehab: input.finishedRehab ?? false,
    }).filter((t) => !t.private || input.finishedRehab !== undefined),
    currentStreak: streak.current,
  }
}
