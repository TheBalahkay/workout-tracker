import { useState, type ReactNode } from 'react'
import type { Insights } from '../data/insights'
import { formatNumber } from '../domain/format'
import { CARDIO_DAILY_CAP_MIN, WEEKLY_MUSCLE_CAP, XP2 } from '../domain/game'
import type { XpStanding } from '../domain/xp'
import { ProgressBar } from './common'
import ui from './common.module.css'
import styles from './LevelCard.module.css'

const xpToGo = (xp: XpStanding) =>
  `${formatNumber(xp.xp - xp.levelStartXp)} / ${formatNumber(xp.nextLevelXp - xp.levelStartXp)} XP`

/** Your level with XP rules, lifetime totals and anything else (stat web) below. Lives on Me. */
export function LevelCard({ insights, children }: { insights: Insights; children?: ReactNode }) {
  const { xp, xpBreakdown: b } = insights
  const [showRules, setShowRules] = useState(false)
  return (
    <section className={styles.card}>
      <div className={styles.top}>
        <div>
          <p className={styles.kicker}>Level</p>
          <p className={styles.level}>{xp.level}</p>
        </div>
        <button
          type="button"
          className={styles.xpText}
          aria-expanded={showRules}
          onClick={() => setShowRules((v) => !v)}
        >
          {xpToGo(xp)}
          <span>to level {xp.level + 1} ⓘ</span>
        </button>
      </div>
      <ProgressBar value={xp.progress} />
      {showRules && (
        <p className={styles.rules}>
          +{XP2.set} per working set (×2 when every set hits target) · +{XP2.cardioMinute} per cardio minute (up to{' '}
          {CARDIO_DAILY_CAP_MIN} a day) · +{XP2.workout} per workout · +{XP2.pr} per PR · +{XP2.streakWeek} per streak
          week. Sets past {WEEKLY_MUSCLE_CAP} a week for one muscle don’t count.
          <br />
          You: {b.sets} working sets, {b.overloadBonus} overload bonuses, {b.capped} over the cap, {b.cardioMinutes}{' '}
          cardio minutes.
        </p>
      )}
      <div className={styles.statGrid}>
        <Stat value={insights.totalWorkouts} label="Workouts" />
        <Stat value={insights.totalSets} label="Sets" />
        <Stat value={insights.totalPrs} label="PRs" />
        <Stat value={`${formatNumber(Math.round(insights.totalVolume / 1000))}k`} label="lbs moved" />
      </div>
      {children}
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

/** One-line level + XP bar (Progress). Tapping opens Me, the level's home. */
export function LevelBar({ xp, onOpen }: { xp: XpStanding; onOpen: () => void }) {
  return (
    <button
      type="button"
      className={styles.bar}
      onClick={onOpen}
      aria-label={`Level ${xp.level}. Open Me for your stats and achievements`}
    >
      <span className={styles.barLevel}>
        <span>LV</span>
        {xp.level}
      </span>
      <span className={styles.barBody}>
        <span className={styles.barHead}>Me · stats & achievements</span>
        <ProgressBar value={xp.progress} />
        <span className={styles.barText}>
          {xpToGo(xp)} to level {xp.level + 1}
        </span>
      </span>
      <span className={styles.chevron} aria-hidden="true">
        ›
      </span>
    </button>
  )
}
