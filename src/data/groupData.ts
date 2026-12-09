import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { resolveExercise, type ExerciseDefaults } from '../domain/config'
import type { Crew, CrewMember } from '../domain/crews'
import type { Session } from './appData'

export interface GroupSession extends Session {
  profile_id: string
}

async function fetchGroupData() {
  const [profiles, sessions, routines, bodyWeights, comments, shields, reactions, settings, crews] = await Promise.all([
    supabase.from('profiles').select('id, display_name, sex, bio, show_split, preferences, created_at, auth_user_id'),
    supabase
      .from('sessions')
      .select(
        'id, profile_id, routine_id, performed_on, started_at, finished_at, notes, routine:routines(name), ' +
          'session_exercises(id, position, exercise_id, superset_group, notes, pr_excluded_reason, ' +
          'sets(id, set_number, reps, weight, rir, duration_sec, distance_m, steps, floors, calories, avg_hr))',
      )
      // Secondary order keeps same-day sessions stable between fetches (XP depends on order).
      .order('performed_on', { ascending: false })
      .order('id'),
    supabase
      .from('routines')
      .select(
        'id, owner_id, name, notes, rotation_position, tags, routine_items(position, exercise_id, set_count, target_reps, superset_group)',
      )
      .is('archived_at', null)
      .order('name'),
    supabase
      .from('body_weights')
      .select('profile_id, measured_on, weight_lbs')
      .order('measured_on', { ascending: false }),
    supabase.from('comments').select('*').order('created_at'),
    supabase.from('streak_shields').select('profile_id, week_start, reason'),
    supabase.from('reactions').select('session_id, profile_id, emoji'),
    // Everyone's personal targets and PR baselines, so friends' PRs and levels match their own view.
    supabase
      .from('exercise_settings')
      .select('profile_id, exercise_id, target_reps, weight_increment, progression, cues, pr_since'),
    supabase
      .from('crews')
      .select('id, name, created_at, crew_members(profile_id, role, joined_at), crew_invites(profile_id, invited_by)')
      .order('created_at'),
  ])
  for (const r of [profiles, sessions, routines, bodyWeights, comments, shields, reactions, settings, crews])
    if (r.error) throw r.error
  return {
    // Only whether someone has signed in is kept (imported people can't join crews until they do).
    profiles: profiles.data!.map(({ auth_user_id, ...p }) => ({ ...p, signed_in: auth_user_id !== null })),
    sessions: sessions.data as unknown as GroupSession[],
    routines: routines.data!.map((r) => ({
      ...r,
      routine_items: [...r.routine_items].sort((a, b) => a.position - b.position),
    })),
    bodyWeights: bodyWeights.data!,
    comments: comments.data!,
    shields: shields.data!,
    reactions: reactions.data!,
    settings: settings.data!,
    crews: crews.data!.map((c): Crew => ({
      id: c.id,
      name: c.name,
      createdAt: c.created_at,
      members: c.crew_members.map((m) => ({
        profileId: m.profile_id,
        role: m.role as CrewMember['role'],
        joinedAt: m.joined_at,
      })),
      invites: c.crew_invites.map((i) => ({ profileId: i.profile_id, invitedBy: i.invited_by })),
    })),
  }
}

export type GroupData = Awaited<ReturnType<typeof fetchGroupData>>
export type Comment = GroupData['comments'][number]
export type GroupProfile = GroupData['profiles'][number]

/** A member's exercise config: shared defaults merged with their personal settings. */
export function memberConfig(group: GroupData, exercises: Map<number, ExerciseDefaults>) {
  const settings = new Map((group.settings ?? []).map((s) => [`${s.profile_id}|${s.exercise_id}`, s]))
  return (memberId: string, exerciseId: number) => {
    const exercise = exercises.get(exerciseId)
    return exercise ? resolveExercise(exercise, settings.get(`${memberId}|${exerciseId}`)) : null
  }
}

/** Everyone's training — for the Group tab and copying friends' routines. Small group, so one fetch. */
export function useGroupData(enabled = true) {
  return useQuery({ queryKey: ['group'], queryFn: fetchGroupData, enabled, staleTime: 60_000 })
}
