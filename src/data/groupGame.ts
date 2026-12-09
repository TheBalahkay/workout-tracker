import type { WeekSession } from '../domain/game'
import type { Unit } from '../domain/types'
import type { AppData } from './appData'
import { memberConfig, type GroupData } from './groupData'
import { hitTarget } from './insights'

/** Everyone's sessions in the shape the game rules use, plus each member's best weight per lift. */
export function groupGameData(group: GroupData, data: AppData) {
  const exercises = new Map(data.exercises.map((e) => [e.id, e]))
  const configFor = memberConfig(group, exercises)
  const tags = new Map(group.routines.map((r) => [r.id, r.tags]))
  const best = new Map<string, number>()
  const sessions: WeekSession[] = group.sessions.map((s) => ({
    memberId: s.profile_id,
    performedOn: s.performed_on,
    startedAt: s.started_at,
    routineTags: (s.routine_id && tags.get(s.routine_id)) || [],
    logs: s.session_exercises.flatMap((se) => {
      const exercise = exercises.get(se.exercise_id)
      if (!exercise) return []
      const sets = se.sets.map((x) => ({ reps: x.reps, weight: x.weight, durationSec: x.duration_sec }))
      const key = `${s.profile_id}|${se.exercise_id}`
      best.set(key, Math.max(best.get(key) ?? 0, ...sets.map((x) => x.weight ?? 0)))
      return [
        {
          performedOn: s.performed_on,
          exerciseId: se.exercise_id,
          unit: exercise.unit as Unit,
          sets,
          hitTarget: hitTarget(configFor(s.profile_id, se.exercise_id), sets),
        },
      ]
    }),
  }))
  return { sessions, bestWeight: (memberId: string, exerciseId: number) => best.get(`${memberId}|${exerciseId}`) ?? 0 }
}
