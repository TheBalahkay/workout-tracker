import { useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import type { Json, TablesInsert, TablesUpdate } from '../lib/database.types'
import { MAX_SHOWCASE } from '../domain/achievements'
import { profileDisplay, withProfileDisplay, type AppData } from './appData'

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
  tags?: string[]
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
  /** Admin: move all history from one exercise onto another, then archive the old one. */
  async mergeExercises(from: number, into: number) {
    await check(supabase.rpc('merge_exercises', { p_from: from, p_into: into }))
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
  /** Invite list, marking who has signed in at least once. */
  async addComment(row: TablesInsert<'comments'>) {
    await check(supabase.from('comments').insert(row))
  },
  async deleteComment(id: string) {
    await check(supabase.from('comments').delete().eq('id', id))
  },
  async listResources() {
    const { data } = await check(supabase.from('resources').select('*').order('created_at', { ascending: false }))
    return data!
  },
  async addResource(row: TablesInsert<'resources'>) {
    await check(supabase.from('resources').insert(row))
  },
  async deleteResource(id: string) {
    await check(supabase.from('resources').delete().eq('id', id))
  },
  async addShield(profileId: string, weekStart: string) {
    await check(supabase.from('streak_shields').insert({ profile_id: profileId, week_start: weekStart }))
  },
  async listMembers() {
    const [members, profiles] = await Promise.all([
      check(supabase.from('members').select('email, added_at').order('added_at')),
      check(supabase.from('profiles').select('email, display_name, auth_user_id')),
    ])
    const byEmail = new Map(profiles.data!.map((p) => [p.email, p]))
    return members.data!.map((m) => ({
      ...m,
      name: byEmail.get(m.email)?.display_name ?? null,
      joined: !!byEmail.get(m.email)?.auth_user_id,
    }))
  },
  async inviteMember(email: string, invitedBy: string) {
    await check(supabase.from('members').insert({ email: email.trim().toLowerCase(), invited_by: invitedBy }))
  },
  async removeMember(email: string) {
    await check(supabase.from('members').delete().eq('email', email))
  },
  async listInviteLinks() {
    const { data } = await check(supabase.from('invite_links').select('*').order('created_at', { ascending: false }))
    return data!
  },
  /** A shareable sign-up link: anyone who opens it can join, until it expires or runs out of uses. */
  async createInviteLink(createdBy: string, days: number, maxUses: number): Promise<string> {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
    const code = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => alphabet[b % alphabet.length]).join('')
    const expires_at = new Date(Date.now() + days * 86_400_000).toISOString()
    await check(supabase.from('invite_links').insert({ code, created_by: createdBy, expires_at, max_uses: maxUses }))
    return code
  },
  async revokeInviteLink(code: string) {
    await check(supabase.from('invite_links').update({ revoked_at: new Date().toISOString() }).eq('code', code))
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
  async createCrew(name: string): Promise<string> {
    const { data } = await check(supabase.rpc('create_crew', { p_name: name }))
    return data as string
  },
  async renameCrew(crewId: string, name: string) {
    await check(supabase.from('crews').update({ name: name.trim() }).eq('id', crewId))
  },
  async inviteToCrew(crewId: string, profileId: string, invitedBy: string) {
    await check(supabase.from('crew_invites').insert({ crew_id: crewId, profile_id: profileId, invited_by: invitedBy }))
  },
  /** Decline (invitee), or cancel (inviter / owner). */
  async dropCrewInvite(crewId: string, profileId: string) {
    await check(supabase.from('crew_invites').delete().match({ crew_id: crewId, profile_id: profileId }))
  },
  async acceptCrewInvite(crewId: string) {
    await check(supabase.rpc('accept_crew_invite', { p_crew: crewId }))
  },
  /** Leave (yourself) or remove (owner). The database hands ownership on and deletes empty crews. */
  async removeFromCrew(crewId: string, profileId: string) {
    await check(supabase.from('crew_members').delete().match({ crew_id: crewId, profile_id: profileId }))
  },
  async logBodyWeight(profileId: string, measuredOn: string, weightLbs: number) {
    await check(
      supabase.from('body_weights').upsert({ profile_id: profileId, measured_on: measuredOn, weight_lbs: weightLbs }),
    )
  },
}

/** Which badges are showcased on the signed-in user's profile, and a one-tap pin/unpin. */
export function useShowcasePicks(data: AppData) {
  const save = useApi(api.updateProfile)
  const picked = profileDisplay(data.profile.preferences).showcase
  const toggle = (id: string) => {
    const next = picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id].slice(0, MAX_SHOWCASE)
    save.mutate([data.profile.id, { preferences: withProfileDisplay(data.profile.preferences, { showcase: next }) }])
  }
  return { picked, toggle, saving: save.isPending }
}
export type ShowcasePicks = ReturnType<typeof useShowcasePicks>

/** Wraps an api call so every success refreshes the user's data (and the group view). */
export function useApi<A extends unknown[], R>(fn: (...args: A) => Promise<R>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (args: A) => fn(...args),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['appData'] })
      void queryClient.invalidateQueries({ queryKey: ['group'] })
      void queryClient.invalidateQueries({ queryKey: ['resources'] })
    },
  })
}
