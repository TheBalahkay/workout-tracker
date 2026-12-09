import { useState } from 'react'
import type { AppData, RehabTrack } from '../../data/appData'
import type { Json } from '../../lib/database.types'
import { api, useApi } from '../../data/mutations'
import { localDate } from '../../domain/dates'
import { BODY_AREAS, REHAB_TEMPLATES, rehabSuggestion, type BodyArea, type RehabStep } from '../../domain/rehab'
import { BackHeader, Section, WipBadge } from '../../ui/common'
import ui from '../../ui/common.module.css'
import { PAIN_DISCLAIMER, PainPicker } from '../../ui/PainPicker'
import { RehabActions } from '../../ui/RehabActions'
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

export function Recovery({ data, onBack }: Props) {
  const [view, setView] = useState<'list' | 'custom' | string>('list')
  const track = data.rehabTracks.find((t) => t.id === view)

  if (view === 'custom') return <CustomTrack data={data} onDone={(id) => setView(id ?? 'list')} />
  if (track) return <TrackDetail data={data} track={track} onBack={() => setView('list')} />

  return (
    <div>
      <BackHeader title="Recovery" onBack={onBack} />
      <p className={styles.hint}>
        <WipBadge /> Recovery is a work in progress. Private to you — friends never see recovery or pain data.
      </p>

      {data.rehabTracks.length > 0 && (
        <Section title="Your active paths">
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
      )}

      <Section title="Start a recovery path">
        <RecoveryPathPicker data={data} onStarted={setView} />
        <button type="button" className={ui.secondary} onClick={() => setView('custom')}>
          + Build my own (e.g. a physio’s plan)
        </button>
      </Section>
      <p className={styles.disclaimer}>{PAIN_DISCLAIMER}</p>
    </div>
  )
}

/** One-tap preset paths grouped by body area. Starting one copies its steps into your own track. */
export function RecoveryPathPicker({
  data,
  onStarted,
  only,
}: {
  data: AppData
  onStarted: (trackId: string) => void
  only?: BodyArea
}) {
  const [busy, setBusy] = useState<string | null>(null)
  const active = new Set(data.rehabTracks.map((t) => t.template_key))
  const areas = BODY_AREAS.filter((a) => (!only || a.id === only) && REHAB_TEMPLATES.some((t) => t.bodyArea === a.id))

  return (
    <div className={styles.form}>
      {areas.map((area) => (
        <div key={area.id} className={styles.form}>
          <h4 className={ui.kicker}>{area.label}</h4>
          {REHAB_TEMPLATES.filter((t) => t.bodyArea === area.id).map((t) => (
            <article key={t.key} className={`${ui.card} ${styles.preset}`}>
              <p className={styles.menuTitle}>{t.title}</p>
              <p className={styles.presetSummary}>{t.summary}</p>
              <div className={styles.tagFilter}>
                {t.equipment.map((e) => (
                  <span key={e} className={`${ui.chip} ${ui.chipMuted}`}>
                    {e}
                  </span>
                ))}
                <span className={`${ui.chip} ${ui.chipMuted}`}>{t.steps.length} steps</span>
              </div>
              {t.source && (
                <p className={styles.hint}>
                  <a href={t.source.url} target="_blank" rel="noopener noreferrer" className={styles.sourceLink}>
                    {t.source.label} ↗
                  </a>{' '}
                  · not affiliated
                </p>
              )}
              {!t.reviewed && <p className={styles.hint}>Draft — check the steps against the source videos.</p>}
              <button
                type="button"
                className={ui.primary}
                disabled={busy !== null || active.has(t.key)}
                onClick={async () => {
                  setBusy(t.key)
                  try {
                    const id = await api.createRehabTrack({
                      profile_id: data.profile.id,
                      title: t.title,
                      body_area: t.bodyArea,
                      template_key: t.key,
                      steps: t.steps as unknown as Json[],
                      current_step: 0,
                      integration: t.defaultIntegration,
                      routine_ids: [],
                      started_on: localDate(),
                    })
                    onStarted(id)
                  } catch {
                    alert('Couldn’t start it — check your connection and try again.')
                  }
                  setBusy(null)
                }}
              >
                {active.has(t.key) ? 'Already active' : busy === t.key ? 'Starting…' : 'Start this path'}
              </button>
            </article>
          ))}
        </div>
      ))}
    </div>
  )
}

function CustomTrack({ data, onDone }: { data: AppData; onDone: (trackId?: string) => void }) {
  const [area, setArea] = useState<BodyArea>('shoulders')
  const [title, setTitle] = useState('')
  const [saving, setSaving] = useState(false)

  return (
    <div>
      <BackHeader title="Build my own" onBack={() => onDone()} />
      <div className={styles.form}>
        <label className={ui.label}>
          Name
          <input
            className={ui.input}
            placeholder="e.g. Physio plan — left shoulder"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label className={ui.label}>
          Body area
          <select className={ui.select} value={area} onChange={(e) => setArea(e.target.value as BodyArea)}>
            {BODY_AREAS.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </select>
        </label>
        <p className={styles.hint}>
          You’ll add the steps next. It starts as a warm-up in every workout; change that on the track.
        </p>
        <button
          type="button"
          className={ui.primary}
          disabled={!title.trim() || saving}
          onClick={async () => {
            setSaving(true)
            try {
              const id = await api.createRehabTrack({
                profile_id: data.profile.id,
                title: title.trim(),
                body_area: area,
                steps: [blankStep()] as unknown as Json[],
                integration: 'warmup',
                started_on: localDate(),
              })
              onDone(id)
            } catch {
              setSaving(false)
              alert('Couldn’t create it — try again.')
            }
          }}
        >
          {saving ? 'Creating…' : 'Create and add steps'}
        </button>
      </div>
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
          <div style={{ marginTop: 8 }}>
            <RehabActions
              disabled={log.isPending || update.isPending}
              canUp={track.current_step < track.steps.length - 1}
              canDown={track.current_step > 0}
              onAction={(action) =>
                log.mutate(
                  [
                    {
                      id: crypto.randomUUID(),
                      profile_id: data.profile.id,
                      track_id: track.id,
                      step_index: track.current_step,
                      logged_on: today,
                      completed: action !== 'down',
                      pain,
                      note:
                        [action === 'down' ? 'Flare-up' : null, note.trim() || null].filter(Boolean).join(' — ') ||
                        null,
                    },
                  ],
                  {
                    onSuccess: () => {
                      setPain(null)
                      setNote('')
                      if (action !== 'stay') setStep(track.current_step + (action === 'up' ? 1 : -1))
                    },
                  },
                )
              }
            />
            {step?.regress && <p className={styles.hint}>Flare-up plan: {step.regress}</p>}
          </div>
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
            onChange={(e) => update.mutate([track.id, { integration: e.target.value as Integration }])}
          >
            {INTEGRATIONS.map((i) => (
              <option key={i.id} value={i.id}>
                {i.label}
              </option>
            ))}
          </select>
        </label>
        {track.integration !== 'daily' && (
          <div className={ui.label}>
            Which workouts? (none = every workout)
            {data.routines.map((r) => (
              <label key={r.id} className={styles.check}>
                <input
                  type="checkbox"
                  checked={track.routine_ids.includes(r.id)}
                  onChange={(e) =>
                    update.mutate([
                      track.id,
                      {
                        routine_ids: e.target.checked
                          ? [...track.routine_ids, r.id]
                          : track.routine_ids.filter((x) => x !== r.id),
                      },
                    ])
                  }
                />
                {r.name}
              </label>
            ))}
          </div>
        )}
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
