import { useState } from 'react'
import type { AppData, AppIndex, Routine } from '../data/appData'
import { localDate } from '../domain/dates'
import { formatNumber } from '../domain/format'
import { nextRoutineId } from '../domain/rotation'
import { computeStreak } from '../domain/streak'
import { startDraft } from '../workout/draft'
import styles from './Today.module.css'

interface Props {
  profileId: string
  name: string
  data: AppData
  index: AppIndex
  pendingSync: number
}

export function Today({ profileId, name, data, index, pendingSync }: Props) {
  const [now] = useState(() => new Date())
  const today = localDate(now)
  const streak = computeStreak(
    data.sessions.map((s) => s.performed_on),
    today,
  )
  const nextId = nextRoutineId(
    data.routines,
    data.sessions.map((s) => s.routine_id),
  )
  const next = data.routines.find((r) => r.id === nextId) ?? null
  const others = data.routines.filter((r) => r.id !== nextId)
  const lastBodyWeight = data.bodyWeights[0]?.weight_lbs ?? null
  const trainedToday = data.sessions.some((s) => s.performed_on === today)

  const start = (routine: Routine | null) => startDraft(index, profileId, routine, lastBodyWeight)

  const dateLabel = now.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })

  return (
    <div className={styles.today}>
      <p className={styles.date}>{dateLabel}</p>
      <h2 className={styles.hello}>{trainedToday ? `Nice work, ${name}.` : `Let's train, ${name}.`}</h2>

      <div className={styles.streak}>
        <div>
          <span className={styles.big}>{streak.current}</span>
          <span className={styles.label}>week streak</span>
        </div>
        <div>
          <span className={styles.big}>
            {streak.thisWeek}
            <small>/2</small>
          </span>
          <span className={styles.label}>this week</span>
        </div>
        <div>
          <span className={styles.big}>{lastBodyWeight !== null ? formatNumber(lastBodyWeight) : '—'}</span>
          <span className={styles.label}>body wt</span>
        </div>
      </div>
      {streak.atRisk && <p className={styles.risk}>Train today to keep your streak alive.</p>}
      {pendingSync > 0 && (
        <p className={styles.pending}>
          {pendingSync} workout{pendingSync > 1 ? 's' : ''} saved on this phone, waiting to sync.
        </p>
      )}

      {next && (
        <section className={styles.next}>
          <p className={styles.kicker}>Up next</p>
          <h3 className={styles.routineName}>{next.name}</h3>
          <ol className={styles.preview}>
            {next.routine_items.map((item) => (
              <li key={item.id}>
                <span>{index.exercisesById.get(item.exercise_id)?.name}</span>
                <span className={styles.sets}>{item.set_count}×</span>
              </li>
            ))}
          </ol>
          <button type="button" className={styles.start} onClick={() => start(next)}>
            Start workout
          </button>
        </section>
      )}

      <section>
        <p className={styles.kicker}>{next ? 'Or pick another' : 'Pick a routine'}</p>
        <div className={styles.others}>
          {others.map((r) => (
            <button key={r.id} type="button" className={styles.other} onClick={() => start(r)}>
              <span className={styles.otherName}>{r.name}</span>
              <span className={styles.otherMeta}>{r.routine_items.length} exercises</span>
            </button>
          ))}
          <button type="button" className={styles.other} onClick={() => start(null)}>
            <span className={styles.otherName}>Empty workout</span>
            <span className={styles.otherMeta}>Add exercises as you go</span>
          </button>
        </div>
      </section>
    </div>
  )
}
