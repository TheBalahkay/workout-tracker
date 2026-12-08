import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { buildCharacter } from '../../data/character'
import { localDate } from '../../domain/dates'
import { StatRadar, TitleChips } from '../../ui/StatRadar'
import { LandmarkClimbs } from '../../ui/LandmarkClimbs'
import { totalSteps } from '../../domain/landmarks'
import type { AppData } from '../../data/appData'
import type { GroupData } from '../../data/groupData'
import { memberSummary, type GroupInsights } from '../../data/groupInsights'
import { api, useApi } from '../../data/mutations'
import { formatNumber, plural } from '../../domain/format'
import { BackHeader, Empty, ProgressBar, RankChip, RoutineTags, Section } from '../../ui/common'
import ui from '../../ui/common.module.css'
import styles from './group.module.css'

interface Props {
  memberId: string
  group: GroupData
  insights: GroupInsights
  data: AppData
  onBack: () => void
  onOpenSession: (sessionId: string) => void
}

export function ProfilePage({ memberId, group, insights, data, onBack, onOpenSession }: Props) {
  const profile = group.profiles.find((p) => p.id === memberId)
  const member = insights.members.find((m) => m.id === memberId)
  const summary = useMemo(() => memberSummary(group, data, memberId), [group, data, memberId])
  const [today] = useState(() => localDate())
  const character = useMemo(() => {
    const p = group.profiles.find((x) => x.id === memberId)
    return buildCharacter({
      sessions: group.sessions.filter((s) => s.profile_id === memberId),
      exercises: data.exercises,
      sex: p?.sex === 'female' ? 'female' : 'male',
      bodyWeight: group.bodyWeights.find((b) => b.profile_id === memberId)?.weight_lbs ?? null,
      today,
      shieldWeeks: group.shields.filter((x) => x.profile_id === memberId).map((x) => x.week_start),
    })
  }, [group, data, memberId, today])
  const copy = useApi(api.saveRoutine)
  const queryClient = useQueryClient()
  const [copyingSplit, setCopyingSplit] = useState(false)
  const [splitCopied, setSplitCopied] = useState(false)
  const exerciseName = new Map(data.exercises.map((e) => [e.id, e.name]))
  const isMe = memberId === data.profile.id

  if (!profile) return <Empty>Profile not found.</Empty>

  const routines = group.routines.filter((r) => r.owner_id === memberId)
  const split = routines
    .filter((r) => r.rotation_position !== null)
    .sort((a, b) => a.rotation_position! - b.rotation_position!)
  const showSplit = profile.show_split || isMe
  const recent = insights.feed.filter((f) => f.session.profile_id === memberId).slice(0, 8)
  const commentCount = (id: string) => group.comments.filter((c) => c.session_id === id).length

  return (
    <div>
      <BackHeader title={profile.display_name} onBack={onBack} />

      <section className={styles.profileCard}>
        <div className={styles.profileTop}>
          <div>
            <p className={styles.levelKicker}>Level</p>
            <p className={styles.levelBig}>{summary.level.level}</p>
          </div>
          <div className={styles.profileStats}>
            <span>
              <strong>{summary.workouts}</strong> workouts
            </span>
            <span>
              <strong>{summary.prs}</strong> PRs
            </span>
            <span>
              <strong>{member?.streak.current ?? 0}</strong> week streak
            </span>
          </div>
        </div>
        <ProgressBar value={summary.level.progress} />
        <StatRadar stats={character.stats} />
        <TitleChips titles={character.titles} />
        {profile.bio && <p className={styles.bio}>{profile.bio}</p>}
        {isMe && !profile.bio && <p className={ui.muted}>Add a bio in More → Profile.</p>}
      </section>

      <LandmarkClimbs steps={totalSteps(group.sessions.filter((s) => s.profile_id === memberId))} />

      {showSplit && (
        <Section title={isMe && !profile.show_split ? 'Current split (hidden from friends)' : 'Current split'}>
          {split.length === 0 && <Empty>No split set up yet.</Empty>}
          {!isMe && split.length > 0 && (
            <button
              type="button"
              className={ui.primary}
              style={{ width: '100%', marginBottom: 10 }}
              disabled={copyingSplit || splitCopied}
              onClick={async () => {
                if (
                  !confirm(
                    `Copy ${profile.display_name}’s ${split.length}-day split and make it your split? Your current routines are kept.`,
                  )
                )
                  return
                setCopyingSplit(true)
                try {
                  const ids: string[] = []
                  for (const r of split) {
                    ids.push(
                      await api.saveRoutine({
                        name: `${r.name} (from ${profile.display_name})`,
                        notes: r.notes,
                        tags: r.tags,
                        forked_from: r.id,
                        items: r.routine_items.map(({ exercise_id, set_count, target_reps, superset_group }) => ({
                          exercise_id,
                          set_count,
                          target_reps,
                          superset_group,
                        })),
                      }),
                    )
                  }
                  await api.setRotation(ids)
                  await queryClient.invalidateQueries({ queryKey: ['appData'] })
                  setSplitCopied(true)
                } catch {
                  alert('Couldn’t copy the split — try again.')
                }
                setCopyingSplit(false)
              }}
            >
              {splitCopied ? 'Split copied — it’s now yours ✓' : copyingSplit ? 'Copying…' : 'Copy whole split'}
            </button>
          )}
          <ol className={styles.splitList}>
            {split.map((r, i) => (
              <li key={r.id} className={styles.splitItem}>
                <span className={styles.splitLetter}>{String.fromCharCode(65 + i)}</span>
                <div className={styles.feedBody}>
                  <p>
                    <strong>{r.name}</strong> <RoutineTags tags={r.tags} />
                  </p>
                  <p className={ui.muted}>
                    {r.routine_items.map((it) => `${exerciseName.get(it.exercise_id)} ${it.set_count}×`).join(' · ')}
                  </p>
                </div>
                {!isMe && (
                  <button
                    type="button"
                    className={ui.secondary}
                    disabled={copy.isPending}
                    onClick={() =>
                      copy.mutate([
                        {
                          name: `${r.name} (from ${profile.display_name})`,
                          notes: r.notes,
                          tags: r.tags,
                          forked_from: r.id,
                          items: r.routine_items.map(({ exercise_id, set_count, target_reps, superset_group }) => ({
                            exercise_id,
                            set_count,
                            target_reps,
                            superset_group,
                          })),
                        },
                      ])
                    }
                  >
                    Copy
                  </button>
                )}
              </li>
            ))}
          </ol>
          {copy.isSuccess && <p className={styles.copied}>Copied to your routines (More → Routines).</p>}
        </Section>
      )}

      <Section title="Best lifts">
        {summary.topLifts.length === 0 && <Empty>No weighted lifts logged yet.</Empty>}
        <div className={ui.list}>
          {summary.topLifts.map((l) => (
            <div key={l.exerciseId} className={styles.liftRow}>
              <span className={styles.memberName}>{l.name}</span>
              {l.standing ? (
                <RankChip level={l.standing.level} label={l.standing.label} />
              ) : (
                <span className={ui.muted}>Unranked</span>
              )}
              <span className={styles.liftScore}>{formatNumber(Math.round(l.e1rm))}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Last 30 days">
        {recent.length === 0 && <Empty>No workouts in the last 30 days.</Empty>}
        <div className={ui.list}>
          {recent.map(({ session, prCount }) => (
            <button
              key={session.id}
              type="button"
              className={styles.feedItem}
              onClick={() => onOpenSession(session.id)}
            >
              <div className={styles.feedBody}>
                <p>
                  <strong>{session.routine?.name ?? 'Workout'}</strong>
                </p>
                <p className={ui.muted}>
                  {session.performed_on} · {plural(session.session_exercises.length, 'exercise')}
                  {commentCount(session.id) > 0 && ` · ${plural(commentCount(session.id), 'comment')}`}
                </p>
              </div>
              {prCount > 0 && <span className={`${ui.chip} ${ui.chipPr}`}>{prCount} PR</span>}
            </button>
          ))}
        </div>
      </Section>
    </div>
  )
}
