import { useMemo, useState } from 'react'
import type { IndexedLog } from '../../data/appData'
import type { ExerciseInsight, Insights } from '../../data/insights'
import { api, useApi } from '../../data/mutations'
import { formatDuration, formatNumber, formatSets } from '../../domain/format'
import { LEVELS } from '../../domain/standards'
import { trendLine } from '../../domain/trend'
import { BackHeader, ProgressBar, Section, Segmented } from '../../ui/common'
import ui from '../../ui/common.module.css'
import { COLORS, PR_EXCLUSION_REASONS, rankColor } from '../../ui/constants'
import { LineChart, type Series } from '../../ui/LineChart'
import styles from './progress.module.css'

type Metric = 'e1rm' | 'weight' | 'reps' | 'time'

const METRIC_LABEL: Record<Metric, string> = { e1rm: 'e1RM', weight: 'Top weight', reps: 'Reps', time: 'Time' }

interface Props {
  insight: ExerciseInsight
  insights: Insights
  onBack: () => void
}

export function ExerciseDetail({ insight, insights, onBack }: Props) {
  const { config, timeline, standing } = insight
  const metrics: Metric[] =
    config.unit === 'sec'
      ? ['time']
      : config.category === 'amrap' || !insight.bestWeight
        ? ['reps']
        : ['e1rm', 'weight', 'reps']
  const [metric, setMetric] = useState<Metric>(metrics[0])
  const tag = useApi(api.setPrExclusion)
  const savePrSince = useApi(api.savePersonalSettings)

  const lineColor = standing ? rankColor(standing.level) : COLORS.accent
  const chart = useMemo(() => {
    const labels = timeline.map((t) => t.log.performedOn)
    const data = timeline.map(({ bests: b }) => {
      const v = metric === 'e1rm' ? b.e1rm : metric === 'weight' ? b.weight : metric === 'reps' ? b.reps : b.time
      return Number.isFinite(v) && v > 0 ? Math.round(v * 10) / 10 : null
    })
    const series: Series[] = [
      {
        label: METRIC_LABEL[metric],
        data,
        color: lineColor,
        fill: true,
        pointColors: timeline.map((t) => (!t.eligible ? COLORS.excluded : t.prs.length ? COLORS.pr : lineColor)),
        pointRadius: timeline.map((t) => (t.prs.length ? 6 : 3)),
      },
    ]
    const trend = trendLine(timeline.map((t, i) => (t.eligible ? data[i] : null)))
    if (trend) series.push({ label: 'Trend', data: trend, color: COLORS.muted, dashed: true })
    return { labels, series }
  }, [timeline, metric, lineColor])

  const formatValue = metric === 'time' ? (n: number) => formatDuration(n) : (n: number) => formatNumber(n)
  const logs = [...timeline].reverse()

  return (
    <div>
      <BackHeader title={config.name} onBack={onBack} />

      <div className={styles.detailStats}>
        <div>
          <p className={ui.stat}>{formatNumber(Math.round(insight.bestE1rm)) || formatNumber(insight.bestReps)}</p>
          <p className={ui.statLabel}>{insight.bestE1rm ? 'Best e1RM' : 'Best reps'}</p>
        </div>
        <div>
          <p className={ui.stat}>{insight.prCount}</p>
          <p className={ui.statLabel}>PRs</p>
        </div>
        <div>
          <p className={`${ui.stat} ${insight.gain > 0 ? styles.gainText : ''}`}>
            {insight.gain > 0 ? '+' : ''}
            {formatNumber(insight.gain)}
          </p>
          <p className={ui.statLabel}>Since start</p>
        </div>
      </div>

      {metrics.length > 1 && (
        <Segmented
          options={metrics.map((m) => ({ id: m, label: METRIC_LABEL[m] }))}
          value={metric}
          onChange={setMetric}
        />
      )}

      <div className={`${ui.card} ${styles.chartCard}`}>
        <LineChart
          labels={chart.labels}
          series={chart.series}
          formatValue={formatValue}
          invert={metric === 'time'}
          height={240}
        />
        <p className={styles.legend}>
          <span className={styles.dotGold} /> PR <span className={styles.dotGrey} /> Not counted{' '}
          <span className={styles.dash} /> Trend
        </p>
      </div>

      {standing && (
        <Section title={`Rank · ${insights.sex} · ${formatNumber(insights.bodyWeight ?? 0)} lbs`}>
          <div className={ui.card}>
            <p className={styles.rank} style={{ color: rankColor(standing.level) }}>
              {standing.label}
            </p>
            {standing.nextLabel && standing.nextThreshold && (
              <>
                <ProgressBar value={standing.progress} color={rankColor(standing.level + 1)} />
                <p className={styles.rankNext}>
                  {formatNumber(Math.max(0, standing.nextThreshold - Math.round(insight.bestE1rm)))} lbs e1RM to{' '}
                  {standing.nextLabel}
                </p>
              </>
            )}
            <div className={styles.ladder}>
              {LEVELS.map((l, i) => (
                <div
                  key={l}
                  className={i <= standing.level ? styles.rungOn : styles.rung}
                  style={i <= standing.level ? { color: rankColor(i), background: `${rankColor(i)}26` } : undefined}
                >
                  <span>{l}</span>
                  <span>{standing.thresholds[i]}</span>
                </div>
              ))}
            </div>
          </div>
        </Section>
      )}

      <Section title="PR tracking">
        <label className={ui.label}>
          Only count PRs from
          <input
            type="date"
            className={ui.input}
            value={config.prSince ?? ''}
            onChange={(e) =>
              savePrSince.mutate([
                { profile_id: insights.profileId, exercise_id: config.id, pr_since: e.target.value || null },
              ])
            }
          />
        </label>
        <p className={styles.hint}>
          Use this for a fresh baseline after an injury or a technique change. Earlier logs stay on the chart but aren't
          counted.
        </p>
      </Section>

      <Section title="Every session">
        <p className={styles.hint}>
          Mark a session as not counted (bad form, pre-injury…) and it stops being the PR to beat.
        </p>
        <div className={ui.list}>
          {logs.map((t) => {
            const log = t.log as IndexedLog
            return (
              <div key={log.sessionExerciseId} className={ui.card}>
                <div className={styles.prRow}>
                  <span>{log.performedOn}</span>
                  {t.prs.length > 0 && <span className={`${ui.chip} ${ui.chipPr}`}>PR</span>}
                  {!t.eligible && <span className={`${ui.chip} ${ui.chipMuted}`}>Not counted</span>}
                </div>
                <p className={styles.prSets}>{formatSets(config, log.sets)}</p>
                <select
                  className={ui.select}
                  value={log.excludedReason ?? ''}
                  disabled={tag.isPending}
                  onChange={(e) => tag.mutate([log.sessionExerciseId, e.target.value || null])}
                >
                  <option value="">Counts toward PRs</option>
                  {PR_EXCLUSION_REASONS.map((r) => (
                    <option key={r} value={r}>
                      Don't count — {r}
                    </option>
                  ))}
                </select>
              </div>
            )
          })}
        </div>
      </Section>
    </div>
  )
}
