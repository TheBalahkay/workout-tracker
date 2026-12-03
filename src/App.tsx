import { useState } from 'react'
import styles from './App.module.css'

const TABS = [
  { id: 'today', label: 'Today', icon: '●' },
  { id: 'history', label: 'History', icon: '☰' },
  { id: 'progress', label: 'Progress', icon: '↗' },
  { id: 'group', label: 'Group', icon: '◆' },
  { id: 'more', label: 'More', icon: '⋯' },
] as const

type TabId = (typeof TABS)[number]['id']

export default function App() {
  const [tab, setTab] = useState<TabId>('today')
  const current = TABS.find((t) => t.id === tab)!

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <h1 className={styles.title}>{current.label}</h1>
      </header>

      <main className={styles.main}>
        <p className={styles.placeholder}>Coming soon.</p>
      </main>

      <nav className={styles.tabbar} aria-label="Main">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={styles.tab}
            aria-current={t.id === tab ? 'page' : undefined}
            onClick={() => setTab(t.id)}
          >
            <span className={styles.tabIcon} aria-hidden="true">
              {t.icon}
            </span>
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  )
}
