import { useState } from 'react'
import { BackHeader, Section } from '../../ui/common'
import { applyTheme, savedTheme, THEMES, type ThemeId } from '../../ui/constants'
import styles from './more.module.css'

/** Color themes, saved on this device. Rank tiers and status colors stay the same in every theme. */
export function Customize({ onBack }: { onBack: () => void }) {
  const [theme, setTheme] = useState<ThemeId>(savedTheme)
  return (
    <div>
      <BackHeader title="Customize" onBack={onBack} />
      <Section title="Color theme">
        <div className={styles.themes}>
          {THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={theme === t.id}
              className={`${styles.theme} ${theme === t.id ? styles.chosen : ''}`}
              style={{ background: t.bg, color: t.id === 'light' ? '#15151c' : '#f0f0f5' }}
              onClick={() => {
                applyTheme(t.id)
                setTheme(t.id)
              }}
            >
              <span className={styles.themeSwatch} style={{ background: t.accent }} />
              {t.label}
            </button>
          ))}
        </div>
        <p className={styles.hint}>
          Saved on this device. Rank colors (Beginner → Elite) stay the same so they read the same everywhere.
        </p>
      </Section>
    </div>
  )
}
