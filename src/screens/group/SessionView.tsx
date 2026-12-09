import { useEffect, useRef } from 'react'
import { PR_LABEL } from '../../domain/format'
import type { AppData, AppIndex } from '../../data/appData'
import { api, useApi } from '../../data/mutations'
import { draftExists, startDraft } from '../../workout/draft'
import type { GroupData, GroupSession } from '../../data/groupData'
import type { GroupInsights } from '../../data/groupInsights'
import { resolveExercise } from '../../domain/config'
import { formatSets } from '../../domain/format'
import { prTimeline } from '../../domain/prs'
import { BackHeader } from '../../ui/common'
import ui from '../../ui/common.module.css'
import { Comments } from './Comments'
import { Reactions } from './Reactions'
import styles from './group.module.css'

interface Props {
  session: GroupSession
  group: GroupData
  insights: GroupInsights
  data: AppData
  index: AppIndex
  onStartWorkout: () => void
  onBack: () => void
  onOpenProfile: (memberId: string) => void
  /** Opened from "Comment" in the reaction bubble. */
  scrollToComments?: boolean
}

/** Anyone's workout, read-only, with PR badges and the comment thread. */
export function SessionView({
  session,
  group,
  insights,
  data,
  index,
  onStartWorkout,
  onBack,
  onOpenProfile,
  scrollToComments,
}: Props) {
  const commentsRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (scrollToComments) commentsRef.current?.scrollIntoView({ block: 'start' })
  }, [scrollToComments])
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

      <Reactions group={group} sessionId={session.id} me={data.profile.id} full />
      <div className={ui.list} style={{ marginTop: 12 }}>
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
                    {PR_LABEL[p.kind]}
                  </span>
                ))}
              </div>
              <p>{formatSets(config, sets)}</p>
              {se.notes && <p className={ui.muted}>“{se.notes}”</p>}
            </article>
          )
        })}
      </div>

      <WorkoutActions
        session={session}
        owner={names.get(session.profile_id) ?? 'a friend'}
        isMine={session.profile_id === data.profile.id}
        data={data}
        index={index}
        onStartWorkout={onStartWorkout}
      />

      <div ref={commentsRef} style={{ scrollMarginTop: 80 }} />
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

function WorkoutActions({
  session,
  owner,
  isMine,
  data,
  index,
  onStartWorkout,
}: {
  session: GroupSession
  owner: string
  isMine: boolean
  data: AppData
  index: AppIndex
  onStartWorkout: () => void
}) {
  const copy = useApi(api.saveRoutine)
  const name = session.routine?.name ?? 'Workout'
  const items = session.session_exercises.map((se) => ({
    exercise_id: se.exercise_id,
    set_count: Math.max(1, se.sets.length),
    target_reps: null,
    superset_group: se.superset_group,
  }))
  const lastBodyWeight = data.bodyWeights[0]?.weight_lbs ?? null

  return (
    <div className={styles.workoutActions}>
      <button
        type="button"
        className={ui.primary}
        onClick={() => {
          if (draftExists() && !confirm('Replace your workout in progress?')) return
          startDraft(
            index,
            data.profile.id,
            {
              id: '',
              name: isMine ? name : `${name} (${owner}’s)`,
              notes: null,
              rotation_position: null,
              tags: [],
              routine_items: items.map((it, i) => ({ ...it, id: String(i), position: i + 1 })),
            },
            lastBodyWeight,
          )
          onStartWorkout()
        }}
      >
        Do this workout today
      </button>
      {!isMine && (
        <button
          type="button"
          className={ui.secondary}
          disabled={copy.isPending || copy.isSuccess}
          onClick={() => copy.mutate([{ name: `${name} (from ${owner})`, notes: null, items }])}
        >
          {copy.isSuccess ? 'Copied to your routines ✓' : 'Copy as a routine'}
        </button>
      )}
    </div>
  )
}
