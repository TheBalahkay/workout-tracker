import { useMemo, useState } from 'react'
import type { AppData } from '../../data/appData'
import type { GroupData } from '../../data/groupData'
import { crewSessions, type Crew } from '../../domain/crews'
import { localDate } from '../../domain/dates'
import { bossRaid } from '../../domain/game'
import { groupGameData } from '../../data/groupGame'
import { ProgressBar, Section } from '../../ui/common'
import ui from '../../ui/common.module.css'
import styles from './group.module.css'

/** This week's co-op boss for one crew: every working set a member logs deals damage. */
export function BossRaid({
  group,
  data,
  crew,
  colorOf,
}: {
  group: GroupData
  data: AppData
  crew: Crew
  colorOf: Map<string, string>
}) {
  const [today] = useState(() => localDate())
  const raid = useMemo(() => {
    const game = groupGameData(group, data)
    return bossRaid(crewSessions(game.sessions, crew), today, game.bestWeight, crew.members.length)
  }, [group, data, crew, today])
  const names = new Map(group.profiles.map((p) => [p.id, p.display_name]))
  const remaining = Math.max(0, raid.hp - raid.damage)
  // Everyone's share stays visible, including members who haven't swung yet this week.
  const hits = crew.members
    .map((m) => [m.profileId, raid.byMember.get(m.profileId) ?? 0] as const)
    .sort((a, b) => b[1] - a[1] || (names.get(a[0]) ?? '').localeCompare(names.get(b[0]) ?? ''))

  return (
    <Section title="Weekly boss raid">
      <div className={`${ui.card} ${styles.raid} ${raid.defeated ? styles.raidWon : ''}`}>
        <div className={styles.raidHead}>
          <span className={styles.raidBoss}>
            {raid.boss}
            {raid.tier > 1 && <span className={styles.raidTier}> Lv. {raid.tier}</span>}
          </span>
          <span className={styles.raidHp}>{raid.defeated ? 'DEFEATED' : `${remaining} / ${raid.hp} HP`}</span>
        </div>
        <ProgressBar value={remaining / raid.hp} color={raid.defeated ? 'var(--accent)' : '#ef4444'} />
        <p className={ui.muted}>
          Every working set deals 1 damage (2 when every set on that lift hits target); cardio deals 1 per 5 minutes.
          Your workouts count in every crew you’re in. Resets Monday. When everyone active trains 2+ days in a week,
          next week’s boss levels up.
        </p>
        <div className={styles.raidHits} aria-label="Damage this week">
          {hits.map(([id, dmg]) => (
            <span key={id} className={dmg === 0 ? ui.muted : undefined}>
              <span className={styles.dot} style={{ background: colorOf.get(id) }} /> {names.get(id)}{' '}
              {dmg > 0 ? dmg : '–'}
            </span>
          ))}
        </div>
      </div>
    </Section>
  )
}
