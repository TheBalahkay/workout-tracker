import { useState } from 'react'
import { PainPicker } from '../ui/PainPicker'
import type { DraftRehab } from './draft'
import styles from './RehabBlock.module.css'

/** A rehab step inside a workout: mark it done and optionally rate how it felt. */
export function RehabBlock({ block, onChange }: { block: DraftRehab; onChange: (b: DraftRehab) => void }) {
  const [open, setOpen] = useState(!block.done)
  return (
    <article className={`${styles.block} ${block.done ? styles.done : ''}`}>
      <button type="button" className={styles.head} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span className={styles.kicker}>
          Rehab · {block.position === 'start' ? 'warm-up' : 'finisher'} · {block.title}
        </span>
        <span className={styles.name}>{block.stepName}</span>
        <span className={styles.rx}>{block.prescription}</span>
      </button>
      {open && (
        <>
          <p className={styles.label}>Discomfort during it (private)</p>
          <PainPicker value={block.pain} onChange={(pain) => onChange({ ...block, pain })} />
        </>
      )}
      <button
        type="button"
        className={styles.check}
        aria-pressed={block.done}
        onClick={() => {
          onChange({ ...block, done: !block.done })
          if (!block.done) setOpen(false)
        }}
      >
        {block.done ? '✓ Done' : 'Mark done'}
      </button>
    </article>
  )
}
