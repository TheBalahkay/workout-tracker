import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { activeExercises, myExercises, type AppData, type AppIndex } from '../../data/appData'
import { useGroupData } from '../../data/groupData'
import { api, useApi } from '../../data/mutations'
import { localDate } from '../../domain/dates'
import {
  cleanVideoUrl,
  duplicateKey,
  findDuplicates,
  isNewFromOthers,
  REASON_LABEL,
  similarTo,
  youTubeId,
  type LibraryExercise,
} from '../../domain/exerciseLibrary'
import { plural } from '../../domain/format'
import { BackHeader, Empty, Section, Segmented } from '../../ui/common'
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

const SCOPES = [
  { id: 'mine', label: 'Mine' },
  { id: 'everyone', label: 'Everyone’s' },
] as const
type Scope = (typeof SCOPES)[number]['id']

export function Exercises({ data, index, onBack }: Props) {
  const [editing, setEditing] = useState<Exercise | 'new' | null>(null)
  const [dupes, setDupes] = useState(false)
  const [query, setQuery] = useState('')
  const mine = useMemo(() => myExercises(data), [data])
  // Your own list by default; friends' one-offs stay one tap away (and always show up in search).
  const [scope, setScope] = useState<Scope>(() => (mine.size > 0 ? 'mine' : 'everyone'))
  const [today] = useState(() => localDate())
  // Re-read when coming back from the review screen, which may have dismissed some pairs.
  const duplicates = useMemo(
    () => (data.profile.is_admin && !dupes ? findDuplicates(data.exercises, readDismissed()) : []),
    [data.exercises, data.profile.is_admin, dupes],
  )
  const group = useGroupData()
  const names = new Map((group.data?.profiles ?? []).map((p) => [p.id, p.display_name]))

  if (editing) {
    return (
      <ExerciseEditor
        data={data}
        index={index}
        exercise={editing === 'new' ? null : editing}
        onDone={() => setEditing(null)}
        onOpen={setEditing}
      />
    )
  }
  if (dupes) return <Duplicates data={data} onBack={() => setDupes(false)} />

  const q = query.trim().toLowerCase()
  const list = activeExercises(data)
    .filter((e) => q || scope === 'everyone' || mine.has(e.id))
    .filter((e) => !q || e.name.toLowerCase().includes(q) || e.muscle_groups.some((m) => m.toLowerCase().includes(q)))
    .sort((a, b) => Number(mine.has(b.id)) - Number(mine.has(a.id)) || a.name.localeCompare(b.name))
  const newOnes = activeExercises(data).filter((e) => isNewFromOthers(e, data.profile.id, today)).length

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
      {duplicates.length > 0 && (
        <button type="button" className={ui.linkRow} onClick={() => setDupes(true)}>
          Admin · {plural(duplicates.length, 'possible duplicate')} to review <span aria-hidden="true">›</span>
        </button>
      )}
      <Section>
        <Segmented
          options={SCOPES.map((s) =>
            s.id === 'everyone' && newOnes > 0 ? { ...s, label: `${s.label} · ${newOnes} new` } : s,
          )}
          value={scope}
          onChange={setScope}
        />
        <p className={styles.hint}>
          {scope === 'mine'
            ? 'Exercises you’ve logged, have in a routine or created. Search finds everyone’s.'
            : 'The whole group’s library. Friends’ new additions are tagged New for two weeks.'}
        </p>
        <input
          className={ui.input}
          type="search"
          placeholder="Search name or muscle"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {list.length === 0 && (
          <Empty>{q ? 'No exercises match.' : 'Nothing here yet — log a workout or add one.'}</Empty>
        )}
        <div className={ui.list}>
          {list.map((e) => {
            const personal = data.settings.some((s) => s.exercise_id === e.id)
            const isNew = isNewFromOthers(e, data.profile.id, today)
            const by = e.created_by && e.created_by !== data.profile.id ? names.get(e.created_by) : null
            return (
              <button key={e.id} type="button" className={ui.row} onClick={() => setEditing(e)}>
                <div className={styles.menuText}>
                  <span className={styles.menuTitle}>
                    {e.name}
                    {isNew && (
                      <>
                        {' '}
                        <span className={`${ui.chip} ${ui.chipLevel}`}>New</span>
                      </>
                    )}
                  </span>
                  <span className={ui.muted}>
                    {e.category} · {e.muscle_groups.join(', ') || 'no muscles set'}
                    {personal ? ' · personalized' : ''}
                    {e.video_url ? ' · ▶ video' : ''}
                    {!mine.has(e.id) && by ? ` · added by ${by}` : ''}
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

const DISMISSED_KEY = 'iron.duplicatesDismissed'
function readDismissed(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(DISMISSED_KEY) ?? '[]') as string[])
  } catch {
    return new Set()
  }
}

/** Admin: review likely duplicates, merge one into the other, or mark them as different lifts. */
function Duplicates({ data, onBack }: { data: AppData; onBack: () => void }) {
  const [dismissed, setDismissed] = useState(readDismissed)
  const pairs = findDuplicates(data.exercises, dismissed)
  const group = useGroupData()
  const merge = useApi(api.mergeExercises)
  // Everyone's logged uses, so you keep the one with the most history.
  const uses = useMemo(() => {
    const n = new Map<number, number>()
    for (const s of group.data?.sessions ?? [])
      for (const se of s.session_exercises) n.set(se.exercise_id, (n.get(se.exercise_id) ?? 0) + 1)
    return n
  }, [group.data])

  const dismiss = (key: string) => {
    const next = new Set(dismissed).add(key)
    localStorage.setItem(DISMISSED_KEY, JSON.stringify([...next]))
    setDismissed(next)
  }
  const keep = (into: LibraryExercise, from: LibraryExercise) => {
    if (
      confirm(
        `Merge “${from.name}” into “${into.name}”? Every logged set, routine slot and personal setting moves to “${into.name}”, for everyone. This can’t be undone.`,
      )
    )
      merge.mutate([from.id, into.id])
  }

  return (
    <div>
      <BackHeader title="Possible duplicates" onBack={onBack} />
      <p className={styles.hint}>
        Pick the one to keep. Merging moves all history onto it and hides the other. If they’re really different lifts,
        tap “Different lifts” and they won’t show here again (on this device).
      </p>
      {merge.error && (
        <p className={styles.error}>{(merge.error as { message?: string }).message ?? 'Merge failed.'}</p>
      )}
      {pairs.length === 0 && <Empty>No likely duplicates. Nice and tidy.</Empty>}
      <div className={ui.list}>
        {pairs.map((p) => (
          <div key={duplicateKey(p)} className={`${ui.card} ${styles.dupe}`}>
            <p className={ui.muted}>{REASON_LABEL[p.reason]}</p>
            {[
              [p.a, p.b],
              [p.b, p.a],
            ].map(([into, from]) => (
              <button
                key={into.id}
                type="button"
                className={ui.secondary}
                disabled={merge.isPending}
                onClick={() => keep(into, from)}
              >
                Keep “{into.name}” · {plural(uses.get(into.id) ?? 0, 'log')}
              </button>
            ))}
            <button type="button" className={styles.linkButton} onClick={() => dismiss(duplicateKey(p))}>
              Different lifts
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

function ExerciseEditor({
  data,
  index,
  exercise,
  onDone,
  onOpen,
}: {
  data: AppData
  index: AppIndex
  exercise: Exercise | null
  onDone: () => void
  /** Jump to an existing exercise (from the "looks like" warning). */
  onOpen: (e: Exercise) => void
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
  const [video, setVideo] = useState(exercise?.video_url ?? '')

  const [myTarget, setMyTarget] = useState<number | null>(mine?.target_reps ?? null)
  const [myIncrement, setMyIncrement] = useState<number | null>(mine?.weight_increment ?? null)
  const [myProgression, setMyProgression] = useState(mine?.progression ?? '')
  const [myCues, setMyCues] = useState(mine?.cues ?? '')
  const [myVideo, setMyVideo] = useState(mine?.video_url ?? '')
  // Catch duplicates before they're created: warn while the name looks like an existing one.
  const lookAlikes =
    canEditShared && name.trim() !== (exercise?.name ?? '') ? similarTo(name, data.exercises, exercise?.id) : []
  const badVideo = [video, myVideo].some((v) => v.trim() && !cleanVideoUrl(v))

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
        video_url: cleanVideoUrl(video),
      }
      let id = exercise?.id
      if (!id) id = await api.createExercise({ ...shared, created_by: me.id })
      else if (canEditShared) await api.updateExercise(id, shared)

      if (
        exercise &&
        (myTarget !== null || myIncrement !== null || myProgression || myCues.trim() || myVideo.trim() || mine)
      ) {
        await api.savePersonalSettings({
          profile_id: me.id,
          exercise_id: id,
          target_reps: myTarget,
          weight_increment: myIncrement,
          progression: myProgression || null,
          cues: myCues.trim() || null,
          video_url: cleanVideoUrl(myVideo),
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
          {lookAlikes.length > 0 && (
            <div className={styles.lookAlike} role="status">
              <p>Looks like {lookAlikes.length === 1 ? 'this one already exists' : 'these already exist'}:</p>
              {lookAlikes.map((e) => (
                <button key={e.id} type="button" className={ui.secondary} onClick={() => onOpen(e)}>
                  Use “{e.name}”
                </button>
              ))}
              <p className={ui.muted}>Different lift? Keep going and save.</p>
            </div>
          )}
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
          <VideoField label="Form video link" value={video} disabled={!canEditShared} onChange={setVideo} />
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
            <VideoField label="My form video (shown instead of the shared one)" value={myVideo} onChange={setMyVideo} />
          </div>
        </Section>
      )}

      <div className={styles.form}>
        <button type="button" className={ui.primary} disabled={!name.trim() || saving || badVideo} onClick={save}>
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

/** A link field for a form video, with a YouTube thumbnail preview when it's a YouTube link. */
function VideoField({
  label,
  value,
  disabled = false,
  onChange,
}: {
  label: string
  value: string
  disabled?: boolean
  onChange: (v: string) => void
}) {
  const url = cleanVideoUrl(value)
  const yt = youTubeId(url)
  return (
    <div className={styles.form}>
      <label className={ui.label}>
        {label}
        <input
          className={ui.input}
          type="url"
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          placeholder="Paste a YouTube, Instagram or TikTok link"
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
      {value.trim() && !url && <p className={styles.error}>That doesn’t look like a link.</p>}
      {url && (
        <a className={styles.videoPreview} href={url} target="_blank" rel="noopener noreferrer">
          {yt && <img src={`https://i.ytimg.com/vi/${yt}/mqdefault.jpg`} alt="" loading="lazy" />}
          <span>▶ Open video</span>
        </a>
      )}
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
