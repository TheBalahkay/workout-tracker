import { useMemo } from 'react'
import { landmarkId, type AchievementState } from '../domain/achievements'
import {
  exerciseLookup,
  formatAmount,
  trackProgress,
  trackTotal,
  type ActivityTrack,
  type TrackExercise,
} from '../domain/landmarks'
import type { Session } from '../data/appData'
import { ProgressBar } from './common'
import styles from './TrackCard.module.css'

/** Lifetime total on an activity track as real landmarks. Hidden until anything is logged. */
export function TrackCard({
  track,
  sessions,
  exercises,
  achievements,
  onOpen,
  note,
}: {
  track: ActivityTrack
  sessions: Pick<Session, 'session_exercises'>[]
  exercises: (TrackExercise & { id: number })[]
  achievements: AchievementState[]
  onOpen: (s: AchievementState) => void
  note?: string
}) {
  const total = useMemo(() => trackTotal(track, sessions, exerciseLookup(exercises)), [track, sessions, exercises])
  if (total <= 0) return null
  const p = trackProgress(track, total)
  const stateFor = (id: string) => achievements.find((a) => a.def.id === id)
  return (
    <section className={styles.card}>
      <p className={styles.kicker}>
        {track.name}
        {note && <span className={styles.note}> · {note}</span>}
      </p>
      <p className={styles.total}>
        {formatAmount(track, total)} <span>{track.unit} all time</span>
      </p>
      <ProgressBar value={p.next.progress} />
      <p className={styles.next}>
        {formatAmount(track, p.next.remaining, 'up')} {track.unit} {track.toward}{' '}
        <strong>{p.next.landmark.name}</strong> <span>({p.next.landmark.note})</span>
      </p>
      {p.conquered.length > 0 && (
        <div className={styles.chips}>
          {p.conquered.map(({ landmark, times }) => {
            const state = stateFor(landmarkId(track, landmark))
            return (
              <button key={landmark.id} type="button" disabled={!state} onClick={() => state && onOpen(state)}>
                {landmark.name}
                {times > 1 ? ` ×${times}` : ''}
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}
