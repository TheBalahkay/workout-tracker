import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import type { Json } from '../lib/database.types'
import { resolveExercise } from '../domain/config'
import { myExerciseIds } from '../domain/exerciseLibrary'
import type { ExerciseConfig, ExerciseLog } from '../domain/types'
import { muscleWeights, type MuscleWeights } from '../domain/muscles'
import type { RehabStep } from '../domain/rehab'
import { DEFAULT_VOLUME_SETTINGS, type VolumeEntry, type VolumeSettings } from '../domain/volume'

async function fetchAppData(profileId: string) {
  const [profile, exercises, settings, routines, sessions, bodyWeights, painLogs, rehabTracks, rehabLogs] =
    await Promise.all([
      supabase.from('profiles').select('*').eq('id', profileId).single(),
      supabase.from('exercises').select('*').order('name'),
      supabase.from('exercise_settings').select('*').eq('profile_id', profileId),
      supabase
        .from('routines')
        .select(
          'id, name, notes, rotation_position, tags, routine_items(id, position, exercise_id, set_count, target_reps, superset_group)',
        )
        .eq('owner_id', profileId)
        .is('archived_at', null)
        .order('rotation_position', { nullsFirst: false })
        .order('name'),
      supabase
        .from('sessions')
        .select(
          'id, routine_id, performed_on, started_at, finished_at, notes, routine:routines(name), ' +
            'session_exercises(id, position, exercise_id, superset_group, notes, pr_excluded_reason, ' +
            'sets(id, set_number, reps, weight, rir, duration_sec, distance_m, steps, floors, calories, avg_hr))',
        )
        .eq('profile_id', profileId)
        // Secondary order keeps same-day sessions stable between fetches (XP depends on order).
        .order('performed_on', { ascending: false })
        .order('id'),
      supabase
        .from('body_weights')
        .select('measured_on, weight_lbs')
        .eq('profile_id', profileId)
        .order('measured_on', { ascending: false }),
      // Health data below is owner-only by row-level security; never shown to the group.
      supabase.from('pain_logs').select('*').eq('profile_id', profileId).order('logged_on', { ascending: false }),
      supabase.from('rehab_tracks').select('*').eq('profile_id', profileId).is('archived_at', null).order('created_at'),
      supabase.from('rehab_logs').select('*').eq('profile_id', profileId).order('logged_on', { ascending: false }),
    ])

  for (const r of [profile, exercises, settings, routines, sessions, bodyWeights, painLogs, rehabTracks, rehabLogs])
    if (r.error) throw r.error

  return {
    profile: profile.data!,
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
    painLogs: painLogs.data!,
    rehabTracks: rehabTracks.data!.map((t) => ({ ...t, steps: t.steps as unknown as RehabStep[] })),
    rehabLogs: rehabLogs.data!,
  }
}

export interface Session {
  id: string
  routine_id: string | null
  performed_on: string
  started_at: string | null
  finished_at: string | null
  notes: string | null
  routine: { name: string } | null
  session_exercises: {
    id: string
    position: number
    exercise_id: number
    superset_group: number | null
    notes: string | null
    pr_excluded_reason: string | null
    sets: {
      id: string
      set_number: number
      reps: number | null
      weight: number | null
      rir: number | null
      duration_sec: number | null
      distance_m?: number | null
      steps?: number | null
      floors?: number | null
      calories?: number | null
      avg_hr?: number | null
    }[]
  }[]
}

export type AppData = Awaited<ReturnType<typeof fetchAppData>>

/** Exercises that can be picked for new work (removed ones keep their history but are hidden here). */
export function activeExercises(data: AppData) {
  return data.exercises.filter((e) => !e.archived_at)
}

/** Exercises you've logged, have in a routine or created — "yours", vs. everyone's one-offs. */
export function myExercises(data: AppData): Set<number> {
  return myExerciseIds(
    data.profile.id,
    data.exercises,
    data.sessions.flatMap((s) => s.session_exercises.map((se) => se.exercise_id)),
    data.routines.flatMap((r) => r.routine_items.map((i) => i.exercise_id)),
  )
}
export type Routine = AppData['routines'][number]
export type RehabTrack = AppData['rehabTracks'][number]

export function volumeSettings(data: AppData): VolumeSettings {
  const prefs = (data.profile.preferences ?? {}) as { volume?: Partial<VolumeSettings> }
  return { ...DEFAULT_VOLUME_SETTINGS, ...prefs.volume }
}

/** What a profile shows friends (stored in `profiles.preferences`, which the group can read). */
export interface ProfileDisplay {
  /** Achievement ids picked for the showcase; empty = your latest three. */
  showcase: string[]
  showStats: boolean
  showTracks: boolean
}

export function profileDisplay(preferences: unknown): ProfileDisplay {
  const p = (preferences ?? {}) as { showcase?: string[]; profile?: { showStats?: boolean; showTracks?: boolean } }
  return {
    showcase: Array.isArray(p.showcase) ? p.showcase : [],
    showStats: p.profile?.showStats ?? true,
    showTracks: p.profile?.showTracks ?? true,
  }
}

/** `preferences` with the display settings merged in (other preference keys are kept). */
export function withProfileDisplay(
  preferences: unknown,
  patch: Partial<ProfileDisplay>,
): { [key: string]: Json | undefined } {
  const prefs = (preferences ?? {}) as { [key: string]: Json | undefined }
  const next = { ...profileDisplay(prefs), ...patch }
  return { ...prefs, showcase: next.showcase, profile: { showStats: next.showStats, showTracks: next.showTracks } }
}

const cacheKey = (profileId: string) => `iron.appData.v5.${profileId}`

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

  const historyByExercise = new Map<number, IndexedLog[]>()
  for (const s of data.sessions) {
    for (const se of s.session_exercises) {
      const logs = historyByExercise.get(se.exercise_id) ?? []
      logs.push({
        exerciseId: se.exercise_id,
        performedOn: s.performed_on,
        sets: se.sets.map((x) => ({
          reps: x.reps,
          weight: x.weight,
          durationSec: x.duration_sec,
          distanceM: x.distance_m,
          steps: x.steps,
          floors: x.floors,
        })),
        excludedReason: se.pr_excluded_reason,
        sessionExerciseId: se.id,
      })
      historyByExercise.set(se.exercise_id, logs)
    }
  }

  const weights = new Map<number, MuscleWeights>(data.exercises.map((e) => [e.id, muscleWeights(e)]))
  const volumeEntries: VolumeEntry[] = data.sessions.flatMap((s) =>
    s.session_exercises.map((se) => ({
      performedOn: s.performed_on,
      exerciseId: se.exercise_id,
      exerciseName: exercisesById.get(se.exercise_id)?.name ?? '?',
      sets: se.sets.map((x) => ({ rir: x.rir })),
    })),
  )

  return {
    exercisesById,
    volumeEntries,
    weightsFor: (exerciseId: number): MuscleWeights => weights.get(exerciseId) ?? {},
    /** Dates an exercise was performed, most recent first. */
    performedDates: (exerciseId: number) => (historyByExercise.get(exerciseId) ?? []).map((l) => l.performedOn),
    name: (exerciseId: number) => exercisesById.get(exerciseId)?.name ?? 'Unknown exercise',
    config(exerciseId: number, routineTargetReps?: number | null): ExerciseConfig | null {
      const e = exercisesById.get(exerciseId)
      return e ? resolveExercise(e, settingsById.get(exerciseId), routineTargetReps) : null
    },
    /** Logs for an exercise, most recent first. */
    history(exerciseId: number): IndexedLog[] {
      return historyByExercise.get(exerciseId) ?? []
    },
    /** Most recent log strictly before `beforeDate` (so editing today's session ignores itself). */
    lastLog(exerciseId: number, beforeDate: string): ExerciseLog | null {
      return (historyByExercise.get(exerciseId) ?? []).find((l) => l.performedOn < beforeDate) ?? null
    },
  }
}

export type AppIndex = ReturnType<typeof buildIndex>

/** An exercise log that also knows which saved row it came from (for tagging PRs). */
export interface IndexedLog extends ExerciseLog {
  sessionExerciseId: string
}
