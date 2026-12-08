import { useEffect, useRef } from 'react'
import { markReleasesSeen, type Release } from '../content/changelog'
import styles from './WhatsNew.module.css'

export function WhatsNew({ releases, onClose }: { releases: Release[]; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  const close = () => {
    markReleasesSeen()
    onClose()
  }

  return (
    <dialog ref={dialog} className={styles.dialog} onCancel={close} aria-labelledby="whats-new-title">
      <p className={styles.kicker}>What’s new</p>
      <h2 id="whats-new-title" className={styles.title}>
        {releases[0]?.title}
      </h2>
      <div className={styles.body}>
        {releases.map((r, i) => (
          <section key={r.id}>
            {i > 0 && <h3 className={styles.sub}>{r.title}</h3>}
            <ul className={styles.list}>
              {r.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <button type="button" className={styles.button} onClick={close}>
        Let’s go
      </button>
    </dialog>
  )
}
