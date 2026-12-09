import { useMemo, useState } from 'react'
import { resolveExercise, type ExerciseDefaults } from '../domain/config'
import type { ExerciseConfig } from '../domain/types'
import {
  ACHIEVEMENTS,
  countSeries,
  evaluate,
  landmarkId,
  maxSeries,
  sumSeries,
  type AchievementState,
  type Point,
} from '../domain/achievements'
import { addDays, localDate, weekStart } from '../domain/dates'
import { computeStats, formRuns, isWorkingSet, STAT_GROUPS, type StatId } from '../domain/game'
import { exerciseLookup, TRACKS, trackSeries } from '../domain/landmarks'
import { muscleWeights, type MuscleId } from '../domain/muscles'
import { prTimeline } from '../domain/prs'
import { standingFor, type Sex } from '../domain/standards'
import { computeStreak, streakSeries } from '../domain/streak'
import type { ExerciseLog, Unit } from '../domain/types'
import { analyzeVolume, DEFAULT_VOLUME_SETTINGS, type VolumeEntry } from '../domain/volume'
import { volumeSettings, type AppData, type Session } from './appData'
import { useGroupData } from './groupData'
import { hitTarget } from './insights'

export interface Character {
  stats: Record<StatId, number>
  /** Every achievement (locked ones included). Private ones only when built with owner-only inputs. */
  achievements: AchievementState[]
  currentStreak: number
}

/** Owner-only inputs. Never build these for a friend: pain and recovery logs are private. */
export interface PrivateInputs {
  painDays: (exerciseId: number) => Set<string>
  /** Date each recovery path reached its final step. */
  rehabFinishedOn: string[]
}

interface Input {
  sessions: Session[]
  exercises: (ExerciseDefaults & { muscle_weights?: unknown })[]
  sex: Sex
  bodyWeight: number | null
  today: string
  shieldWeeks: string[]
  mvd?: number
  /** The member's exercise config (personal targets + PR baseline); defaults to shared settings. */
  configFor?: (exerciseId: number) => ExerciseConfig | null
  /** Omitted when building a friend's character. */
  private?: PrivateInputs
}

/** Pain days (3+/10) per lift and finished recovery paths, from the signed-in user's own data. */
export function privateInputs(data: AppData): PrivateInputs {
  const painDays = new Map<number, Set<string>>()
  for (const l of data.painLogs) {
    if (l.rating < 3) continue
    painDays.set(l.exercise_id, (painDays.get(l.exercise_id) ?? new Set()).add(l.logged_on))
  }
  const lastStep = new Map(data.rehabTracks.map((t) => [t.id, t.steps.length - 1]))
  const finished = new Map<string, string>()
  for (const l of data.rehabLogs) {
    if (!l.completed || l.step_index !== lastStep.get(l.track_id)) continue
    const prev = finished.get(l.track_id)
    if (!prev || l.logged_on < prev) finished.set(l.track_id, l.logged_on)
  }
  return { painDays: (id) => painDays.get(id) ?? new Set(), rehabFinishedOn: [...finished.values()] }
}

/** The signed-in user's character, private inputs included — the same everywhere it's shown. */
export function useMyCharacter(data: AppData): Character {
  const group = useGroupData()
  const [today] = useState(() => localDate())
  const shields = group.data?.shields
  return useMemo(
    () =>
      buildCharacter({
        sessions: data.sessions,
        exercises: data.exercises,
        sex: data.profile.sex === 'female' ? 'female' : 'male',
        bodyWeight: data.bodyWeights[0]?.weight_lbs ?? null,
        today,
        shieldWeeks: (shields ?? []).filter((s) => s.profile_id === data.profile.id).map((s) => s.week_start),
        mvd: volumeSettings(data).mvd,
        configFor: (id) => {
          const e = data.exercises.find((x) => x.id === id)
          return e
            ? resolveExercise(
                e,
                data.settings.find((x) => x.exercise_id === id),
              )
            : null
        },
        private: privateInputs(data),
      }),
    [data, shields, today],
  )
}

/** RPG stats and achievements from training history. Works for you or (with public data only) a friend. */
export function buildCharacter(input: Input): Character {
  const exercises = new Map(input.exercises.map((e) => [e.id, e]))
  const weightsFor = (id: number) => (exercises.has(id) ? muscleWeights(exercises.get(id)!) : {})
  const sessions = [...input.sessions].sort((a, b) => a.performed_on.localeCompare(b.performed_on))
  const configFor = (id: number) => input.configFor?.(id) ?? resolveExercise(exercises.get(id)!)

  const logs = new Map<number, ExerciseLog[]>()
  const targetLogs = new Map<number, { performedOn: string; hitTarget: boolean }[]>()
  const entries: VolumeEntry[] = []
  const bestWeight = new Map<number, number>()
  const workingSets: { date: string; amount: number }[] = []
  const cardio: { date: string; amount: number }[] = []
  for (const s of sessions) {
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
        { performedOn: s.performed_on, hitTarget: hitTarget(configFor(se.exercise_id), sets) },
      ])
      entries.push({
        performedOn: s.performed_on,
        exerciseId: se.exercise_id,
        exerciseName: exercise.name,
        sets: se.sets.map((x) => ({ rir: x.rir })),
      })
      const unit = exercise.unit as Unit
      const best = bestWeight.get(se.exercise_id) ?? 0
      workingSets.push({ date: s.performed_on, amount: sets.filter((x) => isWorkingSet(x, unit, best)).length })
      bestWeight.set(se.exercise_id, Math.max(best, ...sets.map((x) => x.weight ?? 0)))
      if (unit === 'min')
        cardio.push({ date: s.performed_on, amount: sets.reduce((n, x) => n + (x.durationSec ?? 0), 0) / 60 })
    }
  }

  // Strength rank per muscle (0..5, continuous), PR dates, and the best rank any lift reached over time.
  const rank = new Map<MuscleId, number>()
  const prDates: string[] = []
  const rankPoints: Point[] = []
  for (const [id, exLogs] of logs) {
    const exercise = exercises.get(id)!
    const timeline = prTimeline(configFor(id), exLogs)
    for (const t of timeline) if (t.prs.length) prDates.push(t.log.performedOn)
    if (!input.bodyWeight) continue
    let running = 0
    for (const t of timeline) {
      if (!t.eligible || t.bests.e1rm <= running) continue
      running = t.bests.e1rm
      const level = standingFor(exercise.name, input.sex, input.bodyWeight, running)?.level ?? -1
      if (level > 0) rankPoints.push({ date: t.log.performedOn, value: level })
    }
    const standing = standingFor(exercise.name, input.sex, input.bodyWeight, running)
    if (!standing || standing.level < 0) continue
    const score = Math.min(5, standing.level + 1 + standing.progress)
    for (const [m, w] of Object.entries(weightsFor(id)) as [MuscleId, number][]) {
      if (w >= 0.5) rank.set(m, Math.max(rank.get(m) ?? 0, score))
    }
  }

  // Weekly minimum-dose hits over the last 4 weeks, and every week that covered all four groups.
  const settings = { ...DEFAULT_VOLUME_SETTINGS, mvd: input.mvd ?? DEFAULT_VOLUME_SETTINGS.mvd }
  const thisWeek = weekStart(input.today)
  const hits = new Map<MuscleId, number>()
  for (let i = 0; i < 4; i++) {
    const wk = addDays(thisWeek, -7 * i)
    for (const m of analyzeVolume(entries, weightsFor, settings, wk, addDays(wk, 6))) {
      if (m.status === 'met' || m.status === 'heavy') hits.set(m.id, (hits.get(m.id) ?? 0) + 1)
    }
  }
  const lastDayOfWeek = new Map<string, string>()
  for (const s of sessions) lastDayOfWeek.set(weekStart(s.performed_on), s.performed_on)
  const balancedWeeks = [...lastDayOfWeek].flatMap(([wk, last]) => {
    const v = analyzeVolume(entries, weightsFor, settings, wk, addDays(wk, 6))
    const met = new Set(v.filter((m) => m.status === 'met' || m.status === 'heavy').map((m) => m.id))
    return Object.values(STAT_GROUPS).every((muscles) => muscles.some((m) => met.has(m))) ? [last] : []
  })

  const dates = sessions.map((s) => s.performed_on)
  const streak = computeStreak(dates, input.today, input.shieldWeeks)
  const eightWeeksAgo = addDays(thisWeek, -49)
  const weeksTrainedOf8 = new Set(dates.filter((d) => d >= eightWeeksAgo).map(weekStart)).size
  const fourWeeksAgo = addDays(thisWeek, -21)
  const recentCardio = cardio.filter((c) => c.date >= fourWeeksAgo).reduce((n, c) => n + c.amount, 0)

  const series: Record<string, Point[]> = {
    workouts: countSeries(dates),
    streak: streakSeries(dates, input.shieldWeeks),
    balanced: countSeries(balancedWeeks),
    prs: countSeries(prDates),
    form: maxSeries(formRuns(targetLogs, input.private?.painDays ?? (() => new Set()))),
    'working-sets': sumSeries(workingSets),
    rank: maxSeries(rankPoints),
    cardio: sumSeries(cardio),
    comeback: countSeries(input.private?.rehabFinishedOn ?? []),
  }
  const exerciseOf = exerciseLookup(input.exercises)
  for (const track of TRACKS) {
    const points = trackSeries(track, sessions, exerciseOf)
    for (const l of track.landmarks) series[landmarkId(track, l)] = points
  }

  return {
    stats: computeStats({
      rankOf: (m) => rank.get(m) ?? null,
      mvdHitRate: (m) => (hits.get(m) ?? 0) / 4,
      currentStreak: streak.current,
      weeksTrainedOf8,
      cardioMinutesPerWeek: recentCardio / 4,
    }),
    achievements: ACHIEVEMENTS.filter((a) => !a.private || input.private).map((a) => evaluate(a, series[a.id] ?? [])),
    currentStreak: streak.current,
  }
}
