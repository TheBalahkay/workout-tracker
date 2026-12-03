import { useState } from 'react'
import { activeExercises, type AppData, type AppIndex, type Routine } from '../../data/appData'
import { api, useApi, type RoutineItemInput } from '../../data/mutations'
import { BackHeader, Empty, Section } from '../../ui/common'
import ui from '../../ui/common.module.css'
import { Stepper } from '../../ui/Stepper'
import styles from './more.module.css'

interface EditorItem {
  key: string
  exercise_id: number
  set_count: number
  target_reps: number | null
  /** Superset with the item above. */
  pairedWithPrevious: boolean
}

function toEditorItems(routine: Routine | null): EditorItem[] {
  if (!routine) return []
  return routine.routine_items.map((it, i, all) => ({
    key: it.id,
    exercise_id: it.exercise_id,
    set_count: it.set_count,
    target_reps: it.target_reps,
    pairedWithPrevious: i > 0 && it.superset_group !== null && it.superset_group === all[i - 1].superset_group,
  }))
}

/** Converts "paired with previous" flags into superset group numbers. Unpaired singles get no group. */
function toItems(items: EditorItem[]): RoutineItemInput[] {
  let group = 0
  return items.map((it, i) => {
    const pairedWithNext = items[i + 1]?.pairedWithPrevious ?? false
    if (!it.pairedWithPrevious && pairedWithNext) group++
    const inSuperset = it.pairedWithPrevious || pairedWithNext
    return {
      exercise_id: it.exercise_id,
      set_count: it.set_count,
      target_reps: it.target_reps,
      superset_group: inSuperset ? group : null,
    }
  })
}

interface Props {
  data: AppData
  index: AppIndex
  routine: Routine | null
  onDone: () => void
}

export function RoutineEditor({ data, index, routine, onDone }: Props) {
  const [name, setName] = useState(routine?.name ?? '')
  const [notes, setNotes] = useState(routine?.notes ?? '')
  const [items, setItems] = useState<EditorItem[]>(() => toEditorItems(routine))
  const save = useApi(api.saveRoutine)
  const archive = useApi(api.archiveRoutine)

  const update = (key: string, patch: Partial<EditorItem>) =>
    setItems((all) => all.map((it) => (it.key === key ? { ...it, ...patch } : it)))
  const move = (i: number, dir: -1 | 1) =>
    setItems((all) => {
      const next = [...all]
      ;[next[i], next[i + dir]] = [next[i + dir], next[i]]
      return next.map((it, j) => (j === 0 ? { ...it, pairedWithPrevious: false } : it))
    })
  const remove = (key: string) =>
    setItems((all) =>
      all.filter((it) => it.key !== key).map((it, j) => (j === 0 ? { ...it, pairedWithPrevious: false } : it)),
    )
  const add = (exerciseId: number) =>
    setItems((all) => [
      ...all,
      { key: crypto.randomUUID(), exercise_id: exerciseId, set_count: 2, target_reps: null, pairedWithPrevious: false },
    ])

  const canSave = name.trim().length > 0 && items.length > 0 && !save.isPending

  return (
    <div>
      <BackHeader title={routine ? 'Edit routine' : 'New routine'} onBack={onDone} />

      <div className={styles.form}>
        <label className={ui.label}>
          Name
          <input
            className={ui.input}
            value={name}
            placeholder="e.g. Push Day"
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className={ui.label}>
          Notes
          <input className={ui.input} value={notes} placeholder="Optional" onChange={(e) => setNotes(e.target.value)} />
        </label>
      </div>

      <Section title="Exercises">
        {items.length === 0 && <Empty>Add the first exercise below.</Empty>}
        <ol className={styles.items}>
          {items.map((it, i) => {
            const exercise = index.exercisesById.get(it.exercise_id)
            const config = index.config(it.exercise_id)
            return (
              <li key={it.key} className={`${styles.item} ${it.pairedWithPrevious ? styles.paired : ''}`}>
                <div className={styles.itemHead}>
                  <span className={styles.itemNo}>{i + 1}</span>
                  <span className={styles.itemName}>{exercise?.name}</span>
                  <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={i === items.length - 1}
                    onClick={() => move(i, 1)}
                    aria-label="Move down"
                  >
                    ↓
                  </button>
                  <button type="button" onClick={() => remove(it.key)} aria-label={`Remove ${exercise?.name}`}>
                    ✕
                  </button>
                </div>
                <div className={ui.grid2}>
                  <label className={ui.label}>
                    Sets
                    <Stepper
                      label="Sets"
                      value={it.set_count}
                      step={1}
                      min={1}
                      onChange={(v) => update(it.key, { set_count: Math.min(10, Math.max(1, v ?? 1)) })}
                    />
                  </label>
                  <label className={ui.label}>
                    Target reps
                    <Stepper
                      label="Target reps"
                      value={it.target_reps}
                      step={1}
                      placeholder={config?.targetReps ? String(config.targetReps) : '—'}
                      onChange={(v) => update(it.key, { target_reps: v })}
                    />
                  </label>
                </div>
                {i > 0 && (
                  <label className={styles.check}>
                    <input
                      type="checkbox"
                      checked={it.pairedWithPrevious}
                      onChange={(e) => update(it.key, { pairedWithPrevious: e.target.checked })}
                    />
                    Superset with the exercise above
                  </label>
                )}
              </li>
            )
          })}
        </ol>
        <select className={ui.select} value="" onChange={(e) => e.target.value && add(Number(e.target.value))}>
          <option value="">+ Add exercise</option>
          {activeExercises(data).map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>
        <p className={styles.hint}>Leave target reps empty to use the exercise’s default.</p>
      </Section>

      <div className={styles.form}>
        <button
          type="button"
          className={ui.primary}
          disabled={!canSave}
          onClick={() =>
            save.mutate([{ id: routine?.id, name: name.trim(), notes: notes.trim() || null, items: toItems(items) }], {
              onSuccess: onDone,
            })
          }
        >
          {save.isPending ? 'Saving…' : 'Save routine'}
        </button>
        {save.isError && <p className={styles.error}>Couldn’t save. Check your connection and try again.</p>}
        {routine && (
          <button
            type="button"
            className={ui.danger}
            disabled={archive.isPending}
            onClick={() =>
              confirm(`Delete “${routine.name}”? Past workouts keep their history.`) &&
              archive.mutate([routine.id], { onSuccess: onDone })
            }
          >
            Delete routine
          </button>
        )}
      </div>
    </div>
  )
}
