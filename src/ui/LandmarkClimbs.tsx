import { climbProgress } from '../domain/landmarks'
import { ProgressBar } from './common'
import styles from './LandmarkClimbs.module.css'

/** Lifetime stair-climber steps as famous climbs. Hidden until any steps are logged. */
export function LandmarkClimbs({ steps, name }: { steps: number; name?: string }) {
  if (steps <= 0) return null
  const p = climbProgress(steps)
  return (
    <section className={styles.card}>
      <p className={styles.kicker}>Landmark climbs</p>
      <p className={styles.total}>
        {steps.toLocaleString('en-US')} <span>steps climbed{name ? ` by ${name}` : ''}</span>
      </p>
      {p.next && (
        <>
          <ProgressBar value={p.next.progress} />
          <p className={styles.next}>
            {p.next.remaining.toLocaleString('en-US')} steps to the top of <strong>{p.next.landmark.name}</strong>{' '}
            <span>({p.next.landmark.note})</span>
          </p>
        </>
      )}
      {p.conquered.length > 0 && (
        <div className={styles.chips}>
          {p.conquered.map(({ landmark, times }) => (
            <span key={landmark.id} title={`${landmark.steps.toLocaleString('en-US')} steps · ${landmark.note}`}>
              {landmark.name}
              {times > 1 ? ` ×${times}` : ''}
            </span>
          ))}
        </div>
      )}
    </section>
  )
}
