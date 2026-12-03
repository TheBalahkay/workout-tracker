import { useMemo, useState } from 'react'
import type { AppData } from '../../data/appData'
import { api, useApi } from '../../data/mutations'
import { addDays, localDate } from '../../domain/dates'
import { formatNumber } from '../../domain/format'
import { trendLine } from '../../domain/trend'
import { Empty, Section } from '../../ui/common'
import ui from '../../ui/common.module.css'
import { COLORS } from '../../ui/constants'
import { LineChart } from '../../ui/LineChart'
import { Stepper } from '../../ui/Stepper'
import styles from './progress.module.css'

const ACTIVITY = [
  { factor: 1.2, label: 'Sedentary' },
  { factor: 1.375, label: 'Lightly active' },
  { factor: 1.55, label: 'Moderately active' },
  { factor: 1.725, label: 'Very active' },
  { factor: 1.9, label: 'Extremely active' },
]

export function Body({ data }: { data: AppData }) {
  const profile = data.profile
  const latest = data.bodyWeights[0]?.weight_lbs ?? null
  const [weight, setWeight] = useState<number | null>(latest)
  const log = useApi(api.logBodyWeight)

  const chart = useMemo(() => {
    const asc = [...data.bodyWeights].reverse()
    const values = asc.map((b) => b.weight_lbs)
    const trend = trendLine(values)
    return {
      labels: asc.map((b) => b.measured_on),
      series: [
        { label: 'Body weight', data: values, color: COLORS.blue, fill: true },
        ...(trend ? [{ label: 'Trend', data: trend, color: COLORS.muted, dashed: true }] : []),
      ],
    }
  }, [data.bodyWeights])

  const latestDate = data.bodyWeights[0]?.measured_on
  const monthBefore = latestDate ? addDays(latestDate, -30) : ''
  const baseline = data.bodyWeights.find((b) => b.measured_on <= monthBefore)?.weight_lbs
  const change = latest !== null && baseline !== undefined ? Math.round((latest - baseline) * 10) / 10 : null
  const weights = data.bodyWeights.map((b) => b.weight_lbs)

  return (
    <>
      <Section title="Log today">
        <div className={styles.logRow}>
          <Stepper label="Body weight" value={weight} step={0.2} placeholder="lbs" onChange={setWeight} />
          <button
            type="button"
            className={ui.primary}
            disabled={weight === null || log.isPending}
            onClick={() => weight !== null && log.mutate([profile.id, localDate(), weight])}
          >
            {log.isSuccess ? 'Saved' : 'Save'}
          </button>
        </div>
      </Section>

      <div className={styles.detailStats}>
        <div>
          <p className={ui.stat}>{latest !== null ? formatNumber(latest) : '—'}</p>
          <p className={ui.statLabel}>Current</p>
        </div>
        <div>
          <p className={ui.stat}>{change === null ? '—' : `${change > 0 ? '+' : ''}${formatNumber(change)}`}</p>
          <p className={ui.statLabel}>30-day change</p>
        </div>
        <div>
          <p className={ui.stat}>
            {weights.length ? `${formatNumber(Math.min(...weights))}–${formatNumber(Math.max(...weights))}` : '—'}
          </p>
          <p className={ui.statLabel}>Range</p>
        </div>
      </div>

      <Section title="Body weight">
        {data.bodyWeights.length < 2 ? (
          <Empty>Log your weight a few times to see the trend.</Empty>
        ) : (
          <div className={ui.card}>
            <LineChart labels={chart.labels} series={chart.series} formatValue={(n) => formatNumber(n)} />
          </div>
        )}
      </Section>

      <Calculator data={data} />
    </>
  )
}

function Calculator({ data }: { data: AppData }) {
  const profile = data.profile
  const [height, setHeight] = useState<number | null>(profile.height_in)
  const [birthYear, setBirthYear] = useState<number | null>(profile.birth_year)
  const [sex, setSex] = useState<'male' | 'female'>(profile.sex === 'female' ? 'female' : 'male')
  const [activity, setActivity] = useState(1.55)
  const [weight, setWeight] = useState<number | null>(data.bodyWeights[0]?.weight_lbs ?? null)
  const save = useApi(api.updateProfile)
  const [thisYear] = useState(() => new Date().getFullYear())

  const age = birthYear ? thisYear - birthYear : null
  const ready = height && age && weight
  const kg = (weight ?? 0) * 0.453592
  const cm = (height ?? 0) * 2.54
  const bmr = ready ? 10 * kg + 6.25 * cm - 5 * age + (sex === 'male' ? 5 : -161) : 0
  const bmi = ready ? (weight * 703) / (height * height) : 0
  const bmiLabel = bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Normal' : bmi < 30 ? 'Overweight' : 'Obese'
  const dirty = height !== profile.height_in || birthYear !== profile.birth_year || sex !== (profile.sex ?? 'male')

  return (
    <Section title="BMR & BMI">
      <div className={ui.card}>
        <div className={ui.grid2}>
          <label className={ui.label}>
            Height (in)
            <Stepper label="Height in inches" value={height} step={0.5} onChange={setHeight} />
          </label>
          <label className={ui.label}>
            Birth year
            <Stepper label="Birth year" value={birthYear} step={1} min={1900} onChange={setBirthYear} />
          </label>
          <label className={ui.label}>
            Weight (lbs)
            <Stepper label="Weight" value={weight} step={0.5} onChange={setWeight} />
          </label>
          <label className={ui.label}>
            Sex
            <select className={ui.select} value={sex} onChange={(e) => setSex(e.target.value as 'male' | 'female')}>
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </label>
        </div>
        <label className={ui.label} style={{ marginTop: 10 }}>
          Activity
          <select className={ui.select} value={activity} onChange={(e) => setActivity(Number(e.target.value))}>
            {ACTIVITY.map((a) => (
              <option key={a.factor} value={a.factor}>
                {a.label}
              </option>
            ))}
          </select>
        </label>

        {ready ? (
          <div className={styles.calcGrid}>
            <div>
              <p className={ui.stat}>{formatNumber(Math.round(bmr))}</p>
              <p className={ui.statLabel}>BMR cal/day</p>
            </div>
            <div>
              <p className={ui.stat}>{formatNumber(Math.round(bmr * activity))}</p>
              <p className={ui.statLabel}>TDEE cal/day</p>
            </div>
            <div>
              <p className={ui.stat}>{bmi.toFixed(1)}</p>
              <p className={ui.statLabel}>BMI · {bmiLabel}</p>
            </div>
          </div>
        ) : (
          <p className={styles.hint}>Add height, birth year and weight to calculate.</p>
        )}
        <p className={styles.hint}>Mifflin-St Jeor formula · BMI = lbs × 703 ÷ height²</p>

        {dirty && (
          <button
            type="button"
            className={ui.secondary}
            style={{ width: '100%', marginTop: 10 }}
            disabled={save.isPending}
            onClick={() => save.mutate([profile.id, { height_in: height, birth_year: birthYear, sex }])}
          >
            Save to my profile
          </button>
        )}
      </div>
    </Section>
  )
}
