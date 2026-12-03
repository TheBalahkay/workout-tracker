import { formatDuration, formatNumber, plural } from '../domain/format'
import type { PR } from '../domain/prs'
import type { WorkoutResult } from './WorkoutScreen'
import styles from './Summary.module.css'

const PR_LABEL: Record<PR['kind'], string> = {
  weight: 'Heaviest weight',
  e1rm: 'Best est. 1RM',
  reps: 'Most reps',
  time: 'Fastest time',
}

const show = (pr: PR, n: number) => (pr.kind === 'time' ? formatDuration(n) : formatNumber(n))

export function Summary({ result, onDone }: { result: WorkoutResult; onDone: () => void }) {
  return (
    <section className={styles.summary}>
      <p className={styles.kicker}>
        {result.status === 'queued' ? 'Saved on this phone' : result.edited ? 'Changes saved' : 'Workout saved'}
      </p>
      <h2 className={styles.title}>{result.title}</h2>
      <p className={styles.stats}>
        {plural(result.exerciseCount, 'exercise')} · {plural(result.setCount, 'set')}
      </p>
      {result.status === 'queued' && (
        <p className={styles.queued}>No connection right now. It will sync automatically when you are back online.</p>
      )}

      {result.prs.length > 0 && (
        <ul className={styles.prs}>
          {result.prs.map(({ exercise, pr }) => (
            <li key={`${exercise}-${pr.kind}`} className={styles.pr}>
              <span className={styles.prBadge}>PR</span>
              <span className={styles.prName}>{exercise}</span>
              <span className={styles.prDetail}>
                {PR_LABEL[pr.kind]}: {show(pr, pr.value)} <s>{show(pr, pr.previous)}</s>
              </span>
            </li>
          ))}
        </ul>
      )}

      <button type="button" className={styles.done} onClick={onDone}>
        Done
      </button>
    </section>
  )
}
