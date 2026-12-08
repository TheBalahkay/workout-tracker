import { useState } from 'react'
import { Stepper } from '../ui/Stepper'
import type { DraftSet } from './draft'
import styles from './ExerciseCard.module.css'

export type CardioMetric = 'steps' | 'floors' | 'mi' | 'km' | 'm' | 'calories'

const METERS = { mi: 1609.344, km: 1000, m: 1 } as const
const GROUPS: Record<CardioMetric, CardioMetric[]> = {
  steps: ['steps', 'floors'],
  floors: ['steps', 'floors'],
  mi: ['mi', 'km', 'm'],
  km: ['mi', 'km', 'm'],
  m: ['mi', 'km', 'm'],
  calories: ['calories'],
}
const STEP: Record<CardioMetric, number> = { steps: 50, floors: 1, mi: 0.1, km: 0.1, m: 50, calories: 10 }

function read(set: DraftSet, metric: CardioMetric): number | null {
  if (metric === 'steps') return set.steps ?? null
  if (metric === 'floors') return set.floors ?? null
  if (metric === 'calories') return set.calories ?? null
  return set.distanceM ? Math.round((set.distanceM / METERS[metric]) * 100) / 100 : null
}

function write(metric: CardioMetric, value: number | null): Partial<DraftSet> {
  if (metric === 'steps') return { steps: value }
  if (metric === 'floors') return { floors: value }
  if (metric === 'calories') return { calories: value }
  return { distanceM: value === null ? null : Math.round(value * METERS[metric] * 10) / 10 }
}

/** One cardio entry: minutes, the exercise's measurement (switchable), and optional calories / heart rate. */
export function CardioSet({
  set,
  defaultMetric,
  onChange,
  onToggleDone,
}: {
  set: DraftSet
  defaultMetric: CardioMetric
  onChange: (patch: Partial<DraftSet>) => void
  onToggleDone: () => void
}) {
  const initial = set.floors && !set.steps && defaultMetric === 'steps' ? 'floors' : defaultMetric
  const [metric, setMetric] = useState<CardioMetric>(initial)
  const [more, setMore] = useState(!!(set.calories || set.avgHr))

  return (
    <div className={styles.cardio}>
      <div className={styles.cardioRow}>
        <label className={styles.cardioField}>
          <span>Minutes</span>
          <Stepper
            label="Minutes"
            value={set.durationSec ? Math.round((set.durationSec / 60) * 10) / 10 : null}
            step={1}
            muted={!set.done}
            onChange={(min) => onChange({ durationSec: min === null ? null : Math.round(min * 60) })}
          />
        </label>
        {metric !== 'calories' && (
          <label className={styles.cardioField}>
            <span className={styles.metricToggle}>
              {GROUPS[metric].map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={m === metric}
                  onClick={(e) => {
                    e.preventDefault()
                    setMetric(m)
                  }}
                >
                  {m}
                </button>
              ))}
            </span>
            <Stepper
              label={metric}
              value={read(set, metric)}
              step={STEP[metric]}
              muted={!set.done}
              placeholder="optional"
              onChange={(v) => onChange(write(metric, v))}
            />
          </label>
        )}
        <button
          type="button"
          className={styles.check}
          aria-pressed={set.done}
          aria-label={set.done ? 'Undo' : 'Complete'}
          onClick={onToggleDone}
        >
          ✓
        </button>
      </div>
      {more ? (
        <div className={styles.cardioRow}>
          <label className={styles.cardioField}>
            <span>Calories</span>
            <Stepper
              label="Calories"
              value={set.calories ?? null}
              step={10}
              placeholder="optional"
              onChange={(calories) => onChange({ calories })}
            />
          </label>
          <label className={styles.cardioField}>
            <span>Avg HR</span>
            <Stepper
              label="Average heart rate"
              value={set.avgHr ?? null}
              step={1}
              placeholder="optional"
              onChange={(avgHr) => onChange({ avgHr })}
            />
          </label>
        </div>
      ) : (
        <button type="button" className={styles.moreLink} onClick={() => setMore(true)}>
          + Calories / heart rate
        </button>
      )}
    </div>
  )
}
