import { useMemo, useState } from 'react'
import type { AppData, AppIndex } from '../../data/appData'
import {
  buildCoachPrompt,
  COACH_PRESETS,
  COACH_WINDOWS,
  type CoachPreset,
  type CoachWindow,
} from '../../data/coachExport'
import { buildCsv, downloadText } from '../../data/exportCsv'
import type { Insights } from '../../data/insights'
import { localDate } from '../../domain/dates'
import { BackHeader, Section, Segmented } from '../../ui/common'
import ui from '../../ui/common.module.css'
import { SupportLink } from '../../ui/SupportLink'
import styles from './more.module.css'

const GEMINI_URL = 'https://gemini.google.com/app'

interface Props {
  data: AppData
  index: AppIndex
  insights: Insights
  onBack: () => void
}

export function Coach({ data, index, insights, onBack }: Props) {
  const [period, setPeriod] = useState<CoachWindow>('14')
  const [preset, setPreset] = useState<CoachPreset>('volume')
  const [goal, setGoal] = useState('')
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle')
  const [today] = useState(() => localDate())

  const prompt = useMemo(
    () => buildCoachPrompt({ data, index, insights, window: period, preset, customGoal: goal, today }),
    [data, index, insights, period, preset, goal, today],
  )

  // Must run synchronously inside the tap so the browser allows clipboard access.
  const copy = () =>
    navigator.clipboard
      .writeText(prompt)
      .then(() => setStatus('copied'))
      .catch(() => setStatus('failed'))

  return (
    <div>
      <BackHeader title="Coach with Gemini" onBack={onBack} />
      <p className={styles.hint}>
        Builds a coaching prompt from your training, copies it, and opens Gemini — paste it into a new chat. Nothing is
        sent anywhere until you paste it.
      </p>

      <Section title="Period">
        <Segmented options={COACH_WINDOWS} value={period} onChange={setPeriod} />
      </Section>

      <Section title="What should the coach focus on?">
        <select className={ui.select} value={preset} onChange={(e) => setPreset(e.target.value as CoachPreset)}>
          {COACH_PRESETS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
        {preset === 'custom' && (
          <textarea
            className={`${ui.input} ${styles.textarea}`}
            placeholder="e.g. Bring up my bench while keeping my back happy"
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
          />
        )}
      </Section>

      <div className={styles.form}>
        <a
          className={`${ui.primary} ${styles.bigLink}`}
          href={GEMINI_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={copy}
        >
          Copy & open Gemini
        </a>
        {status === 'copied' && <p className={styles.ok}>Copied — paste it into Gemini.</p>}
        {status === 'failed' && (
          <p className={styles.error}>Your browser blocked copying. Select the text below and copy it manually.</p>
        )}
        <div className={ui.grid2}>
          <button type="button" className={ui.secondary} onClick={copy}>
            Copy only
          </button>
          <button
            type="button"
            className={ui.secondary}
            onClick={() => downloadText(`iron-coaching-${today}.md`, prompt, 'text/markdown')}
          >
            Download .md
          </button>
        </div>
        <button
          type="button"
          className={ui.secondary}
          onClick={() => downloadText(`iron-export-${today}.csv`, buildCsv(data), 'text/csv')}
        >
          Download full history (.csv) to attach
        </button>
      </div>

      <Section title="Preview">
        <textarea
          className={`${ui.input} ${styles.preview}`}
          readOnly
          value={prompt}
          onFocus={(e) => e.target.select()}
        />
      </Section>

      <SupportLink />
    </div>
  )
}
