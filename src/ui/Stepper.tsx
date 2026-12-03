import { useState } from 'react'
import { formatNumber } from '../domain/format'
import styles from './Stepper.module.css'

interface StepperProps {
  label: string
  value: number | null
  step: number
  onChange: (value: number | null) => void
  placeholder?: string
  min?: number
  muted?: boolean
  format?: (n: number | null) => string
  parse?: (text: string) => number | null
}

const parseNumber = (text: string) => {
  const n = Number.parseFloat(text.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

const formatValue = (n: number | null) => (n === null ? '' : formatNumber(n))

export function Stepper({
  label,
  value,
  step,
  onChange,
  placeholder = '—',
  min = 0,
  muted = false,
  format = formatValue,
  parse = parseNumber,
}: StepperProps) {
  // Raw text while the field is focused; null means "show the formatted value".
  const [typed, setTyped] = useState<string | null>(null)

  const bump = (dir: 1 | -1) => {
    const next = Math.max(min, Math.round(((value ?? 0) + dir * step) * 100) / 100)
    onChange(next)
  }

  return (
    <div className={`${styles.stepper} ${muted ? styles.muted : ''}`}>
      <button type="button" className={styles.btn} onClick={() => bump(-1)} aria-label={`Decrease ${label}`}>
        −
      </button>
      <input
        className={styles.value}
        aria-label={label}
        inputMode="decimal"
        enterKeyHint="done"
        placeholder={placeholder}
        value={typed ?? format(value)}
        onFocus={(e) => {
          setTyped(format(value))
          e.currentTarget.select()
        }}
        onChange={(e) => setTyped(e.target.value)}
        onBlur={() => {
          const text = (typed ?? '').trim()
          setTyped(null)
          const parsed = text === '' ? null : parse(text)
          onChange(parsed === null ? null : Math.max(min, parsed))
        }}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
      <button type="button" className={styles.btn} onClick={() => bump(1)} aria-label={`Increase ${label}`}>
        +
      </button>
    </div>
  )
}
