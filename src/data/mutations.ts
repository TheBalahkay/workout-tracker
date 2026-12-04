import { useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import type { Json, TablesInsert, TablesUpdate } from '../lib/database.types'

async function check<T extends { error: unknown }>(promise: PromiseLike<T>): Promise<T> {
  const result = await promise
  if (result.error) throw result.error
  return result
}

export interface RoutineItemInput {
  exercise_id: number
  set_count: number
  target_reps: number | null
  superset_group: number | null
}

export interface RoutineInput {
  id?: string
  name: string
  notes?: string | null
  forked_from?: string | null
  items: RoutineItemInput[]
}

export const api = {
  async saveRoutine(input: RoutineInput): Promise<string> {
    const { data } = await check(supabase.rpc('save_routine', { payload: input as unknown as Json }))
    return data as string
  },
  async setRotation(routineIds: string[]) {
    await check(supabase.rpc('set_rotation', { routine_ids: routineIds }))
  },
  async archiveRoutine(id: string) {
    await check(
      supabase.from('routines').update({ archived_at: new Date().toISOString(), rotation_position: null }).eq('id', id),
    )
  },
  async createExercise(row: TablesInsert<'exercises'>) {
    const { data } = await check(supabase.from('exercises').insert(row).select('id').single())
    return data!.id
  },
  async updateExercise(id: number, patch: TablesUpdate<'exercises'>) {
    await check(supabase.from('exercises').update(patch).eq('id', id))
  },
  async savePersonalSettings(row: TablesInsert<'exercise_settings'>) {
    await check(supabase.from('exercise_settings').upsert(row))
  },
  async setPrExclusion(sessionExerciseId: string, reason: string | null) {
    await check(supabase.from('session_exercises').update({ pr_excluded_reason: reason }).eq('id', sessionExerciseId))
  },
  async deleteSession(id: string) {
    await check(supabase.from('sessions').delete().eq('id', id))
  },
  async updateProfile(id: string, patch: TablesUpdate<'profiles'>) {
    await check(supabase.from('profiles').update(patch).eq('id', id))
  },
  async createRehabTrack(row: TablesInsert<'rehab_tracks'>) {
    const { data } = await check(supabase.from('rehab_tracks').insert(row).select('id').single())
    return data!.id
  },
  async updateRehabTrack(id: string, patch: TablesUpdate<'rehab_tracks'>) {
    await check(supabase.from('rehab_tracks').update(patch).eq('id', id))
  },
  async logRehab(row: TablesInsert<'rehab_logs'>) {
    await check(supabase.from('rehab_logs').upsert(row))
  },
  async deleteRehabLog(id: string) {
    await check(supabase.from('rehab_logs').delete().eq('id', id))
  },
  async logBodyWeight(profileId: string, measuredOn: string, weightLbs: number) {
    await check(
      supabase.from('body_weights').upsert({ profile_id: profileId, measured_on: measuredOn, weight_lbs: weightLbs }),
    )
  },
}

/** Wraps an api call so every success refreshes the user's data (and the group view). */
export function useApi<A extends unknown[], R>(fn: (...args: A) => Promise<R>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (args: A) => fn(...args),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['appData'] })
      void queryClient.invalidateQueries({ queryKey: ['group'] })
    },
  })
}
