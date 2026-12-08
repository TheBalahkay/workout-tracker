import { supabase } from '../lib/supabase'
import type { Json } from '../lib/database.types'
import type { WorkoutDraft } from './draft'

const OUTBOX_KEY = 'iron.outbox.v1'

/** Only checked-off sets are saved; exercises with no completed sets are dropped. */
export function toPayload(draft: WorkoutDraft, finishedAt: string) {
  const finished = draft.isEdit ? (draft.finishedAt ?? null) : finishedAt
  return {
    id: draft.id,
    routine_id: draft.routineId,
    performed_on: draft.performedOn,
    started_at: draft.startedAt,
    finished_at: finished,
    notes: null,
    body_weight: draft.bodyWeight,
    exercises: draft.exercises
      .map((ex) => ({
        id: ex.id,
        exercise_id: ex.exerciseId,
        superset_group: ex.supersetGroup,
        notes: ex.notes.trim() || null,
        pr_excluded_reason: ex.prExcludedReason,
        pain: ex.pain ? { id: ex.pain.id, rating: ex.pain.rating, note: ex.pain.note.trim() || null } : null,
        sets: ex.sets
          .filter((s) => s.done)
          .map((s) => ({
            id: s.id,
            reps: s.reps,
            weight: s.weight,
            rir: s.rir,
            duration_sec: s.durationSec,
            distance_m: s.distanceM ?? null,
            steps: s.steps ?? null,
            floors: s.floors ?? null,
            calories: s.calories ?? null,
            avg_hr: s.avgHr ?? null,
            completed_at: finished,
          })),
      }))
      .filter((ex) => ex.sets.length > 0),
    rehab_logs: (draft.rehab ?? [])
      .filter((r) => r.done || r.pain !== null)
      .map((r) => ({
        id: r.id,
        track_id: r.trackId,
        step_index: r.stepIndex,
        completed: r.done,
        pain: r.pain,
        note: null,
      })),
  }
}

type Payload = ReturnType<typeof toPayload>

function readOutbox(): Payload[] {
  try {
    return JSON.parse(localStorage.getItem(OUTBOX_KEY) ?? '[]') as Payload[]
  } catch {
    return []
  }
}

function writeOutbox(items: Payload[]) {
  if (items.length) localStorage.setItem(OUTBOX_KEY, JSON.stringify(items))
  else localStorage.removeItem(OUTBOX_KEY)
}

async function send(payload: Payload) {
  const { error } = await supabase.rpc('save_session', { payload: payload as unknown as Json })
  if (error) throw error
}

/**
 * Saves a finished workout. If the network fails, the workout is queued on the device and
 * retried later — the caller can treat it as saved either way.
 */
export async function saveWorkout(payload: Payload): Promise<'saved' | 'queued'> {
  try {
    await send(payload)
    return 'saved'
  } catch (e) {
    console.warn('Save failed; queued for retry', e)
    writeOutbox([...readOutbox().filter((p) => p.id !== payload.id), payload])
    return 'queued'
  }
}

export function pendingCount(): number {
  return readOutbox().length
}

/** Retries queued workouts. Returns how many were sent. */
export async function flushOutbox(): Promise<number> {
  const queued = readOutbox()
  let sent = 0
  for (const payload of queued) {
    try {
      await send(payload)
      sent++
      writeOutbox(readOutbox().filter((p) => p.id !== payload.id))
    } catch {
      break
    }
  }
  return sent
}
