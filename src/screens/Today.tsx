import { useState } from 'react'
import type { AppData, AppIndex, Routine } from '../data/appData'
import { localDate } from '../domain/dates'
import { formatNumber } from '../domain/format'
import { nextRoutineId } from '../domain/rotation'
import { computeStreak } from '../domain/streak'
import { api, useApi } from '../data/mutations'
import { painNotes } from '../domain/pain'
import type { RehabTrack } from '../data/appData'
import { PainPicker } from '../ui/PainPicker'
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
  const notes = painNotes(
    data.painLogs.map((l) => ({ exerciseId: l.exercise_id, loggedOn: l.logged_on, rating: l.rating })),
    index.performedDates,
    index.name,
    index.weightsFor,
    today,
  )
  const dailyRehab = data.rehabTracks.filter((t) => t.integration === 'daily')

  const start = (routine: Routine | null) => startDraft(index, profileId, routine, lastBodyWeight, data.rehabTracks)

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

      {notes.map((n) => (
        <p key={n.key} className={styles.painNote}>
          <strong>{n.title}:</strong> {n.message}
        </p>
      ))}

      {dailyRehab.map((t) => (
        <DailyRehab key={t.id} data={data} track={t} today={today} />
      ))}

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

function DailyRehab({ data, track, today }: { data: AppData; track: RehabTrack; today: string }) {
  const log = useApi(api.logRehab)
  const [pain, setPain] = useState<number | null>(null)
  const step = track.steps[track.current_step]
  const done = data.rehabLogs.some((l) => l.track_id === track.id && l.logged_on === today)
  if (!step) return null

  return (
    <section className={styles.rehab}>
      <p className={styles.rehabKicker}>Daily rehab · {track.title}</p>
      <h3 className={styles.rehabName}>{step.name}</h3>
      <p className={styles.rehabRx}>{step.prescription}</p>
      {done ? (
        <p className={styles.rehabDone}>✓ Done for today</p>
      ) : (
        <>
          <PainPicker value={pain} onChange={setPain} />
          <button
            type="button"
            className={styles.rehabButton}
            disabled={log.isPending}
            onClick={() =>
              log.mutate([
                {
                  id: crypto.randomUUID(),
                  profile_id: data.profile.id,
                  track_id: track.id,
                  step_index: track.current_step,
                  logged_on: today,
                  completed: true,
                  pain,
                },
              ])
            }
          >
            Done
          </button>
        </>
      )}
    </section>
  )
}
