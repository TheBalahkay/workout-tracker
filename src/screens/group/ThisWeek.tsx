import { useMemo, useState } from 'react'
import type { AppData } from '../../data/appData'
import type { GroupData } from '../../data/groupData'
import { groupGameData } from '../../data/groupGame'
import { crewSessions, type Crew } from '../../domain/crews'
import { addDays, localDate, weekStart } from '../../domain/dates'
import { superlatives, weekSeries } from '../../domain/game'
import { Empty, Section, Segmented } from '../../ui/common'
import ui from '../../ui/common.module.css'
import { LineChart } from '../../ui/LineChart'
import styles from './group.module.css'

const METRICS = [
  { id: 'sets', label: 'Working sets' },
  { id: 'damage', label: 'Boss damage' },
] as const
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** The crew on one Mon–Sun chart regardless of split, plus this week's awards. */
export function ThisWeek({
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
  const [metric, setMetric] = useState<'sets' | 'damage'>('sets')
  const [today] = useState(() => localDate())
  const week = weekStart(today)
  const game = useMemo(() => {
    const all = groupGameData(group, data)
    return { ...all, sessions: crewSessions(all.sessions, crew) }
  }, [group, data, crew])
  const series = useMemo(() => weekSeries(game.sessions, week, metric, game.bestWeight), [game, week, metric])
  const awards = useMemo(() => superlatives(game.sessions, week, game.bestWeight), [game, week])
  const names = new Map(group.profiles.map((p) => [p.id, p.display_name]))
  const todayIndex = Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${week}T12:00:00Z`)) / 86_400_000)

  return (
    <>
      <Section title={`This week · ${DAYS[0]} ${week.slice(5)} – ${DAYS[6]} ${addDays(week, 6).slice(5)}`}>
        <Segmented options={METRICS} value={metric} onChange={setMetric} />
        {series.size === 0 ? (
          <Empty>Nobody has trained yet this week. Go set the pace.</Empty>
        ) : (
          <div className={ui.card}>
            <LineChart
              labels={DAYS}
              series={[...series].map(([id, values]) => ({
                label: names.get(id) ?? '?',
                color: colorOf.get(id) ?? 'var(--accent)',
                data: values.map((v, i) => (i <= todayIndex ? v : null)),
              }))}
              height={200}
            />
          </div>
        )}
      </Section>

      <Section title="This week’s awards">
        {awards.length === 0 ? (
          <Empty>Awards unlock as the crew trains this week.</Empty>
        ) : (
          <div className={styles.awards}>
            {awards.map((a) => (
              <div key={a.id} className={styles.award}>
                <span className={styles.awardTitle}>{a.title}</span>
                <strong>{names.get(a.memberId)}</strong>
                <span className={ui.muted}>{a.detail}</span>
              </div>
            ))}
          </div>
        )}
      </Section>
    </>
  )
}
