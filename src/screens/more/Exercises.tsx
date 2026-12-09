import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { activeExercises, type AppData, type AppIndex } from '../../data/appData'
import { api } from '../../data/mutations'
import { BackHeader, Empty, Section } from '../../ui/common'
import ui from '../../ui/common.module.css'
import { MUSCLES, muscleGroupsFromWeights, muscleWeights, type MuscleWeights } from '../../domain/muscles'
import { Stepper } from '../../ui/Stepper'
import styles from './more.module.css'

type Exercise = AppData['exercises'][number]

const UNITS = [
  { id: 'lbs', label: 'Weight (lbs)' },
  { id: 'kg', label: 'Weight (kg)' },
  { id: 'bw', label: 'Bodyweight (+ added lbs)' },
  { id: 'laps', label: 'Laps' },
  { id: 'sec', label: 'Time (timed efforts, faster = better)' },
  { id: 'min', label: 'Cardio minutes' },
]
const CARDIO_METRICS = [
  { id: 'steps', label: 'Steps (or floors)' },
  { id: 'floors', label: 'Floors (or steps)' },
  { id: 'mi', label: 'Distance — miles' },
  { id: 'km', label: 'Distance — km' },
  { id: 'm', label: 'Distance — meters' },
  { id: 'calories', label: 'Calories' },
]
const CATEGORIES = [
  { id: 'strength', label: 'Strength — progress weight' },
  { id: 'amrap', label: 'AMRAP — beat your reps' },
  { id: 'conditioning', label: 'Conditioning — no auto progression' },
  { id: 'rehab', label: 'Recovery / mobility' },
]

interface Props {
  data: AppData
  index: AppIndex
  onBack: () => void
}

export function Exercises({ data, index, onBack }: Props) {
  const [editing, setEditing] = useState<Exercise | 'new' | null>(null)
  const [query, setQuery] = useState('')

  if (editing) {
    return (
      <ExerciseEditor
        data={data}
        index={index}
        exercise={editing === 'new' ? null : editing}
        onDone={() => setEditing(null)}
      />
    )
  }

  const q = query.trim().toLowerCase()
  const list = activeExercises(data).filter(
    (e) => !q || e.name.toLowerCase().includes(q) || e.muscle_groups.some((m) => m.toLowerCase().includes(q)),
  )

  return (
    <div>
      <BackHeader
        title="Exercises"
        onBack={onBack}
        action={
          <button type="button" className={styles.linkButton} onClick={() => setEditing('new')}>
            + New
          </button>
        }
      />
      <Section>
        <input
          className={ui.input}
          type="search"
          placeholder="Search name or muscle"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {list.length === 0 && <Empty>No exercises match.</Empty>}
        <div className={ui.list}>
          {list.map((e) => {
            const personal = data.settings.some((s) => s.exercise_id === e.id)
            return (
              <button key={e.id} type="button" className={ui.row} onClick={() => setEditing(e)}>
                <div className={styles.menuText}>
                  <span className={styles.menuTitle}>{e.name}</span>
                  <span className={ui.muted}>
                    {e.category} · {e.muscle_groups.join(', ') || 'no muscles set'}
                    {personal ? ' · personalized' : ''}
                  </span>
                </div>
                <span className={styles.chevron}>›</span>
              </button>
            )
          })}
        </div>
      </Section>
    </div>
  )
}

function ExerciseEditor({
  data,
  index,
  exercise,
  onDone,
}: {
  data: AppData
  index: AppIndex
  exercise: Exercise | null
  onDone: () => void
}) {
  const me = data.profile
  const canEditShared = !exercise || exercise.created_by === me.id || me.is_admin
  const mine = exercise ? data.settings.find((s) => s.exercise_id === exercise.id) : undefined

  const [name, setName] = useState(exercise?.name ?? '')
  const [unit, setUnit] = useState(exercise?.unit ?? 'lbs')
  const [cardioMetric, setCardioMetric] = useState(exercise?.cardio_metric ?? 'mi')
  const [category, setCategory] = useState(exercise?.category ?? 'strength')
  const [weights, setWeights] = useState<MuscleWeights>(() => (exercise ? muscleWeights(exercise) : {}))
  const [target, setTarget] = useState<number | null>(exercise?.target_reps ?? 8)
  const [increment, setIncrement] = useState<number | null>(exercise?.weight_increment ?? 5)
  const [cues, setCues] = useState(exercise?.cues ?? '')

  const [myTarget, setMyTarget] = useState<number | null>(mine?.target_reps ?? null)
  const [myIncrement, setMyIncrement] = useState<number | null>(mine?.weight_increment ?? null)
  const [myProgression, setMyProgression] = useState(mine?.progression ?? '')
  const [myCues, setMyCues] = useState(mine?.cues ?? '')

  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['appData'] })

  async function save() {
    setSaving(true)
    setError(null)
    try {
      const shared = {
        name: name.trim(),
        unit,
        cardio_metric: unit === 'min' ? cardioMetric : null,
        category,
        muscle_groups: muscleGroupsFromWeights(weights),
        muscle_weights: weights,
        target_reps: target,
        weight_increment: increment ?? 0,
        cues: cues.trim() || null,
      }
      let id = exercise?.id
      if (!id) id = await api.createExercise({ ...shared, created_by: me.id })
      else if (canEditShared) await api.updateExercise(id, shared)

      if (exercise && (myTarget !== null || myIncrement !== null || myProgression || myCues.trim() || mine)) {
        await api.savePersonalSettings({
          profile_id: me.id,
          exercise_id: id,
          target_reps: myTarget,
          weight_increment: myIncrement,
          progression: myProgression || null,
          cues: myCues.trim() || null,
          pr_since: mine?.pr_since ?? null,
        })
      }
      await refresh()
      onDone()
    } catch (e) {
      const message = (e as { message?: string }).message ?? ''
      setError(
        /duplicate|unique/i.test(message) ? 'An exercise with that name already exists.' : 'Couldn’t save — try again.',
      )
      setSaving(false)
    }
  }

  const used = exercise ? index.history(exercise.id).length : 0

  return (
    <div>
      <BackHeader title={exercise ? exercise.name : 'New exercise'} onBack={onDone} />

      <Section title={canEditShared ? 'Exercise (shared with the group)' : 'Shared exercise'}>
        {!canEditShared && (
          <p className={styles.hint}>Created by someone else — set your own targets and cues below.</p>
        )}
        <div className={styles.form}>
          <label className={ui.label}>
            Name
            <input
              className={ui.input}
              value={name}
              disabled={!canEditShared}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className={ui.label}>
            Measured in
            <select
              className={ui.select}
              value={unit}
              disabled={!canEditShared}
              onChange={(e) => setUnit(e.target.value)}
            >
              {UNITS.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label}
                </option>
              ))}
            </select>
          </label>
          {unit === 'min' && (
            <label className={ui.label}>
              Also track
              <select
                className={ui.select}
                value={cardioMetric}
                disabled={!canEditShared}
                onChange={(e) => setCardioMetric(e.target.value)}
              >
                {CARDIO_METRICS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className={ui.label}>
            Type
            <select
              className={ui.select}
              value={category}
              disabled={!canEditShared}
              onChange={(e) => setCategory(e.target.value)}
            >
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <div className={ui.label}>
            Muscles worked — tap to cycle: primary (1 set) → secondary (½ set) → off
            <MuscleWeightPicker weights={weights} disabled={!canEditShared} onChange={setWeights} />
          </div>
          <div className={ui.grid2}>
            <label className={ui.label}>
              Target reps
              <Stepper
                label="Default target reps"
                value={target}
                step={1}
                onChange={canEditShared ? setTarget : () => {}}
              />
            </label>
            <label className={ui.label}>
              Increment
              <Stepper
                label="Default weight increment"
                value={increment}
                step={2.5}
                onChange={canEditShared ? setIncrement : () => {}}
              />
            </label>
          </div>
          <label className={ui.label}>
            Form cues
            <textarea
              className={`${ui.input} ${styles.textarea}`}
              value={cues}
              disabled={!canEditShared}
              onChange={(e) => setCues(e.target.value)}
            />
          </label>
        </div>
      </Section>

      {exercise && (
        <Section title="Just for you">
          <p className={styles.hint}>Leave blank to use the shared values above.</p>
          <div className={styles.form}>
            <div className={ui.grid2}>
              <label className={ui.label}>
                My target reps
                <Stepper
                  label="My target reps"
                  value={myTarget}
                  step={1}
                  placeholder={String(exercise.target_reps ?? '—')}
                  onChange={setMyTarget}
                />
              </label>
              <label className={ui.label}>
                My increment
                <Stepper
                  label="My increment"
                  value={myIncrement}
                  step={2.5}
                  placeholder={String(exercise.weight_increment)}
                  onChange={setMyIncrement}
                />
              </label>
            </div>
            <label className={ui.label}>
              When I hit the target
              <select className={ui.select} value={myProgression} onChange={(e) => setMyProgression(e.target.value)}>
                <option value="">Add weight (default)</option>
                <option value="weight">Add weight</option>
                <option value="reps">Add reps instead</option>
              </select>
            </label>
            <label className={ui.label}>
              My cues
              <textarea
                className={`${ui.input} ${styles.textarea}`}
                value={myCues}
                onChange={(e) => setMyCues(e.target.value)}
              />
            </label>
          </div>
        </Section>
      )}

      <div className={styles.form}>
        <button type="button" className={ui.primary} disabled={!name.trim() || saving} onClick={save}>
          {saving ? 'Saving…' : 'Save'}
        </button>
        {error && <p className={styles.error}>{error}</p>}
        {exercise && canEditShared && (
          <button
            type="button"
            className={ui.danger}
            onClick={async () => {
              if (!confirm(`Hide “${exercise.name}” from the library? ${used} logged sessions keep their history.`))
                return
              await api.updateExercise(exercise.id, { archived_at: new Date().toISOString() })
              await refresh()
              onDone()
            }}
          >
            Remove from library
          </button>
        )}
      </div>
    </div>
  )
}

const NEXT_WEIGHT: Record<string, number> = { '0': 1, '1': 0.5, '0.5': 0 }

function MuscleWeightPicker({
  weights,
  disabled,
  onChange,
}: {
  weights: MuscleWeights
  disabled: boolean
  onChange: (w: MuscleWeights) => void
}) {
  return (
    <div className={styles.muscleChips}>
      {MUSCLES.map((m) => {
        const w = weights[m.id] ?? 0
        return (
          <button
            key={m.id}
            type="button"
            disabled={disabled}
            className={`${styles.muscleChip} ${w === 1 ? styles.primaryMuscle : w > 0 ? styles.secondaryMuscle : ''}`}
            onClick={() => {
              const next = { ...weights, [m.id]: NEXT_WEIGHT[String(w)] ?? 0 }
              if (!next[m.id]) delete next[m.id]
              onChange(next)
            }}
          >
            {m.label}
            {w > 0 && <span>{w === 1 ? ' 1' : ' ½'}</span>}
          </button>
        )
      })}
    </div>
  )
}
