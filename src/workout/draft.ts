import { useSyncExternalStore } from 'react'
import { nextGoal } from '../domain/progression'
import { localDate } from '../domain/dates'
import type { AppData, AppIndex, RehabTrack, Routine, Session } from '../data/appData'

export interface DraftSet {
  id: string
  reps: number | null
  weight: number | null
  durationSec: number | null
  rir: number | null
  done: boolean
  /** Cardio extras. */
  distanceM?: number | null
  steps?: number | null
  floors?: number | null
  calories?: number | null
  avgHr?: number | null
}

export interface DraftExercise {
  id: string
  exerciseId: number
  supersetGroup: number | null
  targetReps: number | null
  notes: string
  prExcludedReason: string | null
  /** Optional 0–10 discomfort rating for this exercise today (private to the owner). */
  pain?: { id: string; rating: number; note: string } | null
  sets: DraftSet[]
}

/** A rehab step attached to this workout as a warm-up or finisher. */
export interface DraftRehab {
  id: string
  trackId: string
  title: string
  stepIndex: number
  stepName: string
  prescription: string
  position: 'start' | 'end'
  done: boolean
  pain: number | null
}

export interface WorkoutDraft {
  id: string
  profileId: string
  routineId: string | null
  title: string
  performedOn: string
  startedAt: string
  bodyWeight: number | null
  exercises: DraftExercise[]
  /** True when re-opening a saved session from History. */
  isEdit?: boolean
  finishedAt?: string | null
  rehab?: DraftRehab[]
}

const KEY = 'iron.draft.v1'
const listeners = new Set<() => void>()
let cached: { raw: string | null; value: WorkoutDraft | null } = { raw: null, value: null }

function read(): WorkoutDraft | null {
  const raw = localStorage.getItem(KEY)
  if (raw !== cached.raw) cached = { raw, value: raw ? (JSON.parse(raw) as WorkoutDraft) : null }
  return cached.value
}

function write(draft: WorkoutDraft | null) {
  if (draft) localStorage.setItem(KEY, JSON.stringify(draft))
  else localStorage.removeItem(KEY)
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const onStorage = (e: StorageEvent) => e.key === KEY && listener()
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

export function useDraft(): WorkoutDraft | null {
  return useSyncExternalStore(subscribe, read)
}

export function updateDraft(change: (draft: WorkoutDraft) => WorkoutDraft) {
  const current = read()
  if (current) write(change(current))
}

export function discardDraft() {
  write(null)
}

const newId = () => crypto.randomUUID()

/** Builds an exercise block pre-filled with today's goal for every set. */
export function draftExercise(
  index: AppIndex,
  exerciseId: number,
  performedOn: string,
  setCount = 2,
  targetReps: number | null = null,
  supersetGroup: number | null = null,
): DraftExercise {
  const config = index.config(exerciseId, targetReps)
  const goal = config ? nextGoal(config, index.lastLog(exerciseId, performedOn)) : null
  return {
    id: newId(),
    exerciseId,
    supersetGroup,
    targetReps,
    notes: '',
    prExcludedReason: null,
    sets: Array.from({ length: setCount }, () => ({
      id: newId(),
      reps: goal?.reps ?? null,
      weight: goal?.weight ?? null,
      durationSec: goal?.durationSec ?? null,
      rir: null,
      done: false,
    })),
  }
}

/** Rehab tracks set as a warm-up or finisher for this routine (no routines chosen = every workout). */
function rehabBlocks(tracks: RehabTrack[], routineId: string | null): DraftRehab[] {
  return tracks
    .filter(
      (t) =>
        t.integration !== 'daily' && (t.routine_ids.length === 0 || (routineId && t.routine_ids.includes(routineId))),
    )
    .flatMap((t) => {
      const step = t.steps[t.current_step]
      if (!step) return []
      return [
        {
          id: newId(),
          trackId: t.id,
          title: t.title,
          stepIndex: t.current_step,
          stepName: step.name,
          prescription: step.prescription,
          position: t.integration === 'warmup' ? ('start' as const) : ('end' as const),
          done: false,
          pain: null,
        },
      ]
    })
}

export function startDraft(
  index: AppIndex,
  profileId: string,
  routine: Routine | null,
  bodyWeight: number | null,
  rehabTracks: RehabTrack[] = [],
): WorkoutDraft {
  const performedOn = localDate()
  const draft: WorkoutDraft = {
    id: newId(),
    profileId,
    routineId: routine?.id ?? null,
    title: routine?.name ?? 'Workout',
    performedOn,
    startedAt: new Date().toISOString(),
    bodyWeight,
    exercises: (routine?.routine_items ?? []).map((item) =>
      draftExercise(index, item.exercise_id, performedOn, item.set_count, item.target_reps, item.superset_group),
    ),
    rehab: rehabBlocks(rehabTracks, routine?.id ?? null),
  }
  write(draft)
  return draft
}

export function newSetLike(previous: DraftSet | undefined): DraftSet {
  return {
    id: newId(),
    reps: previous?.reps ?? null,
    weight: previous?.weight ?? null,
    durationSec: previous?.durationSec ?? null,
    rir: null,
    done: false,
  }
}

/** Re-opens a saved session for editing; every saved set starts checked off. */
export function editSessionDraft(
  session: Session,
  data: AppData,
  title: string,
  bodyWeight: number | null,
): WorkoutDraft {
  const profileId = data.profile.id
  const painFor = (seId: string) => data.painLogs.find((l) => l.session_exercise_id === seId)
  const tracks = new Map(data.rehabTracks.map((t) => [t.id, t]))
  const draft: WorkoutDraft = {
    id: session.id,
    profileId,
    routineId: session.routine_id,
    title,
    performedOn: session.performed_on,
    startedAt: session.started_at ?? new Date(`${session.performed_on}T12:00:00`).toISOString(),
    bodyWeight,
    isEdit: true,
    finishedAt: session.finished_at,
    exercises: session.session_exercises.map((se) => ({
      id: se.id,
      exerciseId: se.exercise_id,
      supersetGroup: se.superset_group,
      targetReps: null,
      notes: se.notes ?? '',
      prExcludedReason: se.pr_excluded_reason,
      pain: (() => {
        const p = painFor(se.id)
        return p ? { id: p.id, rating: p.rating, note: p.note ?? '' } : null
      })(),
      sets: se.sets.map((x) => ({
        id: x.id,
        reps: x.reps,
        weight: x.weight,
        durationSec: x.duration_sec,
        rir: x.rir,
        done: true,
        distanceM: x.distance_m ?? null,
        steps: x.steps ?? null,
        floors: x.floors ?? null,
        calories: x.calories ?? null,
        avgHr: x.avg_hr ?? null,
      })),
    })),
    rehab: data.rehabLogs
      .filter((l) => l.session_id === session.id)
      .map((l) => {
        const t = tracks.get(l.track_id)
        const step = t?.steps[l.step_index]
        return {
          id: l.id,
          trackId: l.track_id,
          title: t?.title ?? 'Recovery',
          stepIndex: l.step_index,
          stepName: step?.name ?? `Step ${l.step_index + 1}`,
          prescription: step?.prescription ?? '',
          position: t?.integration === 'finisher' ? ('end' as const) : ('start' as const),
          done: l.completed,
          pain: l.pain,
        }
      }),
  }
  write(draft)
  return draft
}

export const draftExists = () => read() !== null
