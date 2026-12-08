import { useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { activeExercises, type AppData, type AppIndex } from '../data/appData'
import { addDays, localDate } from '../domain/dates'
import { ghostBest } from '../domain/game'
import { useGroupData } from '../data/groupData'
import { plural } from '../domain/format'
import { painNotes } from '../domain/pain'
import { detectPRs, type PR } from '../domain/prs'
import type { ExerciseLog, LoggedSet } from '../domain/types'
import { QuickExercise } from '../ui/QuickExercise'
import { Stepper } from '../ui/Stepper'
import { ExerciseCard } from './ExerciseCard'
import { RehabBlock } from './RehabBlock'
import type { CardioMetric } from './CardioSet'
import {
  discardDraft,
  draftExercise,
  updateDraft,
  type DraftExercise,
  type DraftRehab,
  type WorkoutDraft,
} from './draft'
import { saveWorkout, toPayload } from './save'
import styles from './WorkoutScreen.module.css'

export interface WorkoutResult {
  title: string
  edited: boolean
  status: 'saved' | 'queued'
  exerciseCount: number
  setCount: number
  prs: { exercise: string; pr: PR }[]
}

interface Props {
  draft: WorkoutDraft
  data: AppData
  index: AppIndex
  onFinished: (result: WorkoutResult) => void
}

const isComplete = (ex: DraftExercise) => ex.sets.length > 0 && ex.sets.every((s) => s.done)

function useElapsedMinutes(since: string) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(t)
  }, [])
  return Math.max(0, Math.floor((now - Date.parse(since)) / 60_000))
}

export function WorkoutScreen({ draft, data, index, onFinished }: Props) {
  const queryClient = useQueryClient()
  const [saving, setSaving] = useState(false)
  const [creating, setCreating] = useState(false)
  const minutes = useElapsedMinutes(draft.startedAt)
  const doneSets = draft.exercises.reduce((n, ex) => n + ex.sets.filter((s) => s.done).length, 0)
  const painWarnings = useMemo(() => {
    const notes = painNotes(
      data.painLogs.map((l) => ({ exerciseId: l.exercise_id, loggedOn: l.logged_on, rating: l.rating })),
      index.performedDates,
      index.name,
      index.weightsFor,
      draft.performedOn,
    )
    return new Map(notes.filter((n) => n.exerciseId !== undefined).map((n) => [n.exerciseId!, n.message]))
  }, [data.painLogs, index, draft.performedOn])
  const rehab = draft.rehab ?? []
  const group = useGroupData()
  const rivalId = ((data.profile.preferences ?? {}) as { rival?: string }).rival
  const ghosts = useMemo(() => {
    const out = new Map<number, { name: string; e1rm: number }>()
    const g = group.data
    if (!g || !rivalId) return out
    const name = g.profiles.find((p) => p.id === rivalId)?.display_name ?? 'Rival'
    const byExercise = new Map<number, { performedOn: string; sets: LoggedSet[] }[]>()
    for (const s of g.sessions) {
      if (s.profile_id !== rivalId) continue
      for (const se of s.session_exercises) {
        const list = byExercise.get(se.exercise_id) ?? []
        list.push({
          performedOn: s.performed_on,
          sets: se.sets.map((x) => ({ reps: x.reps, weight: x.weight, durationSec: x.duration_sec })),
        })
        byExercise.set(se.exercise_id, list)
      }
    }
    for (const [id, logs] of byExercise) {
      const e1rm = ghostBest(logs, addDays(draft.performedOn, 1))
      if (e1rm > 0) out.set(id, { name, e1rm })
    }
    return out
  }, [group.data, rivalId, draft.performedOn])
  const tracksById = new Map(data.rehabTracks.map((t) => [t.id, t]))
  const setRehab = (next: DraftRehab) =>
    updateDraft((d) => ({ ...d, rehab: (d.rehab ?? []).map((r) => (r.id === next.id ? next : r)) }))
  const [openIds, setOpenIds] = useState<Set<string>>(() => {
    const first = draft.exercises.find((ex) => !isComplete(ex)) ?? draft.exercises[0]
    return new Set(first && !draft.isEdit ? [first.id] : [])
  })

  const toggle = (id: string) =>
    setOpenIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const setExercise = (id: string, next: DraftExercise | null) => {
    const before = draft.exercises.find((e) => e.id === id)
    updateDraft((d) => ({
      ...d,
      exercises: next ? d.exercises.map((e) => (e.id === id ? next : e)) : d.exercises.filter((e) => e.id !== id),
    }))
    // Finishing the last set of an exercise collapses it and opens the next unfinished one.
    if (next && before && !isComplete(before) && isComplete(next)) {
      const upcoming = draft.exercises.find((e) => e.id !== id && !isComplete(e))
      setOpenIds((prev) => {
        const updated = new Set(prev)
        updated.delete(id)
        if (upcoming) updated.add(upcoming.id)
        return updated
      })
    }
  }

  const addExercise = (exerciseId: number) => {
    const added = draftExercise(index, exerciseId, draft.performedOn)
    updateDraft((d) => ({ ...d, exercises: [...d.exercises, added] }))
    setOpenIds((prev) => new Set(prev).add(added.id))
  }

  async function finish() {
    const finishedAt = new Date().toISOString()
    const payload = toPayload(draft, finishedAt)
    if (payload.exercises.length === 0) {
      if (confirm('No sets are checked off. Discard this workout?')) discardDraft()
      return
    }

    setSaving(true)
    const prs = payload.exercises.flatMap((ex) => {
      const config = index.config(ex.exercise_id)
      if (!config) return []
      const current: ExerciseLog = {
        exerciseId: ex.exercise_id,
        performedOn: draft.performedOn,
        sets: ex.sets.map((s) => ({ reps: s.reps, weight: s.weight, durationSec: s.duration_sec })),
      }
      return detectPRs(config, index.history(ex.exercise_id), current).map((pr) => ({ exercise: config.name, pr }))
    })

    const status = await saveWorkout(payload)
    discardDraft()
    void queryClient.invalidateQueries({ queryKey: ['appData'] })
    onFinished({
      title: draft.title,
      edited: !!draft.isEdit,
      status,
      exerciseCount: payload.exercises.length,
      setCount: payload.exercises.reduce((n, ex) => n + ex.sets.length, 0),
      prs,
    })
  }

  return (
    <div className={styles.screen}>
      <header className={styles.head}>
        <div>
          <h2 className={styles.title}>{draft.title}</h2>
          <p className={styles.sub}>
            {draft.isEdit ? 'Editing' : `${minutes} min`} · {plural(doneSets, 'set')} done
          </p>
          <input
            type="date"
            className={styles.date}
            aria-label="Workout date"
            value={draft.performedOn}
            max={localDate()}
            onChange={(e) => e.target.value && updateDraft((d) => ({ ...d, performedOn: e.target.value }))}
          />
        </div>
        <label className={styles.bodyWeight}>
          <span>Body wt</span>
          <Stepper
            label="Body weight"
            value={draft.bodyWeight}
            step={0.2}
            placeholder="lbs"
            onChange={(bodyWeight) => updateDraft((d) => ({ ...d, bodyWeight }))}
          />
        </label>
      </header>

      <div className={styles.list}>
        {rehab
          .filter((r) => r.position === 'start')
          .map((r) => (
            <RehabBlock key={r.id} block={r} track={tracksById.get(r.trackId)} onChange={setRehab} />
          ))}
        {draft.exercises.map((ex, i) => {
          const config = index.config(ex.exerciseId, ex.targetReps)
          if (!config) return null
          const prevGroup = draft.exercises[i - 1]?.supersetGroup ?? null
          const startsSuperset = ex.supersetGroup !== null && ex.supersetGroup !== prevGroup
          return (
            <div key={ex.id} className={ex.supersetGroup !== null ? styles.superset : undefined}>
              {startsSuperset && <p className={styles.supersetLabel}>Superset {ex.supersetGroup}</p>}
              <ExerciseCard
                exercise={ex}
                config={config}
                last={index.lastLog(ex.exerciseId, draft.performedOn)}
                painWarning={painWarnings.get(ex.exerciseId)}
                ghost={ghosts.get(ex.exerciseId)}
                cardioMetric={index.exercisesById.get(ex.exerciseId)?.cardio_metric as CardioMetric | null}
                open={openIds.has(ex.id)}
                onToggle={() => toggle(ex.id)}
                onChange={(next) => setExercise(ex.id, next)}
                onRemove={() => setExercise(ex.id, null)}
              />
            </div>
          )
        })}

        {rehab
          .filter((r) => r.position === 'end')
          .map((r) => (
            <RehabBlock key={r.id} block={r} track={tracksById.get(r.trackId)} onChange={setRehab} />
          ))}

        <select
          className={styles.add}
          value=""
          onChange={(e) => e.target.value && addExercise(Number(e.target.value))}
          aria-label="Add exercise"
        >
          <option value="">+ Add exercise</option>
          {activeExercises(data).map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>
        {creating ? (
          <QuickExercise
            profileId={data.profile.id}
            onCancel={() => setCreating(false)}
            onCreated={(id) => {
              addExercise(id)
              setCreating(false)
            }}
          />
        ) : (
          <button type="button" className={styles.discard} onClick={() => setCreating(true)}>
            + Create a new exercise
          </button>
        )}

        <button
          type="button"
          className={styles.discard}
          onClick={() =>
            confirm(draft.isEdit ? 'Discard your changes?' : 'Discard this workout? Nothing will be saved.') &&
            discardDraft()
          }
        >
          {draft.isEdit ? 'Cancel editing' : 'Discard workout'}
        </button>
      </div>

      <div className={styles.finishBar}>
        <button type="button" className={styles.finish} onClick={finish} disabled={saving}>
          {saving
            ? 'Saving…'
            : draft.isEdit
              ? 'Save changes'
              : `Finish workout${doneSets ? ` · ${plural(doneSets, 'set')}` : ''}`}
        </button>
      </div>
    </div>
  )
}
