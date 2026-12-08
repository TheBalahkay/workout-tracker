import styles from './RehabActions.module.css'

export type RehabAction = 'stay' | 'up' | 'down'

interface Props {
  onAction: (action: RehabAction) => void
  canUp: boolean
  canDown: boolean
  disabled?: boolean
}

/** One-tap outcome for a rehab step: log it and stay, level up to the next step, or ease back after a flare-up. */
export function RehabActions({ onAction, canUp, canDown, disabled }: Props) {
  return (
    <div className={styles.actions}>
      <button type="button" className={styles.stay} disabled={disabled} onClick={() => onAction('stay')}>
        ✓ Done
      </button>
      <button type="button" className={styles.up} disabled={disabled || !canUp} onClick={() => onAction('up')}>
        ↑ Level up
      </button>
      <button
        type="button"
        className={styles.down}
        disabled={disabled}
        onClick={() => onAction(canDown ? 'down' : 'stay')}
      >
        ↓ Flare-up
      </button>
    </div>
  )
}
