import { addDays, localDate, weekStart } from '../domain/dates'
import { standingFor, type Sex, type Standing } from '../domain/standards'
import { xpStanding, type XpStanding } from '../domain/xp'
import { computeXp } from '../domain/game'
import { muscleWeights } from '../domain/muscles'
import { groupGameData } from './groupGame'
import { prTimeline, type PR } from '../domain/prs'
import { computeStreak, type Streak } from '../domain/streak'
import type { ExerciseLog } from '../domain/types'
import type { AppData } from './appData'
import { memberConfig, type GroupData, type GroupSession } from './groupData'

export interface Member {
  id: string
  name: string
  totalWorkouts: number
  streak: Streak
  workoutsThisMonth: number
  bodyWeight: number | null
}

export interface Win {
  memberId: string
  name: string
  exercise: string
  date: string
  pr: PR
}

export interface GroupInsights {
  members: Member[]
  wins: Win[]
  feed: { session: GroupSession; name: string; prCount: number }[]
  /** exerciseId → memberId → logs (oldest first) */
  logs: Map<number, Map<string, ExerciseLog[]>>
  /** Every logged exercise, most members first, then most logs — the leaderboard default is first. */
  popularExercises: number[]
}

export function buildGroupInsights(group: GroupData, data: AppData): GroupInsights {
  const today = localDate()
  const weekAgo = addDays(today, -7)
  const monthAgo = addDays(today, -30)
  const exercises = new Map(data.exercises.map((e) => [e.id, e]))
  const configFor = memberConfig(group, exercises)
  const names = new Map(group.profiles.map((p) => [p.id, p.display_name]))

  const logs = new Map<number, Map<string, ExerciseLog[]>>()
  for (const s of [...group.sessions].reverse()) {
    for (const se of s.session_exercises) {
      const byMember = logs.get(se.exercise_id) ?? new Map<string, ExerciseLog[]>()
      const list = byMember.get(s.profile_id) ?? []
      list.push({
        exerciseId: se.exercise_id,
        performedOn: s.performed_on,
        sets: se.sets.map((x) => ({ reps: x.reps, weight: x.weight, durationSec: x.duration_sec })),
        excludedReason: se.pr_excluded_reason,
      })
      byMember.set(s.profile_id, list)
      logs.set(se.exercise_id, byMember)
    }
  }

  const wins: Win[] = []
  const prsBySessionDay = new Map<string, number>()
  for (const [exerciseId, byMember] of logs) {
    const exercise = exercises.get(exerciseId)
    if (!exercise) continue
    for (const [memberId, memberLogs] of byMember) {
      for (const t of prTimeline(configFor(memberId, exerciseId)!, memberLogs)) {
        if (!t.prs.length) continue
        const key = `${memberId}|${t.log.performedOn}`
        prsBySessionDay.set(key, (prsBySessionDay.get(key) ?? 0) + 1)
        if (t.log.performedOn > weekAgo) {
          wins.push({
            memberId,
            name: names.get(memberId) ?? '?',
            exercise: exercise.name,
            date: t.log.performedOn,
            pr: t.prs[t.prs.length - 1],
          })
        }
      }
    }
  }
  wins.sort((a, b) => b.date.localeCompare(a.date))

  const members: Member[] = group.profiles.map((p) => {
    const sessions = group.sessions.filter((s) => s.profile_id === p.id)
    return {
      id: p.id,
      name: p.display_name,
      streak: computeStreak(
        sessions.map((s) => s.performed_on),
        today,
        (group.shields ?? []).filter((x) => x.profile_id === p.id).map((x) => x.week_start),
      ),
      workoutsThisMonth: sessions.filter((s) => s.performed_on > monthAgo).length,
      totalWorkouts: sessions.length,
      bodyWeight: group.bodyWeights.find((b) => b.profile_id === p.id)?.weight_lbs ?? null,
    }
  })
  members.sort(
    (a, b) =>
      b.streak.current - a.streak.current ||
      b.workoutsThisMonth - a.workoutsThisMonth ||
      b.totalWorkouts - a.totalWorkouts,
  )

  const feed = group.sessions
    .filter((s) => s.performed_on > monthAgo)
    .map((session) => ({
      session,
      name: names.get(session.profile_id) ?? '?',
      prCount: prsBySessionDay.get(`${session.profile_id}|${session.performed_on}`) ?? 0,
    }))

  const totalLogs = (byMember: Map<string, ExerciseLog[]>) => [...byMember.values()].reduce((n, l) => n + l.length, 0)
  const popularExercises = [...logs.entries()]
    .sort((a, b) => b[1].size - a[1].size || totalLogs(b[1]) - totalLogs(a[1]))
    .map(([id]) => id)

  return { members, wins, feed, logs, popularExercises }
}

export interface MemberSummary {
  level: XpStanding
  workouts: number
  prs: number
  topLifts: { exerciseId: number; name: string; e1rm: number; standing: Standing | null }[]
}

/** Level, PRs and best lifts for one member, computed from the shared group data. */
export function memberSummary(group: GroupData, data: AppData, memberId: string): MemberSummary {
  const exercises = new Map(data.exercises.map((e) => [e.id, e]))
  const configFor = memberConfig(group, exercises)
  const profile = group.profiles.find((p) => p.id === memberId)
  const sex: Sex = profile?.sex === 'female' ? 'female' : 'male'
  const bodyWeight = group.bodyWeights.find((b) => b.profile_id === memberId)?.weight_lbs ?? null
  const sessions = group.sessions.filter((s) => s.profile_id === memberId)

  let prs = 0
  const lifts: MemberSummary['topLifts'] = []
  const byExercise = new Map<number, ExerciseLog[]>()
  for (const s of [...sessions].reverse()) {
    for (const se of s.session_exercises) {
      const list = byExercise.get(se.exercise_id) ?? []
      list.push({
        exerciseId: se.exercise_id,
        performedOn: s.performed_on,
        sets: se.sets.map((x) => ({ reps: x.reps, weight: x.weight, durationSec: x.duration_sec })),
        excludedReason: se.pr_excluded_reason,
      })
      byExercise.set(se.exercise_id, list)
    }
  }
  for (const [id, logs] of byExercise) {
    const exercise = exercises.get(id)
    if (!exercise) continue
    const timeline = prTimeline(configFor(memberId, id)!, logs)
    prs += timeline.filter((t) => t.prs.length).length
    const e1rm = Math.max(0, ...timeline.filter((t) => t.eligible).map((t) => t.bests.e1rm))
    if (e1rm > 0) {
      lifts.push({
        exerciseId: id,
        name: exercise.name,
        e1rm,
        standing: bodyWeight ? standingFor(exercise.name, sex, bodyWeight, e1rm) : null,
      })
    }
  }
  lifts.sort((a, b) => (b.standing?.level ?? -2) - (a.standing?.level ?? -2) || b.e1rm - a.e1rm)

  const perWeek = new Map<string, Set<string>>()
  for (const s of sessions) {
    const wk = weekStart(s.performed_on)
    perWeek.set(wk, (perWeek.get(wk) ?? new Set()).add(s.performed_on))
  }
  const streakWeeks = [...perWeek.values()].filter((d) => d.size >= 2).length
  // Same XP rules as your own Progress level, so a level reads the same everywhere.
  const logs = groupGameData({ ...group, sessions }, data).sessions.flatMap((s) => s.logs)
  const weightsFor = (id: number) => (exercises.has(id) ? muscleWeights(exercises.get(id)!) : {})
  return {
    level: xpStanding(computeXp(logs, weightsFor, sessions.length, prs, streakWeeks).total),
    workouts: sessions.length,
    prs,
    topLifts: lifts.slice(0, 6),
  }
}
