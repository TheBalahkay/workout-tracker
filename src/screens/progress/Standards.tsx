import type { AppData, AppIndex } from '../../data/appData'
import type { Insights } from '../../data/insights'
import { api, useApi } from '../../data/mutations'
import { formatNumber } from '../../domain/format'
import { LEVELS, standardExercises, standingFor, type Sex } from '../../domain/standards'
import { Empty, ProgressBar, RankChip, Section, Segmented } from '../../ui/common'
import { rankColor } from '../../ui/constants'
import ui from '../../ui/common.module.css'
import styles from './progress.module.css'

const SEXES = [
  { id: 'male', label: 'Male' },
  { id: 'female', label: 'Female' },
] as const

interface Props {
  data: AppData
  index: AppIndex
  insights: Insights
  onOpen: (exerciseId: number) => void
}

const titleCase = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase())

export function Standards({ data, index, insights, onOpen }: Props) {
  const save = useApi(api.updateProfile)
  const bw = insights.bodyWeight

  return (
    <>
      <Segmented
        options={SEXES}
        value={insights.sex}
        onChange={(sex: Sex) => save.mutate([data.profile.id, { sex }])}
      />
      <p className={styles.hint}>
        Your best estimated 1RM (Epley) compared with body-weight-relative standards (ExRx / Symmetric Strength).
        {bw ? ` Using your latest body weight: ${formatNumber(bw)} lbs.` : ''}
      </p>

      {!bw && <Empty>Log your body weight (Progress → Body) to see your ranks.</Empty>}

      {bw && (
        <Section>
          <div className={ui.list}>
            {standardExercises(insights.sex).map((key) => {
              const exercise = [...index.exercisesById.values()].find((e) => e.name.toLowerCase() === key)
              const insight = insights.exercises.find((e) => e.config.name.toLowerCase() === key)
              const e1rm = Math.round(insight?.bestE1rm ?? 0)
              const standing = standingFor(key, insights.sex, bw, e1rm)!
              const name = exercise?.name ?? titleCase(key)
              return (
                <button
                  key={key}
                  type="button"
                  className={`${ui.card} ${styles.standard}`}
                  disabled={!insight}
                  onClick={() => insight && onOpen(insight.config.id)}
                >
                  <div className={styles.standardHead}>
                    <span className={styles.liftName}>{name}</span>
                    {insight ? (
                      <RankChip level={standing.level} label={standing.label} />
                    ) : (
                      <span className={`${ui.chip} ${ui.chipMuted}`}>Not logged</span>
                    )}
                  </div>
                  <ProgressBar
                    value={(standing.level + 1 + standing.progress) / LEVELS.length}
                    color={rankColor(standing.level)}
                  />
                  <p className={styles.standardMeta}>
                    {insight ? `e1RM ${formatNumber(e1rm)}` : 'No data yet'}
                    {standing.nextLabel && standing.nextThreshold
                      ? ` · ${formatNumber(Math.max(0, standing.nextThreshold - e1rm))} to ${standing.nextLabel}`
                      : ' · Maxed out'}
                  </p>
                  <div className={styles.miniLadder}>
                    {standing.thresholds.map((t, i) => (
                      <span
                        key={LEVELS[i]}
                        className={i <= standing.level ? styles.miniOn : undefined}
                        style={i <= standing.level ? { color: rankColor(i) } : undefined}
                      >
                        {LEVELS[i][0]} {t}
                      </span>
                    ))}
                  </div>
                </button>
              )
            })}
          </div>
        </Section>
      )}
    </>
  )
}
