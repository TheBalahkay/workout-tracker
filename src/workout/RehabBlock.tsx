import { useState } from 'react'
import type { RehabTrack } from '../data/appData'
import { api, useApi } from '../data/mutations'
import { PainPicker } from '../ui/PainPicker'
import { RehabActions } from '../ui/RehabActions'
import type { DraftRehab } from './draft'
import styles from './RehabBlock.module.css'

/**
 * A rehab step inside a workout. Done keeps you on the step; Level up / Flare-up also move the track's
 * current step right away (the log itself is saved with the workout).
 */
export function RehabBlock({
  block,
  track,
  onChange,
}: {
  block: DraftRehab
  track: RehabTrack | undefined
  onChange: (b: DraftRehab) => void
}) {
  const [open, setOpen] = useState(!block.done)
  const [moved, setMoved] = useState<string | null>(null)
  const update = useApi(api.updateRehabTrack)
  const step = track?.steps[block.stepIndex]
  const stepCount = track?.steps.length ?? 1

  return (
    <article className={`${styles.block} ${block.done ? styles.done : ''}`}>
      <button type="button" className={styles.head} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span className={styles.kicker}>
          Recovery · {block.position === 'start' ? 'warm-up' : 'finisher'} · {block.title}
        </span>
        <span className={styles.name}>{block.stepName}</span>
        <span className={styles.rx}>{block.prescription}</span>
      </button>
      {open && (
        <>
          <p className={styles.label}>Discomfort during it (private)</p>
          <PainPicker value={block.pain} onChange={(pain) => onChange({ ...block, pain })} />
          <RehabActions
            disabled={update.isPending}
            canUp={block.stepIndex < stepCount - 1}
            canDown={block.stepIndex > 0}
            onAction={(action) => {
              onChange({ ...block, done: action !== 'down' || block.stepIndex === 0 })
              setOpen(false)
              if (action === 'stay' || !track) return
              const next = block.stepIndex + (action === 'up' ? 1 : -1)
              update.mutate([track.id, { current_step: next }], {
                onSuccess: () =>
                  setMoved(action === 'up' ? `Next time: step ${next + 1}` : `Eased back to step ${next + 1}`),
              })
            }}
          />
          {step?.regress && <p className={styles.rx}>Flare-up plan: {step.regress}</p>}
        </>
      )}
      {!open && (
        <p className={styles.status}>
          {block.done ? '✓ Done' : 'Logged as a flare-up'}
          {moved ? ` · ${moved}` : ''}
        </p>
      )}
    </article>
  )
}
