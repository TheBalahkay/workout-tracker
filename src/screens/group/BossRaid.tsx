import { useMemo, useState } from 'react'
import type { AppData } from '../../data/appData'
import type { GroupData } from '../../data/groupData'
import { localDate } from '../../domain/dates'
import { bossRaid } from '../../domain/game'
import { groupGameData } from '../../data/groupGame'
import { ProgressBar, Section } from '../../ui/common'
import ui from '../../ui/common.module.css'
import styles from './group.module.css'

/** This week's co-op boss: every working set anyone logs deals damage. */
export function BossRaid({ group, data, colorOf }: { group: GroupData; data: AppData; colorOf: Map<string, string> }) {
  const [today] = useState(() => localDate())
  const raid = useMemo(() => {
    const game = groupGameData(group, data)
    return bossRaid(game.sessions, today, game.bestWeight)
  }, [group, data, today])
  const names = new Map(group.profiles.map((p) => [p.id, p.display_name]))
  const remaining = Math.max(0, raid.hp - raid.damage)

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
          Resets Monday. When everyone trains 2+ days in a week, next week’s boss levels up.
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
