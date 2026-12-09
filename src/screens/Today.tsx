import { useState } from 'react'
import type { AppData, AppIndex, Routine } from '../data/appData'
import { localDate, weekStart } from '../domain/dates'
import { canUseShield, SHIELD_RULES } from '../domain/game'
import { useGroupData } from '../data/groupData'
import { formatNumber } from '../domain/format'
import { nextRoutineId } from '../domain/rotation'
import { computeStreak } from '../domain/streak'
import { api, useApi } from '../data/mutations'
import { painNotes, type PainNote } from '../domain/pain'
import type { MuscleId } from '../domain/muscles'
import { AREA_FOR_MUSCLE, BODY_AREAS, REHAB_TEMPLATES } from '../domain/rehab'
import { RecoveryPathPicker } from './more/Recovery'
import type { RehabTrack } from '../data/appData'
import { PainPicker } from '../ui/PainPicker'
import { RehabActions } from '../ui/RehabActions'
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
  const group = useGroupData()
  const myShields = (group.data?.shields ?? []).filter((x) => x.profile_id === profileId).map((x) => x.week_start)
  const streak = computeStreak(
    data.sessions.map((s) => s.performed_on),
    today,
    myShields,
  )
  const thisWeek = weekStart(today)
  const rehabDays = new Set(
    data.rehabLogs.filter((l) => l.completed && l.logged_on >= thisWeek).map((l) => l.logged_on),
  ).size
  const shieldable = streak.needed > 0 && !myShields.includes(thisWeek) && canUseShield(rehabDays, myShields, thisWeek)
  const shield = useApi(api.addShield)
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
      {streak.atRisk && !shieldable && <p className={styles.risk}>Train today to keep your streak alive.</p>}
      {myShields.includes(thisWeek) && (
        <p className={styles.pending}>Recovery shield active this week — your streak is safe.</p>
      )}
      {shieldable && (
        <div className={styles.painNote}>
          <p>
            Recovering this week? You’ve done recovery work on {rehabDays} days, so you can use a{' '}
            <strong>recovery shield</strong>: this week won’t break your streak (max {SHIELD_RULES.maxPer8Weeks} every 8
            weeks).
          </p>
          <button
            type="button"
            className={styles.suggestButton}
            disabled={shield.isPending}
            onClick={() => shield.mutate([profileId, thisWeek])}
          >
            Use a recovery shield
          </button>
        </div>
      )}
      {pendingSync > 0 && (
        <p className={styles.pending}>
          {pendingSync} workout{pendingSync > 1 ? 's' : ''} saved on this phone, waiting to sync.
        </p>
      )}

      {notes.map((n) => (
        <PainNoteCard key={n.key} note={n} data={data} index={index} />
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
  const update = useApi(api.updateRehabTrack)
  const [pain, setPain] = useState<number | null>(null)
  const step = track.steps[track.current_step]
  const done = data.rehabLogs.some((l) => l.track_id === track.id && l.logged_on === today)
  if (!step) return null

  return (
    <section className={styles.rehab}>
      <p className={styles.rehabKicker}>Daily recovery · {track.title}</p>
      <h3 className={styles.rehabName}>{step.name}</h3>
      <p className={styles.rehabRx}>{step.prescription}</p>
      {done ? (
        <p className={styles.rehabDone}>✓ Done for today</p>
      ) : (
        <>
          <PainPicker value={pain} onChange={setPain} />
          <RehabActions
            disabled={log.isPending || update.isPending}
            canUp={track.current_step < track.steps.length - 1}
            canDown={track.current_step > 0}
            onAction={(action) =>
              log.mutate(
                [
                  {
                    id: crypto.randomUUID(),
                    profile_id: data.profile.id,
                    track_id: track.id,
                    step_index: track.current_step,
                    logged_on: today,
                    completed: action !== 'down',
                    pain,
                    note: action === 'down' ? 'Flare-up' : null,
                  },
                ],
                {
                  onSuccess: () => {
                    if (action !== 'stay')
                      update.mutate([track.id, { current_step: track.current_step + (action === 'up' ? 1 : -1) }])
                  },
                },
              )
            }
          />
        </>
      )}
    </section>
  )
}

const DISMISS_KEY = 'iron.dismissedPathSuggestions.v1'

function PainNoteCard({ note, data, index }: { note: PainNote; data: AppData; index: AppIndex }) {
  const [dismissed, setDismissed] = useState<string[]>(() => JSON.parse(localStorage.getItem(DISMISS_KEY) ?? '[]'))
  const [open, setOpen] = useState(false)
  const muscle =
    note.muscle ??
    (note.exerciseId !== undefined
      ? (Object.entries(index.weightsFor(note.exerciseId)).sort((a, b) => b[1] - a[1])[0]?.[0] as MuscleId | undefined)
      : undefined)
  const area = muscle ? AREA_FOR_MUSCLE[muscle] : undefined
  const hasPath = area && REHAB_TEMPLATES.some((t) => t.bodyArea === area)
  const alreadyActive = data.rehabTracks.some((t) => t.body_area === area)
  const showSuggestion = hasPath && !alreadyActive && !dismissed.includes(note.key)
  const areaName = BODY_AREAS.find((a) => a.id === area)?.label.toLowerCase()

  return (
    <div className={styles.painNote}>
      <p>
        <strong>{note.title}:</strong> {note.message}
      </p>
      {showSuggestion && !open && (
        <div className={styles.suggestRow}>
          <button type="button" className={styles.suggestButton} onClick={() => setOpen(true)}>
            Try a {areaName} recovery path
          </button>
          <button
            type="button"
            className={styles.dismiss}
            onClick={() => {
              const next = [...dismissed, note.key]
              localStorage.setItem(DISMISS_KEY, JSON.stringify(next))
              setDismissed(next)
            }}
          >
            Not now
          </button>
        </div>
      )}
      {showSuggestion && open && area && (
        <RecoveryPathPicker data={data} only={area} onStarted={() => setOpen(false)} />
      )}
    </div>
  )
}
