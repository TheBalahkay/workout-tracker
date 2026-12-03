import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import type { Session } from './appData'

export interface GroupSession extends Session {
  profile_id: string
}

async function fetchGroupData() {
  const [profiles, sessions, routines, bodyWeights] = await Promise.all([
    supabase.from('profiles').select('id, display_name, sex'),
    supabase
      .from('sessions')
      .select(
        'id, profile_id, routine_id, performed_on, started_at, finished_at, notes, routine:routines(name), ' +
          'session_exercises(id, position, exercise_id, superset_group, notes, pr_excluded_reason, ' +
          'sets(id, set_number, reps, weight, rir, duration_sec))',
      )
      .order('performed_on', { ascending: false }),
    supabase
      .from('routines')
      .select('id, owner_id, name, notes, routine_items(position, exercise_id, set_count, target_reps, superset_group)')
      .is('archived_at', null)
      .order('name'),
    supabase
      .from('body_weights')
      .select('profile_id, measured_on, weight_lbs')
      .order('measured_on', { ascending: false }),
  ])
  for (const r of [profiles, sessions, routines, bodyWeights]) if (r.error) throw r.error
  return {
    profiles: profiles.data!,
    sessions: sessions.data as unknown as GroupSession[],
    routines: routines.data!.map((r) => ({
      ...r,
      routine_items: [...r.routine_items].sort((a, b) => a.position - b.position),
    })),
    bodyWeights: bodyWeights.data!,
  }
}

export type GroupData = Awaited<ReturnType<typeof fetchGroupData>>

/** Everyone's training — for the Group tab and copying friends' routines. Small group, so one fetch. */
export function useGroupData(enabled = true) {
  return useQuery({ queryKey: ['group'], queryFn: fetchGroupData, enabled, staleTime: 60_000 })
}
