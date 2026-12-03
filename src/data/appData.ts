import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { resolveExercise } from '../domain/config'
import type { ExerciseConfig, ExerciseLog } from '../domain/types'

async function fetchAppData(profileId: string) {
  const [exercises, settings, routines, sessions, bodyWeights] = await Promise.all([
    supabase.from('exercises').select('*').is('archived_at', null).order('name'),
    supabase.from('exercise_settings').select('*').eq('profile_id', profileId),
    supabase
      .from('routines')
      .select('id, name, notes, rotation_position, routine_items(id, position, exercise_id, set_count, target_reps, superset_group)')
      .eq('owner_id', profileId)
      .is('archived_at', null)
      .order('rotation_position', { nullsFirst: false })
      .order('name'),
    supabase
      .from('sessions')
      .select(
        'id, routine_id, performed_on, started_at, finished_at, notes, ' +
          'session_exercises(id, position, exercise_id, superset_group, notes, ' +
          'sets(id, set_number, reps, weight, rir, duration_sec))',
      )
      .eq('profile_id', profileId)
      .order('performed_on', { ascending: false }),
    supabase
      .from('body_weights')
      .select('measured_on, weight_lbs')
      .eq('profile_id', profileId)
      .order('measured_on', { ascending: false }),
  ])

  for (const r of [exercises, settings, routines, sessions, bodyWeights]) if (r.error) throw r.error

  return {
    exercises: exercises.data!,
    settings: settings.data!,
    routines: routines.data!.map((r) => ({
      ...r,
      routine_items: [...r.routine_items].sort((a, b) => a.position - b.position),
    })),
    sessions: (sessions.data as unknown as Session[]).map((s) => ({
      ...s,
      session_exercises: [...s.session_exercises]
        .sort((a, b) => a.position - b.position)
        .map((se) => ({ ...se, sets: [...se.sets].sort((a, b) => a.set_number - b.set_number) })),
    })),
    bodyWeights: bodyWeights.data!,
  }
}

export interface Session {
  id: string
  routine_id: string | null
  performed_on: string
  started_at: string | null
  finished_at: string | null
  notes: string | null
  session_exercises: {
    id: string
    position: number
    exercise_id: number
    superset_group: number | null
    notes: string | null
    sets: {
      id: string
      set_number: number
      reps: number | null
      weight: number | null
      rir: number | null
      duration_sec: number | null
    }[]
  }[]
}

export type AppData = Awaited<ReturnType<typeof fetchAppData>>
export type Routine = AppData['routines'][number]

const cacheKey = (profileId: string) => `iron.appData.v1.${profileId}`

function readCache(profileId: string): AppData | undefined {
  try {
    const raw = localStorage.getItem(cacheKey(profileId))
    return raw ? (JSON.parse(raw) as AppData) : undefined
  } catch {
    return undefined
  }
}

/**
 * Everything the signed-in user's own screens need, in one parallel fetch.
 * The last good result is cached on the device so the app opens instantly (and offline),
 * then refreshes in the background.
 */
export function useAppData(profileId: string) {
  return useQuery({
    queryKey: ['appData', profileId],
    queryFn: async () => {
      const data = await fetchAppData(profileId)
      localStorage.setItem(cacheKey(profileId), JSON.stringify(data))
      return data
    },
    initialData: () => readCache(profileId),
    initialDataUpdatedAt: 0,
  })
}

/** Lookups derived from AppData. */
export function buildIndex(data: AppData) {
  const exercisesById = new Map(data.exercises.map((e) => [e.id, e]))
  const settingsById = new Map(data.settings.map((s) => [s.exercise_id, s]))

  const historyByExercise = new Map<number, ExerciseLog[]>()
  for (const s of data.sessions) {
    for (const se of s.session_exercises) {
      const logs = historyByExercise.get(se.exercise_id) ?? []
      logs.push({
        exerciseId: se.exercise_id,
        performedOn: s.performed_on,
        sets: se.sets.map((x) => ({ reps: x.reps, weight: x.weight, durationSec: x.duration_sec })),
      })
      historyByExercise.set(se.exercise_id, logs)
    }
  }

  return {
    exercisesById,
    config(exerciseId: number, routineTargetReps?: number | null): ExerciseConfig | null {
      const e = exercisesById.get(exerciseId)
      return e ? resolveExercise(e, settingsById.get(exerciseId), routineTargetReps) : null
    },
    /** Logs for an exercise, most recent first. */
    history(exerciseId: number): ExerciseLog[] {
      return historyByExercise.get(exerciseId) ?? []
    },
    /** Most recent log strictly before `beforeDate` (so editing today's session ignores itself). */
    lastLog(exerciseId: number, beforeDate: string): ExerciseLog | null {
      return (historyByExercise.get(exerciseId) ?? []).find((l) => l.performedOn < beforeDate) ?? null
    },
  }
}

export type AppIndex = ReturnType<typeof buildIndex>
