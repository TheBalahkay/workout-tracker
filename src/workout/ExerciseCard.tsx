import { useState } from 'react'
import { formatDuration, formatSets, goalHint } from '../domain/format'
import { nextGoal } from '../domain/progression'
import { beats, metricValue, type PastYou } from '../domain/compare'
import type { ExerciseConfig, ExerciseLog } from '../domain/types'
import { PainPicker } from '../ui/PainPicker'
import { Stepper } from '../ui/Stepper'
import { CardioSet, type CardioMetric } from './CardioSet'
import { newSetLike, type DraftExercise, type DraftSet } from './draft'
import styles from './ExerciseCard.module.css'

interface Props {
  exercise: DraftExercise
  config: ExerciseConfig
  last: ExerciseLog | null
  open: boolean
  onToggle: () => void
  onChange: (exercise: DraftExercise) => void
  onRemove: () => void
  /** Pattern note when pain has been logged on this exercise recently. */
  painWarning?: string
  /** Your own best on this lift from about a month ago. */
  pastYou?: PastYou
  /** Default measurement for cardio ('min') exercises. */
  cardioMetric?: CardioMetric | null
}

const parseDuration = (text: string) => {
  const parts = text.split(':').map((p) => Number.parseInt(p, 10))
  if (parts.some((p) => !Number.isFinite(p))) return null
  return parts.length === 2 ? parts[0] * 60 + parts[1] : parts[0]
}
const formatTime = (n: number | null) => (n ? formatDuration(n) : '')

const shortDate = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

const pastLabel = (p: PastYou) =>
  p.metric === 'e1rm'
    ? `e1RM ${Math.round(p.value)}`
    : p.metric === 'reps'
      ? `${p.value} reps`
      : formatDuration(p.value)

export function ExerciseCard({
  exercise,
  config,
  last,
  open,
  onToggle,
  onChange,
  onRemove,
  painWarning,
  pastYou,
  cardioMetric,
}: Props) {
  const [showNotes, setShowNotes] = useState(exercise.notes !== '')
  const [showPain, setShowPain] = useState(false)
  const goal = nextGoal(config, last)
  const doneCount = exercise.sets.filter((s) => s.done).length
  const timed = config.unit === 'sec'
  const weightStep =
    config.increment > 0 && config.progression === 'weight' ? config.increment : config.unit === 'kg' ? 2.5 : 5

  const setSet = (id: string, patch: Partial<DraftSet>) =>
    onChange({ ...exercise, sets: exercise.sets.map((s) => (s.id === id ? { ...s, ...patch } : s)) })

  const toggleDone = (set: DraftSet) => {
    const hasValue = set.reps !== null || set.weight !== null || set.durationSec !== null
    if (!set.done && !hasValue) return
    setSet(set.id, { done: !set.done })
  }

  const goalText = timed
    ? formatDuration(goal.durationSec)
    : [
        goal.weight !== null ? `${config.unit === 'bw' ? '+' : ''}${goal.weight}` : config.unit === 'bw' ? 'BW' : null,
        goal.reps !== null ? `${goal.reps} reps` : null,
      ]
        .filter(Boolean)
        .join(' × ')

  return (
    <article className={`${styles.card} ${doneCount === exercise.sets.length && doneCount > 0 ? styles.complete : ''}`}>
      <button type="button" className={styles.head} onClick={onToggle} aria-expanded={open}>
        <div className={styles.titleRow}>
          <h2 className={styles.name}>{config.name}</h2>
          <span className={styles.count}>
            {doneCount}/{exercise.sets.length}
            <span className={`${styles.chevron} ${open ? styles.chevronOpen : ''}`} aria-hidden="true">
              ›
            </span>
          </span>
        </div>
        <div className={styles.meta}>
          {!open && doneCount > 0 ? (
            <span className={styles.goal}>
              {formatSets(
                config,
                exercise.sets.filter((s) => s.done),
              )}
            </span>
          ) : (
            goalText && (
              <span className={`${styles.goal} ${goal.status === 'advance' ? styles.up : ''}`}>
                {goalHint(goal)}: {goalText}
              </span>
            )
          )}
          {last && <span className={styles.last}>Last {formatSets(config, last.sets)}</span>}
          {exercise.prExcludedReason && <span className={styles.last}>No PR · {exercise.prExcludedReason}</span>}
          {exercise.pain && <span className={styles.painBadge}>Pain {exercise.pain.rating}/10</span>}
          {pastYou &&
            (beats(
              pastYou.metric,
              metricValue(pastYou.metric, [{ sets: exercise.sets.filter((x) => x.done) }]),
              pastYou.value,
            ) ? (
              <span className={styles.pastBeat}>You beat last month’s you!</span>
            ) : (
              <span className={styles.last}>
                Past you ({shortDate(pastYou.date)}): {pastLabel(pastYou)} · beat last month’s you!
              </span>
            ))}
        </div>
      </button>
      {open && painWarning && <p className={styles.painWarning}>{painWarning}</p>}
      {open && (config.cues || config.videoUrl) && (
        <div className={styles.form}>
          {config.cues && <p className={styles.cues}>{config.cues}</p>}
          {config.videoUrl && (
            <a className={styles.video} href={config.videoUrl} target="_blank" rel="noopener noreferrer">
              ▶ Form video
            </a>
          )}
        </div>
      )}

      {open && (
        <>
          {config.unit === 'min' ? (
            <div className={styles.sets}>
              {exercise.sets.map((set) => (
                <CardioSet
                  key={set.id}
                  set={set}
                  defaultMetric={cardioMetric ?? 'mi'}
                  onChange={(patch) => setSet(set.id, patch)}
                  onToggleDone={() => toggleDone(set)}
                />
              ))}
            </div>
          ) : (
            <>
              <div className={`${styles.columns} ${timed ? styles.timed : ''}`} aria-hidden="true">
                <span />
                <span>{timed ? 'Time' : config.unit === 'bw' ? '+ lbs' : config.unit}</span>
                {!timed && <span>{config.unit === 'laps' ? 'Laps' : 'Reps'}</span>}
                <span />
              </div>

              <ol className={styles.sets}>
                {exercise.sets.map((set, i) => (
                  <li
                    key={set.id}
                    className={`${styles.set} ${timed ? styles.timed : ''} ${set.done ? styles.done : ''}`}
                  >
                    <span className={styles.setNo}>{i + 1}</span>
                    {timed ? (
                      <Stepper
                        label={`Set ${i + 1} time`}
                        value={set.durationSec}
                        step={5}
                        muted={!set.done}
                        placeholder="m:ss"
                        format={formatTime}
                        parse={parseDuration}
                        onChange={(durationSec) => setSet(set.id, { durationSec })}
                      />
                    ) : (
                      <>
                        <Stepper
                          label={`Set ${i + 1} weight`}
                          value={set.weight}
                          step={weightStep}
                          muted={!set.done}
                          placeholder={config.unit === 'bw' ? 'BW' : '—'}
                          onChange={(weight) => setSet(set.id, { weight })}
                        />
                        <Stepper
                          label={`Set ${i + 1} reps`}
                          value={set.reps}
                          step={1}
                          muted={!set.done}
                          onChange={(reps) => setSet(set.id, { reps })}
                        />
                      </>
                    )}
                    <button
                      type="button"
                      className={styles.check}
                      aria-pressed={set.done}
                      aria-label={set.done ? `Undo set ${i + 1}` : `Complete set ${i + 1}`}
                      onClick={() => toggleDone(set)}
                    >
                      ✓
                    </button>
                  </li>
                ))}
              </ol>
            </>
          )}

          {showNotes && (
            <textarea
              className={styles.notes}
              placeholder="Notes for this exercise…"
              rows={2}
              value={exercise.notes}
              onChange={(e) => onChange({ ...exercise, notes: e.target.value })}
            />
          )}

          {showPain && (
            <div className={styles.painPanel}>
              <p className={styles.painLabel}>How did it feel? (private — only you see this)</p>
              <PainPicker
                value={exercise.pain?.rating ?? null}
                onChange={(rating) =>
                  onChange({
                    ...exercise,
                    pain:
                      rating === null
                        ? null
                        : { id: exercise.pain?.id ?? crypto.randomUUID(), rating, note: exercise.pain?.note ?? '' },
                  })
                }
              />
              {exercise.pain && (
                <input
                  className={styles.notes}
                  placeholder="Where / what kind? (optional)"
                  value={exercise.pain.note}
                  onChange={(e) => onChange({ ...exercise, pain: { ...exercise.pain!, note: e.target.value } })}
                />
              )}
            </div>
          )}

          <footer className={styles.actions}>
            <button
              type="button"
              onClick={() => onChange({ ...exercise, sets: [...exercise.sets, newSetLike(exercise.sets.at(-1))] })}
            >
              + Set
            </button>
            <button
              type="button"
              disabled={exercise.sets.length <= 1}
              onClick={() => onChange({ ...exercise, sets: exercise.sets.slice(0, -1) })}
            >
              − Set
            </button>
            <button type="button" onClick={() => setShowNotes((v) => !v)}>
              Notes
            </button>
            <button type="button" onClick={() => setShowPain((v) => !v)}>
              Pain
            </button>
            <button
              type="button"
              className={styles.remove}
              onClick={() => (doneCount === 0 || confirm(`Remove ${config.name} and its logged sets?`)) && onRemove()}
            >
              Remove
            </button>
          </footer>
        </>
      )}
    </article>
  )
}
