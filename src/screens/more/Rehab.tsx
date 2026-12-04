import { useState } from 'react'
import type { AppData, RehabTrack } from '../../data/appData'
import type { Json } from '../../lib/database.types'
import { api, useApi } from '../../data/mutations'
import { localDate } from '../../domain/dates'
import { BODY_AREAS, REHAB_TEMPLATES, rehabSuggestion, type BodyArea, type RehabStep } from '../../domain/rehab'
import { BackHeader, Empty, Section, WipBadge } from '../../ui/common'
import ui from '../../ui/common.module.css'
import { PAIN_DISCLAIMER, PainPicker } from '../../ui/PainPicker'
import styles from './more.module.css'

const INTEGRATIONS = [
  { id: 'warmup', label: 'Warm-up', sub: 'Added to the start of chosen workouts' },
  { id: 'finisher', label: 'Finisher', sub: 'Added to the end of chosen workouts' },
  { id: 'daily', label: 'Daily micro-routine', sub: 'Shown on Today every day' },
] as const
type Integration = (typeof INTEGRATIONS)[number]['id']

const areaLabel = (id: string) => BODY_AREAS.find((a) => a.id === id)?.label ?? id
const blankStep = (): RehabStep => ({ name: '', prescription: '', advance: '', regress: '' })

interface Props {
  data: AppData
  onBack: () => void
}

export function Rehab({ data, onBack }: Props) {
  const [view, setView] = useState<'list' | 'new' | string>('list')
  const track = data.rehabTracks.find((t) => t.id === view)

  if (view === 'new') return <Wizard data={data} onDone={(id) => setView(id ?? 'list')} />
  if (track) return <TrackDetail data={data} track={track} onBack={() => setView('list')} />

  return (
    <div>
      <BackHeader
        title="Rehab"
        onBack={onBack}
        action={
          <button type="button" className={styles.linkButton} onClick={() => setView('new')}>
            + New
          </button>
        }
      />
      <p className={styles.hint}>
        <WipBadge /> Rehab is a work in progress — the ladders are placeholders we’re still shaping. Private to you;
        friends never see rehab or pain data. You can also tag any routine “rehab” to build a full rehab session.
      </p>
      <Section title="Your tracks">
        {data.rehabTracks.length === 0 && (
          <Empty>No rehab tracks yet. Start one for a body part that needs care.</Empty>
        )}
        <div className={ui.list}>
          {data.rehabTracks.map((t) => {
            const step = t.steps[t.current_step]
            return (
              <button key={t.id} type="button" className={ui.row} onClick={() => setView(t.id)}>
                <div className={styles.menuText}>
                  <span className={styles.menuTitle}>{t.title}</span>
                  <span className={ui.muted}>
                    Step {t.current_step + 1}/{t.steps.length}: {step?.name || 'unnamed'} ·{' '}
                    {INTEGRATIONS.find((i) => i.id === t.integration)?.label}
                  </span>
                </div>
                <span className={styles.chevron}>›</span>
              </button>
            )
          })}
        </div>
      </Section>
      <p className={styles.disclaimer}>{PAIN_DISCLAIMER}</p>
    </div>
  )
}

function Wizard({ data, onDone }: { data: AppData; onDone: (trackId?: string) => void }) {
  const [step, setStep] = useState(1)
  const [area, setArea] = useState<BodyArea>('lower_back')
  const [baseline, setBaseline] = useState<number | null>(null)
  const [equipment, setEquipment] = useState('')
  const [templateKey, setTemplateKey] = useState<string | null>(
    () => REHAB_TEMPLATES.find((t) => t.bodyArea === 'lower_back')?.key ?? null,
  )
  const [startStep, setStartStep] = useState(0)
  const [integration, setIntegration] = useState<Integration>('warmup')
  const [routineIds, setRoutineIds] = useState<string[]>([])
  const [title, setTitle] = useState('')
  const [saving, setSaving] = useState(false)

  const templates = REHAB_TEMPLATES.filter((t) => t.bodyArea === area)
  const template = REHAB_TEMPLATES.find((t) => t.key === templateKey) ?? null
  const steps = template?.steps ?? [blankStep()]

  async function create() {
    setSaving(true)
    try {
      const id = await api.createRehabTrack({
        profile_id: data.profile.id,
        title: title.trim() || template?.title || `${areaLabel(area)} rehab`,
        body_area: area,
        template_key: template?.key ?? null,
        steps: steps as unknown as Json[],
        current_step: Math.min(startStep, steps.length - 1),
        baseline_pain: baseline,
        equipment: equipment.trim() || null,
        integration,
        routine_ids: integration === 'daily' ? [] : routineIds,
        started_on: localDate(),
      })
      onDone(id)
    } catch {
      setSaving(false)
      alert('Couldn’t create the track — check your connection and try again.')
    }
  }

  return (
    <div>
      <BackHeader title={`New rehab · ${step}/4`} onBack={() => (step === 1 ? onDone() : setStep(step - 1))} />

      {step === 1 && (
        <div className={styles.form}>
          <label className={ui.label}>
            Body area
            <select
              className={ui.select}
              value={area}
              onChange={(e) => {
                const next = e.target.value as BodyArea
                setArea(next)
                setTemplateKey(REHAB_TEMPLATES.find((t) => t.bodyArea === next)?.key ?? null)
                setStartStep(0)
              }}
            >
              {BODY_AREAS.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>
          </label>
          <div className={ui.label}>
            How does it feel day to day right now?
            <PainPicker value={baseline} onChange={setBaseline} />
          </div>
          <label className={ui.label}>
            Equipment you have (optional)
            <input
              className={ui.input}
              placeholder="e.g. bands, back extension bench, dumbbells"
              value={equipment}
              onChange={(e) => setEquipment(e.target.value)}
            />
          </label>
          <button type="button" className={ui.primary} onClick={() => setStep(2)}>
            Next
          </button>
        </div>
      )}

      {step === 2 && (
        <div className={styles.form}>
          <p className={styles.hint}>
            Starter ladders are placeholders built from general principles — edit any step later.
          </p>
          <div className={ui.list}>
            {templates.map((t) => (
              <button
                key={t.key}
                type="button"
                className={`${ui.row} ${templateKey === t.key ? styles.chosen : ''}`}
                onClick={() => {
                  setTemplateKey(t.key)
                  setStartStep(0)
                }}
              >
                <div className={styles.menuText}>
                  <span className={styles.menuTitle}>{t.title}</span>
                  <span className={ui.muted}>{t.summary}</span>
                </div>
              </button>
            ))}
            <button
              type="button"
              className={`${ui.row} ${templateKey === null ? styles.chosen : ''}`}
              onClick={() => setTemplateKey(null)}
            >
              <div className={styles.menuText}>
                <span className={styles.menuTitle}>Build my own</span>
                <span className={ui.muted}>Start with one blank step — good for a physio’s plan</span>
              </div>
            </button>
          </div>
          {template && (
            <Section title="Where should you start?">
              <ol className={styles.ladder}>
                {template.steps.map((s, i) => (
                  <li key={s.name}>
                    <button
                      type="button"
                      className={`${styles.ladderStep} ${startStep === i ? styles.chosen : ''}`}
                      onClick={() => setStartStep(i)}
                    >
                      <strong>
                        {i + 1}. {s.name}
                      </strong>
                      <span>{s.prescription}</span>
                    </button>
                  </li>
                ))}
              </ol>
              <p className={styles.hint}>When in doubt, start lower — it’s easy to step up.</p>
            </Section>
          )}
          <button type="button" className={ui.primary} onClick={() => setStep(3)}>
            Next
          </button>
        </div>
      )}

      {step === 3 && (
        <div className={styles.form}>
          <div className={ui.list}>
            {INTEGRATIONS.map((i) => (
              <button
                key={i.id}
                type="button"
                className={`${ui.row} ${integration === i.id ? styles.chosen : ''}`}
                onClick={() => setIntegration(i.id)}
              >
                <div className={styles.menuText}>
                  <span className={styles.menuTitle}>{i.label}</span>
                  <span className={ui.muted}>{i.sub}</span>
                </div>
              </button>
            ))}
          </div>
          {integration !== 'daily' && (
            <Section title="Which workouts? (none = every workout)">
              {data.routines.map((r) => (
                <label key={r.id} className={styles.check}>
                  <input
                    type="checkbox"
                    checked={routineIds.includes(r.id)}
                    onChange={(e) =>
                      setRoutineIds((ids) => (e.target.checked ? [...ids, r.id] : ids.filter((x) => x !== r.id)))
                    }
                  />
                  {r.name}
                </label>
              ))}
            </Section>
          )}
          <button type="button" className={ui.primary} onClick={() => setStep(4)}>
            Next
          </button>
        </div>
      )}

      {step === 4 && (
        <div className={styles.form}>
          <label className={ui.label}>
            Name
            <input
              className={ui.input}
              placeholder={template?.title ?? `${areaLabel(area)} rehab`}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <div className={ui.card}>
            <p>
              <strong>Starting at:</strong> {steps[Math.min(startStep, steps.length - 1)].name || 'your first step'}
            </p>
            <p className={ui.muted}>
              {INTEGRATIONS.find((i) => i.id === integration)?.label}
              {integration !== 'daily' &&
                ` · ${routineIds.length ? routineIds.map((id) => data.routines.find((r) => r.id === id)?.name).join(', ') : 'every workout'}`}
            </p>
            <p className={styles.hint}>
              After each session you’ll rate discomfort 0–10. Two comfortable sessions (2/10 or less) suggest stepping
              up; a spike suggests easing off. You always decide.
            </p>
          </div>
          <p className={styles.disclaimer}>{PAIN_DISCLAIMER}</p>
          <button type="button" className={ui.primary} disabled={saving} onClick={create}>
            {saving ? 'Creating…' : 'Start rehab track'}
          </button>
        </div>
      )}
    </div>
  )
}

function TrackDetail({ data, track, onBack }: { data: AppData; track: RehabTrack; onBack: () => void }) {
  const update = useApi(api.updateRehabTrack)
  const log = useApi(api.logRehab)
  const [editing, setEditing] = useState(false)
  const [pain, setPain] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const [today] = useState(() => localDate())

  const logs = data.rehabLogs.filter((l) => l.track_id === track.id)
  const step = track.steps[track.current_step]
  const suggestion = rehabSuggestion(
    logs.map((l) => ({ stepIndex: l.step_index, completed: l.completed, pain: l.pain, loggedOn: l.logged_on })),
    track.current_step,
    track.steps.length,
  )
  const setStep = (n: number) =>
    update.mutate([track.id, { current_step: Math.max(0, Math.min(track.steps.length - 1, n)) }])
  const loggedToday = logs.some((l) => l.logged_on === today && l.step_index === track.current_step)

  if (editing) return <StepsEditor track={track} onDone={() => setEditing(false)} />

  return (
    <div>
      <BackHeader title={track.title} onBack={onBack} />
      <p className={styles.hint}>
        {areaLabel(track.body_area)} · {INTEGRATIONS.find((i) => i.id === track.integration)?.label} · started{' '}
        {track.started_on}
      </p>

      <section className={`${ui.card} ${styles.stepCard}`}>
        <div className={styles.stepNav}>
          <button type="button" disabled={track.current_step === 0} onClick={() => setStep(track.current_step - 1)}>
            ‹
          </button>
          <span>
            Step {track.current_step + 1} of {track.steps.length}
          </span>
          <button
            type="button"
            disabled={track.current_step >= track.steps.length - 1}
            onClick={() => setStep(track.current_step + 1)}
          >
            ›
          </button>
        </div>
        <h3 className={styles.stepName}>{step?.name || 'Unnamed step'}</h3>
        {step?.prescription && <p className={styles.stepRx}>{step.prescription}</p>}
        {step?.advance && (
          <p>
            <strong>Step up when:</strong> {step.advance}
          </p>
        )}
        {step?.regress && (
          <p>
            <strong>If it flares:</strong> {step.regress}
          </p>
        )}
        {step?.url && (
          <a href={step.url} target="_blank" rel="noopener noreferrer" className={styles.linkButton}>
            Watch / read reference ↗
          </a>
        )}
      </section>

      {suggestion && (
        <div className={`${styles.suggestion} ${styles[suggestion.kind]}`}>
          <p>{suggestion.message}</p>
          {suggestion.kind === 'advance' && (
            <button type="button" className={ui.primary} onClick={() => setStep(track.current_step + 1)}>
              Move to step {track.current_step + 2}
            </button>
          )}
          {suggestion.kind === 'step-back' && (
            <button type="button" className={ui.secondary} onClick={() => setStep(track.current_step - 1)}>
              Go back to step {track.current_step}
            </button>
          )}
        </div>
      )}

      <Section title={loggedToday ? 'Logged today ✓' : 'Log today'}>
        <div className={ui.card}>
          <p className={styles.hint}>Discomfort during or after (0–10)</p>
          <PainPicker value={pain} onChange={setPain} />
          <input
            className={ui.input}
            style={{ marginTop: 8 }}
            placeholder="Note (optional)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <button
            type="button"
            className={ui.primary}
            style={{ width: '100%', marginTop: 8 }}
            disabled={log.isPending}
            onClick={() =>
              log.mutate(
                [
                  {
                    id: crypto.randomUUID(),
                    profile_id: data.profile.id,
                    track_id: track.id,
                    step_index: track.current_step,
                    logged_on: today,
                    completed: true,
                    pain,
                    note: note.trim() || null,
                  },
                ],
                {
                  onSuccess: () => {
                    setPain(null)
                    setNote('')
                  },
                },
              )
            }
          >
            Done — log it
          </button>
        </div>
      </Section>

      <Section title="Recent sessions">
        {logs.length === 0 && <p className={ui.muted}>Nothing logged yet.</p>}
        <ul className={styles.logList}>
          {logs.slice(0, 12).map((l) => (
            <li key={l.id}>
              <span>{l.logged_on}</span>
              <span className={ui.muted}>Step {l.step_index + 1}</span>
              <span>{l.pain === null ? '—' : `${l.pain}/10`}</span>
            </li>
          ))}
        </ul>
      </Section>

      <div className={styles.form}>
        <button type="button" className={ui.secondary} onClick={() => setEditing(true)}>
          Edit steps
        </button>
        <label className={ui.label}>
          Fits into my training as
          <select
            className={ui.select}
            value={track.integration}
            onChange={(e) => update.mutate([track.id, { integration: e.target.value }])}
          >
            {INTEGRATIONS.map((i) => (
              <option key={i.id} value={i.id}>
                {i.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className={ui.danger}
          onClick={() =>
            confirm(`End “${track.title}”? Your logs are kept.`) &&
            update.mutate([track.id, { archived_at: new Date().toISOString() }], { onSuccess: onBack })
          }
        >
          End this track
        </button>
      </div>
      <p className={styles.disclaimer}>{PAIN_DISCLAIMER}</p>
    </div>
  )
}

function StepsEditor({ track, onDone }: { track: RehabTrack; onDone: () => void }) {
  const [steps, setSteps] = useState<RehabStep[]>(track.steps.length ? track.steps : [blankStep()])
  const save = useApi(api.updateRehabTrack)
  const set = (i: number, patch: Partial<RehabStep>) =>
    setSteps((all) => all.map((s, j) => (j === i ? { ...s, ...patch } : s)))

  return (
    <div>
      <BackHeader title="Edit steps" onBack={onDone} />
      <div className={ui.list}>
        {steps.map((s, i) => (
          <div key={i} className={`${ui.card} ${styles.form}`}>
            <div className={styles.itemHead}>
              <span className={styles.itemNo}>{i + 1}</span>
              <span className={styles.itemName}>{s.name || 'New step'}</span>
              <button
                type="button"
                disabled={steps.length <= 1}
                onClick={() => setSteps((all) => all.filter((_, j) => j !== i))}
                aria-label="Remove step"
              >
                ✕
              </button>
            </div>
            <input
              className={ui.input}
              placeholder="Exercise / step name"
              value={s.name}
              onChange={(e) => set(i, { name: e.target.value })}
            />
            <input
              className={ui.input}
              placeholder="Prescription, e.g. 3 × 30 s hold"
              value={s.prescription}
              onChange={(e) => set(i, { prescription: e.target.value })}
            />
            <input
              className={ui.input}
              placeholder="Step up when…"
              value={s.advance}
              onChange={(e) => set(i, { advance: e.target.value })}
            />
            <input
              className={ui.input}
              placeholder="If it flares…"
              value={s.regress}
              onChange={(e) => set(i, { regress: e.target.value })}
            />
            <input
              className={ui.input}
              type="url"
              placeholder="Video or reference link (optional)"
              value={s.url ?? ''}
              onChange={(e) => set(i, { url: e.target.value || undefined })}
            />
          </div>
        ))}
      </div>
      <div className={styles.form} style={{ marginTop: 12 }}>
        <button type="button" className={ui.secondary} onClick={() => setSteps((all) => [...all, blankStep()])}>
          + Add step
        </button>
        <button
          type="button"
          className={ui.primary}
          disabled={save.isPending || steps.some((s) => !s.name.trim())}
          onClick={() =>
            save.mutate(
              [
                track.id,
                {
                  steps: steps as unknown as Json[],
                  current_step: Math.min(track.current_step, steps.length - 1),
                },
              ],
              { onSuccess: onDone },
            )
          }
        >
          Save steps
        </button>
      </div>
    </div>
  )
}
