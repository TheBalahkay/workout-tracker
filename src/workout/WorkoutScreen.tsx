import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { AppData, AppIndex } from '../data/appData'
import { plural } from '../domain/format'
import { detectPRs, type PR } from '../domain/prs'
import type { ExerciseLog } from '../domain/types'
import { Stepper } from '../ui/Stepper'
import { ExerciseCard } from './ExerciseCard'
import { discardDraft, draftExercise, updateDraft, type DraftExercise, type WorkoutDraft } from './draft'
import { saveWorkout, toPayload } from './save'
import styles from './WorkoutScreen.module.css'

export interface WorkoutResult {
  title: string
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
  const minutes = useElapsedMinutes(draft.startedAt)
  const doneSets = draft.exercises.reduce((n, ex) => n + ex.sets.filter((s) => s.done).length, 0)

  const setExercise = (id: string, next: DraftExercise | null) =>
    updateDraft((d) => ({
      ...d,
      exercises: next ? d.exercises.map((e) => (e.id === id ? next : e)) : d.exercises.filter((e) => e.id !== id),
    }))

  const addExercise = (exerciseId: number) =>
    updateDraft((d) => ({ ...d, exercises: [...d.exercises, draftExercise(index, exerciseId, d.performedOn)] }))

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
            {minutes} min · {plural(doneSets, 'set')} done
          </p>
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
                onChange={(next) => setExercise(ex.id, next)}
                onRemove={() => setExercise(ex.id, null)}
              />
            </div>
          )
        })}

        <select
          className={styles.add}
          value=""
          onChange={(e) => e.target.value && addExercise(Number(e.target.value))}
          aria-label="Add exercise"
        >
          <option value="">+ Add exercise</option>
          {data.exercises.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>

        <button
          type="button"
          className={styles.discard}
          onClick={() => confirm('Discard this workout? Nothing will be saved.') && discardDraft()}
        >
          Discard workout
        </button>
      </div>

      <div className={styles.finishBar}>
        <button type="button" className={styles.finish} onClick={finish} disabled={saving}>
          {saving ? 'Saving…' : `Finish workout${doneSets ? ` · ${plural(doneSets, 'set')}` : ''}`}
        </button>
      </div>
    </div>
  )
}
