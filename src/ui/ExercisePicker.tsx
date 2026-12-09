import { useEffect, useMemo, useRef, useState } from 'react'
import { MUSCLES, muscleWeights, type MuscleId } from '../domain/muscles'
import styles from './ExercisePicker.module.css'

interface PickerExercise {
  id: number
  name: string
  unit: string
  category: string
  muscle_groups: string[]
  muscle_weights?: unknown
  archived_at?: string | null
}

const KINDS = [
  { id: 'all', label: 'All' },
  { id: 'strength', label: 'Strength' },
  { id: 'cardio', label: 'Cardio' },
  { id: 'rehab', label: 'Recovery' },
  { id: 'other', label: 'Other' },
] as const
type Kind = (typeof KINDS)[number]['id']

const kindOf = (e: PickerExercise): Kind =>
  e.unit === 'min' || e.category === 'conditioning'
    ? 'cardio'
    : e.category === 'rehab'
      ? 'rehab'
      : e.category === 'strength'
        ? 'strength'
        : 'other'

interface Props {
  exercises: PickerExercise[]
  /** Exercise ids you used recently, most recent first — shown at the top. */
  recent?: number[]
  /** "Your" exercises; the rest (friends' one-offs) stay hidden until you search or ask for them. */
  mine?: Set<number>
  label?: string
  onPick: (exerciseId: number) => void
}

/** Searchable, filterable exercise chooser (opens as a sheet). */
export function ExercisePicker({ exercises, recent = [], mine, label = '+ Add exercise', onPick }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState<Kind>('all')
  const [muscle, setMuscle] = useState<MuscleId | ''>('')
  const [everyone, setEveryone] = useState(!mine?.size)

  useEffect(() => {
    if (open) {
      dialog.current?.showModal()
      input.current?.focus()
    } else dialog.current?.close()
  }, [open])

  const q = query.trim().toLowerCase()
  const { list, hidden } = useMemo(() => {
    const rank = new Map(recent.map((id, i) => [id, i]))
    const matching = exercises
      .filter((e) => !e.archived_at)
      .filter((e) => kind === 'all' || kindOf(e) === kind)
      .filter((e) => !muscle || (muscleWeights(e)[muscle] ?? 0) > 0)
      .filter((e) => !q || e.name.toLowerCase().includes(q) || e.muscle_groups.some((m) => m.toLowerCase().includes(q)))
      .sort(
        (a, b) =>
          (rank.get(a.id) ?? 1e9) - (rank.get(b.id) ?? 1e9) ||
          Number(!!mine?.has(b.id)) - Number(!!mine?.has(a.id)) ||
          a.name.localeCompare(b.name),
      )
    // Searching always looks through everyone's; browsing shows yours unless asked.
    if (q || everyone || !mine) return { list: matching, hidden: 0 }
    const yours = matching.filter((e) => mine.has(e.id))
    return { list: yours, hidden: matching.length - yours.length }
  }, [exercises, recent, mine, q, everyone, kind, muscle])

  const pick = (id: number) => {
    onPick(id)
    setOpen(false)
    setQuery('')
  }

  return (
    <>
      <button type="button" className={styles.trigger} onClick={() => setOpen(true)}>
        {label}
      </button>
      <dialog ref={dialog} className={styles.sheet} onClose={() => setOpen(false)} onCancel={() => setOpen(false)}>
        <div className={styles.head}>
          <input
            ref={input}
            className={styles.search}
            type="search"
            placeholder="Search exercises or muscles"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="button" className={styles.close} onClick={() => setOpen(false)}>
            Done
          </button>
        </div>
        <div className={styles.chips}>
          {KINDS.map((k) => (
            <button key={k.id} type="button" aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>
              {k.label}
            </button>
          ))}
        </div>
        <select
          className={styles.muscle}
          value={muscle}
          onChange={(e) => setMuscle(e.target.value as MuscleId | '')}
          aria-label="Muscle"
        >
          <option value="">Any muscle</option>
          {MUSCLES.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
        <ul className={styles.list}>
          {list.map((e, i) => (
            <li key={e.id}>
              <button type="button" onClick={() => pick(e.id)}>
                <span className={styles.name}>{e.name}</span>
                <span className={styles.meta}>
                  {recent.includes(e.id) && i < recent.length ? 'Recent · ' : ''}
                  {mine && !mine.has(e.id) ? 'From the group · ' : ''}
                  {e.muscle_groups.slice(0, 3).join(', ') || kindOf(e)}
                </span>
              </button>
            </li>
          ))}
          {list.length === 0 && hidden === 0 && (
            <li className={styles.empty}>No matches. Try another search or filter.</li>
          )}
          {hidden > 0 && (
            <li>
              <button type="button" className={styles.more} onClick={() => setEveryone(true)}>
                Show {hidden} more from the group
              </button>
            </li>
          )}
        </ul>
      </dialog>
    </>
  )
}
