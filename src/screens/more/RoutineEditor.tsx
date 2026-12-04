import { useState } from 'react'
import { activeExercises, type AppData, type AppIndex, type Routine } from '../../data/appData'
import { useQueryClient } from '@tanstack/react-query'
import { api, useApi, type RoutineItemInput } from '../../data/mutations'
import { QuickExercise } from '../../ui/QuickExercise'
import { ROUTINE_TAG_SUGGESTIONS, WIP_TAGS } from '../../ui/constants'
import { BackHeader, Empty, Section, WipBadge } from '../../ui/common'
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
  const [tags, setTags] = useState<string[]>(routine?.tags ?? [])
  const [customTag, setCustomTag] = useState('')
  const inRotation = data.routines
    .filter((r) => r.rotation_position !== null)
    .sort((a, b) => a.rotation_position! - b.rotation_position!)
  const [inSplit, setInSplit] = useState(routine ? routine.rotation_position !== null : true)
  const [creating, setCreating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const queryClient = useQueryClient()
  const archive = useApi(api.archiveRoutine)

  const toggleTag = (t: string) => setTags((all) => (all.includes(t) ? all.filter((x) => x !== t) : [...all, t]))

  async function saveAll() {
    setSaving(true)
    setSaveError(false)
    try {
      const id = await api.saveRoutine({
        id: routine?.id,
        name: name.trim(),
        notes: notes.trim() || null,
        tags,
        items: toItems(items),
      })
      const ids = inRotation.map((r) => r.id)
      const wasIn = ids.includes(id)
      if (inSplit && !wasIn) await api.setRotation([...ids, id])
      if (!inSplit && wasIn) await api.setRotation(ids.filter((x) => x !== id))
      await queryClient.invalidateQueries({ queryKey: ['appData'] })
      void queryClient.invalidateQueries({ queryKey: ['group'] })
      onDone()
    } catch {
      setSaveError(true)
      setSaving(false)
    }
  }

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

  const canSave = name.trim().length > 0 && items.length > 0 && !saving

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
        <label className={styles.check}>
          <input type="checkbox" checked={inSplit} onChange={(e) => setInSplit(e.target.checked)} />
          Include in my split (Today suggests it in rotation)
        </label>
        <div className={ui.label}>
          Tags
          <div className={styles.tagFilter}>
            {[...new Set([...ROUTINE_TAG_SUGGESTIONS, ...tags])].map((t) => (
              <button
                key={t}
                type="button"
                className={`${ui.chip} ${tags.includes(t) ? ui.chipLevel : ui.chipMuted}`}
                onClick={() => toggleTag(t)}
              >
                {t}
              </button>
            ))}
          </div>
          <div className={styles.inlineAdd}>
            <input
              className={ui.input}
              placeholder="Custom tag"
              value={customTag}
              onChange={(e) => setCustomTag(e.target.value)}
            />
            <button
              type="button"
              className={ui.secondary}
              disabled={!customTag.trim()}
              onClick={() => {
                const t = customTag.trim().toLowerCase()
                if (!tags.includes(t)) setTags([...tags, t])
                setCustomTag('')
              }}
            >
              Add
            </button>
          </div>
          {tags.some((t) => WIP_TAGS.has(t)) && (
            <p className={styles.hint}>
              <WipBadge /> Rehab-style routines are a work in progress — we'll keep shaping how they work.
            </p>
          )}
        </div>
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
          <option value="">+ Add an existing exercise</option>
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
              add(id)
              setCreating(false)
            }}
          />
        ) : (
          <button type="button" className={ui.secondary} onClick={() => setCreating(true)}>
            + Create a new exercise
          </button>
        )}
        <p className={styles.hint}>Leave target reps empty to use the exercise’s default.</p>
      </Section>

      <div className={styles.form}>
        <button type="button" className={ui.primary} disabled={!canSave} onClick={saveAll}>
          {saving ? 'Saving…' : 'Save routine'}
        </button>
        {saveError && <p className={styles.error}>Couldn’t save. Check your connection and try again.</p>}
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
