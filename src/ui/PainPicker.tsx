import styles from './PainPicker.module.css'

const hue = (n: number) => (n <= 2 ? '#22c55e' : n <= 4 ? '#eab308' : n <= 6 ? '#f97316' : '#ef4444')

/** 0–10 discomfort picker. Tapping the selected value again clears it. */
export function PainPicker({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  return (
    <div className={styles.picker} role="radiogroup" aria-label="Discomfort from 0 to 10">
      {Array.from({ length: 11 }, (_, n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          className={styles.option}
          style={value === n ? { background: hue(n), borderColor: hue(n), color: '#0f0f13' } : undefined}
          onClick={() => onChange(value === n ? null : n)}
        >
          {n}
        </button>
      ))}
      <p className={styles.scale}>
        <span>0 none</span>
        <span>5 moderate</span>
        <span>10 worst</span>
      </p>
    </div>
  )
}

export const PAIN_DISCLAIMER =
  'Iron tracks how things feel so you can spot patterns. It is not medical advice — see a professional for pain that is sharp, worsening, or lasts.'
