import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { buildCharacter, useMyCharacter } from '../../data/character'
import { localDate } from '../../domain/dates'
import { isPublic } from '../../domain/achievements'
import { StatRadar } from '../../ui/StatRadar'
import { AchievementCatalog, AchievementSheet, Showcase } from '../../ui/Achievements'
import { TrackCard } from '../../ui/TrackCard'
import { TRACKS } from '../../domain/landmarks'
import { profileDisplay, type AppData } from '../../data/appData'
import { memberConfig, type GroupData } from '../../data/groupData'
import { memberSummary, type GroupInsights } from '../../data/groupInsights'
import { api, useApi, useShowcasePicks } from '../../data/mutations'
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
  const isMe = memberId === data.profile.id
  const mine = useMyCharacter(data)
  // Friends' characters use group-readable data only (no pain or recovery logs).
  const theirs = useMemo(() => {
    if (isMe) return null
    const configFor = memberConfig(group, new Map(data.exercises.map((e) => [e.id, e])))
    const p = group.profiles.find((x) => x.id === memberId)
    return buildCharacter({
      sessions: group.sessions.filter((s) => s.profile_id === memberId),
      exercises: data.exercises,
      sex: p?.sex === 'female' ? 'female' : 'male',
      bodyWeight: group.bodyWeights.find((b) => b.profile_id === memberId)?.weight_lbs ?? null,
      today,
      shieldWeeks: group.shields.filter((x) => x.profile_id === memberId).map((x) => x.week_start),
      configFor: (id) => configFor(memberId, id),
    })
  }, [group, data, memberId, today, isMe])
  const character = theirs ?? mine
  const picks = useShowcasePicks(data)
  const [badge, setBadge] = useState<string | null>(null)
  const [catalog, setCatalog] = useState(false)
  const copy = useApi(api.saveRoutine)
  const queryClient = useQueryClient()
  const [copyingSplit, setCopyingSplit] = useState(false)
  const [splitCopied, setSplitCopied] = useState(false)
  const exerciseName = new Map(data.exercises.map((e) => [e.id, e.name]))

  if (!profile) return <Empty>Profile not found.</Empty>

  const display = profileDisplay(isMe ? data.profile.preferences : profile.preferences)
  const publicEarned = character.achievements.filter((a) => a.tier > 0 && isPublic(a)).length
  const openBadge = character.achievements.find((a) => a.def.id === badge)
  if (catalog) {
    return (
      <AchievementCatalog
        states={character.achievements}
        picked={display.showcase}
        name={isMe ? undefined : profile.display_name}
        pick={isMe ? picks : undefined}
        onBack={() => setCatalog(false)}
      />
    )
  }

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
        {profile.bio && <p className={styles.bio}>{profile.bio}</p>}
        {isMe && !profile.bio && <p className={ui.muted}>Add a bio in More → Me → Edit profile.</p>}
        <Showcase
          states={character.achievements}
          picked={display.showcase}
          onOpen={(s) => setBadge(s.def.id)}
          empty={isMe ? 'Your first workout earns your first badge.' : undefined}
        />
        {(isMe || publicEarned > 0) && (
          <button type="button" className={ui.linkRow} onClick={() => setCatalog(true)}>
            {isMe ? 'Your achievements' : 'Achievements'} · {publicEarned} earned <span aria-hidden="true">›</span>
          </button>
        )}
        {(display.showStats || isMe) && (
          <>
            {isMe && !display.showStats && <p className={ui.muted}>Stat web — hidden from friends</p>}
            <StatRadar stats={character.stats} />
          </>
        )}
      </section>

      {(display.showTracks || isMe) &&
        TRACKS.map((t) => (
          <TrackCard
            key={t.id}
            track={t}
            sessions={group.sessions.filter((s) => s.profile_id === memberId)}
            exercises={data.exercises}
            achievements={character.achievements}
            onOpen={(s) => setBadge(s.def.id)}
            note={isMe && !display.showTracks ? 'hidden from friends' : undefined}
          />
        ))}
      {openBadge && (
        <AchievementSheet state={openBadge} onClose={() => setBadge(null)} pick={isMe ? picks : undefined} />
      )}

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
          {copy.isSuccess && <p className={styles.copied}>Copied to your routines (More → Routines & split).</p>}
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
