import { useMemo, useState } from 'react'
import type { AppData } from '../../data/appData'
import type { GroupData } from '../../data/groupData'
import { hitTarget } from '../../data/insights'
import { api, useApi } from '../../data/mutations'
import { resolveExercise } from '../../domain/config'
import { localDate } from '../../domain/dates'
import { bossRaid, type RaidSession } from '../../domain/game'
import type { Unit } from '../../domain/types'
import { ProgressBar, Section } from '../../ui/common'
import ui from '../../ui/common.module.css'
import styles from './group.module.css'

/** This week's co-op boss: every working set anyone logs deals damage. */
export function BossRaid({ group, data, colorOf }: { group: GroupData; data: AppData; colorOf: Map<string, string> }) {
  const [today] = useState(() => localDate())
  const raid = useMemo(() => {
    const exercises = new Map(data.exercises.map((e) => [e.id, e]))
    const best = new Map<string, number>()
    const sessions: RaidSession[] = group.sessions.map((s) => ({
      memberId: s.profile_id,
      performedOn: s.performed_on,
      logs: s.session_exercises.flatMap((se) => {
        const exercise = exercises.get(se.exercise_id)
        if (!exercise) return []
        const sets = se.sets.map((x) => ({ reps: x.reps, weight: x.weight, durationSec: x.duration_sec }))
        const key = `${s.profile_id}|${se.exercise_id}`
        best.set(key, Math.max(best.get(key) ?? 0, ...sets.map((x) => x.weight ?? 0)))
        return [
          {
            performedOn: s.performed_on,
            exerciseId: se.exercise_id,
            unit: exercise.unit as Unit,
            sets,
            hitTarget: hitTarget(resolveExercise(exercise), sets),
          },
        ]
      }),
    }))
    return bossRaid(sessions, today, (m, e) => best.get(`${m}|${e}`) ?? 0)
  }, [group, data, today])
  const names = new Map(group.profiles.map((p) => [p.id, p.display_name]))
  const remaining = Math.max(0, raid.hp - raid.damage)

  return (
    <Section title="Weekly boss raid">
      <div className={`${ui.card} ${styles.raid} ${raid.defeated ? styles.raidWon : ''}`}>
        <div className={styles.raidHead}>
          <span className={styles.raidBoss}>{raid.boss}</span>
          <span className={styles.raidHp}>{raid.defeated ? 'DEFEATED' : `${remaining} / ${raid.hp} HP`}</span>
        </div>
        <ProgressBar value={remaining / raid.hp} color={raid.defeated ? 'var(--accent)' : '#ef4444'} />
        <p className={ui.muted}>
          Every working set this week deals 1 damage — 2 when every set on that lift hits its target. Resets Monday.
        </p>
        {raid.byMember.size > 0 && (
          <div className={styles.raidHits}>
            {[...raid.byMember]
              .sort((a, b) => b[1] - a[1])
              .map(([id, dmg]) => (
                <span key={id}>
                  <span className={styles.dot} style={{ background: colorOf.get(id) }} /> {names.get(id)} {dmg}
                </span>
              ))}
          </div>
        )}
      </div>
    </Section>
  )
}

/** Pick a friend whose best lifts show up as a "ghost" to beat during your workouts. */
export function RivalPicker({ group, data }: { group: GroupData; data: AppData }) {
  const save = useApi(api.updateProfile)
  const prefs = (data.profile.preferences ?? {}) as { rival?: string }
  const friends = group.profiles.filter((p) => p.id !== data.profile.id)
  if (!friends.length) return null
  return (
    <Section title="Ghost rival">
      <select
        className={ui.select}
        value={prefs.rival ?? ''}
        onChange={(e) =>
          save.mutate([data.profile.id, { preferences: { ...prefs, rival: e.target.value || undefined } }])
        }
        aria-label="Ghost rival"
      >
        <option value="">No rival</option>
        {friends.map((f) => (
          <option key={f.id} value={f.id}>
            Race {f.display_name}
          </option>
        ))}
      </select>
      <p className={ui.muted}>Their best on each lift shows during your workout. Beat it and the card says so.</p>
    </Section>
  )
}
