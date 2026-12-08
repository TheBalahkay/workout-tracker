import type { StatId, Title } from '../domain/game'
import styles from './StatRadar.module.css'

const AXES: { id: StatId; label: string }[] = [
  { id: 'push', label: 'PUSH' },
  { id: 'pull', label: 'PULL' },
  { id: 'legs', label: 'LEGS' },
  { id: 'core', label: 'CORE' },
  { id: 'engine', label: 'ENGINE' },
  { id: 'consistency', label: 'CONSIST.' },
]

const point = (i: number, r: number) => {
  const a = -Math.PI / 2 + (i * 2 * Math.PI) / AXES.length
  return [100 + r * Math.cos(a), 100 + r * Math.sin(a)] as const
}

/** Five-axis character stat chart (0–100 per stat). */
export function StatRadar({ stats }: { stats: Record<StatId, number> }) {
  const shape = AXES.map((a, i) => point(i, (Math.max(4, stats[a.id]) / 100) * 70).join(',')).join(' ')
  return (
    <div className={styles.wrap}>
      <svg viewBox="0 0 200 200" className={styles.radar} role="img" aria-label="Character stats">
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <polygon key={f} className={styles.ring} points={AXES.map((_, i) => point(i, 70 * f).join(',')).join(' ')} />
        ))}
        {AXES.map((_, i) => {
          const [x, y] = point(i, 70)
          return <line key={i} className={styles.ring} x1={100} y1={100} x2={x} y2={y} />
        })}
        <polygon className={styles.shape} points={shape} />
        {AXES.map((a, i) => {
          const [x, y] = point(i, 88)
          return (
            <text key={a.id} x={x} y={y} className={styles.label} textAnchor="middle" dominantBaseline="middle">
              {a.label}
            </text>
          )
        })}
      </svg>
      <dl className={styles.values}>
        {AXES.map((a) => (
          <div key={a.id}>
            <dt>{a.label}</dt>
            <dd>{stats[a.id]}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export function TitleChips({ titles, empty }: { titles: Title[]; empty?: string }) {
  if (!titles.length) return empty ? <p className={styles.empty}>{empty}</p> : null
  return (
    <div className={styles.titles}>
      {titles.map((t) => (
        <span key={t.id} className={styles.title} title={t.description}>
          {t.title}
          {t.private && ' · private'}
        </span>
      ))}
    </div>
  )
}
