import { useState } from 'react'
import type { AppData, AppIndex } from '../../data/appData'
import type { ExerciseInsight, Insights } from '../../data/insights'
import { formatDuration, formatNumber, plural } from '../../domain/format'
import { XP } from '../../domain/xp'
import { Empty, ProgressBar, RankChip, Section, Segmented } from '../../ui/common'
import ui from '../../ui/common.module.css'
import { Sparkline } from '../../ui/Sparkline'
import { Body } from './Body'
import { ExerciseDetail } from './ExerciseDetail'
import { Muscles } from './Muscles'
import { Standards } from './Standards'
import styles from './progress.module.css'

const VIEWS = [
  { id: 'lifts', label: 'Lifts' },
  { id: 'muscles', label: 'Muscles' },
  { id: 'body', label: 'Body' },
  { id: 'standards', label: 'Standards' },
] as const
type View = (typeof VIEWS)[number]['id']

interface Props {
  data: AppData
  index: AppIndex
  insights: Insights
}

export default function Progress({ data, index, insights }: Props) {
  const [view, setView] = useState<View>('lifts')
  const [exerciseId, setExerciseId] = useState<number | null>(null)

  const selected = insights.exercises.find((e) => e.config.id === exerciseId)
  if (selected) {
    return <ExerciseDetail insight={selected} insights={insights} onBack={() => setExerciseId(null)} />
  }

  return (
    <div>
      <Segmented options={VIEWS} value={view} onChange={setView} />
      {view === 'lifts' && <Lifts insights={insights} onOpen={setExerciseId} />}
      {view === 'muscles' && <Muscles data={data} index={index} insights={insights} />}
      {view === 'body' && <Body data={data} />}
      {view === 'standards' && <Standards data={data} index={index} insights={insights} onOpen={setExerciseId} />}
    </div>
  )
}

function PlayerCard({ insights }: { insights: Insights }) {
  const { xp } = insights
  const [showRules, setShowRules] = useState(false)
  return (
    <section className={styles.player}>
      <div className={styles.playerTop}>
        <div>
          <p className={styles.playerKicker}>Level</p>
          <p className={styles.level}>{xp.level}</p>
        </div>
        <button type="button" className={styles.xpText} onClick={() => setShowRules((v) => !v)}>
          {formatNumber(xp.xp - xp.levelStartXp)} / {formatNumber(xp.nextLevelXp - xp.levelStartXp)} XP
          <span>to level {xp.level + 1} ⓘ</span>
        </button>
      </div>
      <ProgressBar value={xp.progress} />
      {showRules && (
        <p className={styles.rules}>
          +{XP.set} per set · +{XP.workout} per workout · +{XP.pr} per PR · +{XP.streakWeek} per streak week
        </p>
      )}
      <div className={styles.statGrid}>
        <Stat value={insights.totalWorkouts} label="Workouts" />
        <Stat value={insights.totalSets} label="Sets" />
        <Stat value={insights.totalPrs} label="PRs" />
        <Stat value={`${formatNumber(Math.round(insights.totalVolume / 1000))}k`} label="lbs moved" />
      </div>
    </section>
  )
}

function Stat({ value, label }: { value: number | string; label: string }) {
  return (
    <div>
      <p className={ui.stat}>{value}</p>
      <p className={ui.statLabel}>{label}</p>
    </div>
  )
}

function bestLabel(e: ExerciseInsight): string {
  if (e.config.unit === 'sec') {
    const best = Math.min(...e.timeline.filter((t) => t.eligible).map((t) => t.bests.time))
    return Number.isFinite(best) ? `Best ${formatDuration(best)}` : '—'
  }
  if (e.config.category === 'amrap' || !e.bestWeight) return `Best ${formatNumber(e.bestReps)} reps`
  return `e1RM ${formatNumber(Math.round(e.bestE1rm))}`
}

function sparkValues(e: ExerciseInsight): number[] {
  const eligible = e.timeline.filter((t) => t.eligible)
  if (e.config.unit === 'sec') return eligible.map((t) => t.bests.time).filter(Number.isFinite)
  if (e.config.category === 'amrap' || !e.bestWeight) return eligible.map((t) => t.bests.reps)
  return eligible.map((t) => t.bests.e1rm)
}

function Lifts({ insights, onOpen }: { insights: Insights; onOpen: (id: number) => void }) {
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const list = insights.exercises.filter(
    (e) =>
      !q || e.config.name.toLowerCase().includes(q) || e.config.muscleGroups.some((m) => m.toLowerCase().includes(q)),
  )
  const recentPrs = insights.exercises
    .flatMap((e) => e.timeline.filter((t) => t.prs.length).map((t) => ({ e, t })))
    .sort((a, b) => b.t.log.performedOn.localeCompare(a.t.log.performedOn))
    .slice(0, 5)

  return (
    <>
      <PlayerCard insights={insights} />

      {recentPrs.length > 0 && (
        <Section title="Latest PRs">
          <div className={styles.prStrip}>
            {recentPrs.map(({ e, t }) => (
              <button
                key={`${e.config.id}-${t.log.performedOn}`}
                type="button"
                className={styles.prCard}
                onClick={() => onOpen(e.config.id)}
              >
                <span className={`${ui.chip} ${ui.chipPr}`}>PR</span>
                <span className={styles.prName}>{e.config.name}</span>
                <span className={ui.muted}>
                  {t.log.performedOn.slice(5).replace('-', '/')} ·{' '}
                  {t.prs[0].kind === 'time' ? formatDuration(t.prs[0].value) : formatNumber(t.prs[0].value)}
                  {t.prs[0].kind === 'e1rm' ? ' e1RM' : t.prs[0].kind === 'reps' ? ' reps' : ''}
                </span>
              </button>
            ))}
          </div>
        </Section>
      )}

      <Section title={`Your lifts · ${insights.exercises.length}`}>
        <input
          className={ui.input}
          type="search"
          placeholder="Search lifts or muscles"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {list.length === 0 && <Empty>No lifts match.</Empty>}
        <div className={ui.list}>
          {list.map((e) => (
            <button key={e.config.id} type="button" className={ui.row} onClick={() => onOpen(e.config.id)}>
              <div className={styles.liftBody}>
                <span className={styles.liftName}>{e.config.name}</span>
                <span className={styles.liftMeta}>
                  {bestLabel(e)}
                  {e.gain > 0 && <span className={styles.gain}> +{formatNumber(e.gain)}</span>}
                </span>
                <span className={styles.chips}>
                  {e.standing && <RankChip level={e.standing.level} label={e.standing.label} />}
                  {e.prCount > 0 && <span className={`${ui.chip} ${ui.chipMuted}`}>{plural(e.prCount, 'PR')}</span>}
                </span>
              </div>
              <Sparkline values={sparkValues(e)} invert={e.config.unit === 'sec'} />
            </button>
          ))}
        </div>
      </Section>
    </>
  )
}
