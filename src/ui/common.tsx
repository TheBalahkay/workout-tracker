import type { ReactNode } from 'react'
import { rankColor, WIP_TAGS } from './constants'
import styles from './common.module.css'

export function BackHeader({ title, onBack, action }: { title: string; onBack: () => void; action?: ReactNode }) {
  return (
    <div className={styles.backHeader}>
      <button type="button" className={styles.back} onClick={onBack} aria-label="Back">
        ‹
      </button>
      <h2 className={styles.backTitle}>{title}</h2>
      {action}
    </div>
  )
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { id: T; label: string }[]
  value: T
  onChange: (id: T) => void
}) {
  return (
    <div className={styles.segmented} role="tablist">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          aria-selected={o.id === value}
          className={styles.segment}
          onClick={() => onChange(o.id)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Section({ title, children, action }: { title?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className={styles.section}>
      {(title || action) && (
        <div className={styles.sectionHead}>
          {title && <h3 className={styles.kicker}>{title}</h3>}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className={styles.empty}>{children}</p>
}

export function ProgressBar({ value, color = 'var(--accent)' }: { value: number; color?: string }) {
  return (
    <div className={styles.bar}>
      <div
        className={styles.barFill}
        style={{ width: `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%`, background: color }}
      />
    </div>
  )
}

/** Rank chip in the tier's color (Beginner slate → Elite amber). */
export function RankChip({ level, label }: { level: number; label: string }) {
  const color = rankColor(level)
  return (
    <span className={styles.chip} style={{ color, border: `1px solid ${color}`, background: `${color}1f` }}>
      {label}
    </span>
  )
}

export function WipBadge() {
  return (
    <span className={`${styles.chip} ${styles.chipWip}`} title="Work in progress — this feature is still being shaped">
      WIP
    </span>
  )
}

export function RoutineTags({ tags }: { tags: string[] }) {
  if (!tags.length) return null
  return (
    <span className={styles.tagRow}>
      {tags.map((t) => (
        <span key={t} className={`${styles.chip} ${styles.tagChip}`}>
          {t}
        </span>
      ))}
      {tags.some((t) => WIP_TAGS.has(t)) && <WipBadge />}
    </span>
  )
}
