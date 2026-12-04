import type { AppData } from '../../data/appData'
import type { GroupData, GroupSession } from '../../data/groupData'
import type { GroupInsights } from '../../data/groupInsights'
import { resolveExercise } from '../../domain/config'
import { formatSets } from '../../domain/format'
import { prTimeline } from '../../domain/prs'
import { BackHeader } from '../../ui/common'
import ui from '../../ui/common.module.css'
import { Comments } from './Comments'
import styles from './group.module.css'

const PR_TEXT = { weight: 'Weight PR', e1rm: 'e1RM PR', reps: 'Rep PR', time: 'Time PR' } as const

interface Props {
  session: GroupSession
  group: GroupData
  insights: GroupInsights
  data: AppData
  onBack: () => void
  onOpenProfile: (memberId: string) => void
}

/** Anyone's workout, read-only, with PR badges and the comment thread. */
export function SessionView({ session, group, insights, data, onBack, onOpenProfile }: Props) {
  const names = new Map(group.profiles.map((p) => [p.id, p.display_name]))
  const exercises = new Map(data.exercises.map((e) => [e.id, e]))
  const date = new Date(`${session.performed_on}T12:00:00`).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  })

  return (
    <div>
      <BackHeader title={session.routine?.name ?? 'Workout'} onBack={onBack} />
      <p className={styles.sessionMeta}>
        <button type="button" className={styles.nameLink} onClick={() => onOpenProfile(session.profile_id)}>
          {names.get(session.profile_id)}
        </button>{' '}
        · {date}
      </p>

      <div className={ui.list}>
        {session.session_exercises.map((se) => {
          const exercise = exercises.get(se.exercise_id)
          if (!exercise) return null
          const config = resolveExercise(exercise)
          const logs = insights.logs.get(se.exercise_id)?.get(session.profile_id) ?? []
          const prs = prTimeline(config, logs).find((t) => t.log.performedOn === session.performed_on)?.prs ?? []
          const sets = se.sets.map((x) => ({ reps: x.reps, weight: x.weight, durationSec: x.duration_sec }))
          return (
            <article key={se.id} className={ui.card}>
              <div className={styles.liftHead}>
                <h3 className={styles.liftTitle}>{exercise.name}</h3>
                {prs.map((p) => (
                  <span key={p.kind} className={`${ui.chip} ${ui.chipPr}`}>
                    {PR_TEXT[p.kind]}
                  </span>
                ))}
              </div>
              <p>{formatSets(config, sets)}</p>
              {se.notes && <p className={ui.muted}>“{se.notes}”</p>}
            </article>
          )
        })}
      </div>

      <Comments
        sessionId={session.id}
        sessionOwnerId={session.profile_id}
        comments={group.comments.filter((c) => c.session_id === session.id)}
        me={data.profile.id}
        names={names}
        lifts={session.session_exercises.map((se) => ({ id: se.id, name: exercises.get(se.exercise_id)?.name ?? '?' }))}
      />
    </div>
  )
}
