import { useSyncExternalStore } from 'react'
import { nextGoal } from '../domain/progression'
import { localDate } from '../domain/dates'
import type { AppIndex, Routine } from '../data/appData'

export interface DraftSet {
  id: string
  reps: number | null
  weight: number | null
  durationSec: number | null
  rir: number | null
  done: boolean
}

export interface DraftExercise {
  id: string
  exerciseId: number
  supersetGroup: number | null
  targetReps: number | null
  notes: string
  sets: DraftSet[]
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

export function startDraft(
  index: AppIndex,
  profileId: string,
  routine: Routine | null,
  bodyWeight: number | null,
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
