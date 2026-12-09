import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api } from '../data/mutations'
import { MUSCLES, muscleGroupsFromWeights, type MuscleId, type MuscleWeights } from '../domain/muscles'
import styles from './common.module.css'

interface Props {
  profileId: string
  onCreated: (exerciseId: number) => void
  onCancel: () => void
}

/** Minimal "new exercise" form for creating one on the spot; full details live in the library. */
export function QuickExercise({ profileId, onCreated, onCancel }: Props) {
  const queryClient = useQueryClient()
  const [name, setName] = useState('')
  const [unit, setUnit] = useState('lbs')
  const [category, setCategory] = useState('strength')
  const [primary, setPrimary] = useState<MuscleId | ''>('')
  const [secondary, setSecondary] = useState<MuscleId[]>([])
  const [target, setTarget] = useState('10')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function create() {
    setSaving(true)
    setError(null)
    const weights: MuscleWeights = {}
    for (const m of secondary) weights[m] = 0.5
    if (primary) weights[primary] = 1
    try {
      const id = await api.createExercise({
        name: name.trim(),
        unit,
        category: unit === 'min' ? 'conditioning' : category,
        muscle_weights: weights,
        muscle_groups: muscleGroupsFromWeights(weights),
        target_reps: Number(target) || null,
        weight_increment: unit === 'lbs' ? 5 : unit === 'kg' ? 2.5 : 0,
        cardio_metric: unit === 'min' ? 'mi' : null,
        created_by: profileId,
      })
      await queryClient.invalidateQueries({ queryKey: ['appData'] })
      onCreated(id)
    } catch (e) {
      const message = (e as { message?: string }).message ?? ''
      setError(
        /duplicate|unique/i.test(message)
          ? 'That exercise already exists — pick it from the list.'
          : 'Couldn’t create it — try again.',
      )
      setSaving(false)
    }
  }

  return (
    <div className={`${styles.card} ${styles.quick}`}>
      <p className={styles.kicker}>New exercise</p>
      <input
        className={styles.input}
        placeholder="Name, e.g. Incline DB Press"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <div className={styles.grid2}>
        <select
          className={styles.select}
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          aria-label="Measured in"
        >
          <option value="lbs">Weight (lbs)</option>
          <option value="kg">Weight (kg)</option>
          <option value="bw">Bodyweight</option>
          <option value="sec">Time</option>
          <option value="min">Cardio minutes</option>
          <option value="laps">Laps</option>
        </select>
        <select
          className={styles.select}
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Type"
        >
          <option value="strength">Strength</option>
          <option value="amrap">AMRAP</option>
          <option value="conditioning">Conditioning</option>
          <option value="rehab">Recovery / mobility</option>
        </select>
      </div>
      <div className={styles.grid2}>
        <select
          className={styles.select}
          value={primary}
          onChange={(e) => setPrimary(e.target.value as MuscleId)}
          aria-label="Main muscle"
        >
          <option value="">Main muscle…</option>
          {MUSCLES.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
        <input
          className={styles.input}
          inputMode="numeric"
          placeholder="Target reps"
          aria-label="Target reps"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
        />
      </div>
      <div className={styles.quickMuscles}>
        <span className={styles.muted}>Also works (½ set):</span>
        {MUSCLES.filter((m) => m.id !== primary).map((m) => {
          const on = secondary.includes(m.id)
          return (
            <button
              key={m.id}
              type="button"
              className={`${styles.chip} ${on ? styles.chipLevel : styles.chipMuted}`}
              onClick={() => setSecondary((all) => (on ? all.filter((x) => x !== m.id) : [...all, m.id]))}
            >
              {m.label}
            </button>
          )
        })}
      </div>
      {error && <p className={styles.errorText}>{error}</p>}
      <div className={styles.grid2}>
        <button type="button" className={styles.secondary} onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className={styles.primary} disabled={!name.trim() || saving} onClick={create}>
          {saving ? 'Adding…' : 'Create & add'}
        </button>
      </div>
    </div>
  )
}
