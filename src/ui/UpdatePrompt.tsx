import { useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import styles from './UpdatePrompt.module.css'

const CHECK_EVERY_MS = 30 * 60_000

/** "Update ready" banner. New builds wait until you tap Reload, so nothing changes under you mid-use. */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return
      const check = () => registration.update().catch(() => {})
      setInterval(check, CHECK_EVERY_MS)
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check())
    },
  })

  useEffect(() => {
    if (needRefresh) navigator.vibrate?.(10)
  }, [needRefresh])

  if (!needRefresh) return null
  return (
    <div className={styles.banner} role="status">
      <span>A new version of Iron is ready.</span>
      <button type="button" onClick={() => updateServiceWorker(true)}>
        Reload
      </button>
    </div>
  )
}
