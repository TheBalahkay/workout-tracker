import { useMemo, useState } from 'react'
import { volumeSettings, type AppData, type AppIndex } from '../../data/appData'
import { muscleRanks, type Insights } from '../../data/insights'
import { api, useApi } from '../../data/mutations'
import { addDays, localDate, weekStart } from '../../domain/dates'
import { formatNumber } from '../../domain/format'
import { MUSCLE_LABEL, type MuscleId } from '../../domain/muscles'
import { painNotes } from '../../domain/pain'
import { LEVELS } from '../../domain/standards'
import { analyzeVolume, type MuscleVolume, type VolumeSettings, type VolumeStatus } from '../../domain/volume'
import { BodyMap } from '../../ui/BodyMap'
import { ProgressBar, RankChip, Section, Segmented } from '../../ui/common'
import ui from '../../ui/common.module.css'
import { RANK_COLORS, rankColor, UNRANKED_COLOR, VOLUME_COLORS } from '../../ui/constants'
import { Stepper } from '../../ui/Stepper'
import styles from './progress.module.css'

const MODES = [
  { id: 'volume', label: 'Weekly volume' },
  { id: 'rank', label: 'Strength rank' },
] as const
type Mode = (typeof MODES)[number]['id']

const STATUS_LABEL: Record<VolumeStatus, string> = {
  untrained: '0 sets',
  below: 'Below target',
  met: 'On target',
  heavy: 'Heavy',
}
const STATUS_ORDER: VolumeStatus[] = ['untrained', 'below', 'heavy', 'met']

const fmtWeek = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

interface Props {
  data: AppData
  index: AppIndex
  insights: Insights
}

export function Muscles({ data, index, insights }: Props) {
  const [today] = useState(() => localDate())
  const thisWeek = weekStart(today)
  const [week, setWeek] = useState(thisWeek)
  const [mode, setMode] = useState<Mode>('volume')
  const [selected, setSelected] = useState<MuscleId | null>(null)
  const settings = useMemo(() => volumeSettings(data), [data])

  const volume = useMemo(
    () => analyzeVolume(index.volumeEntries, index.weightsFor, settings, week, addDays(week, 6)),
    [index, settings, week],
  )
  const byId = new Map(volume.map((m) => [m.id, m]))
  const ranks = useMemo(() => muscleRanks(insights, index), [insights, index])
  const lastTrainedWeek = data.sessions[0] ? weekStart(data.sessions[0].performed_on) : null
  const empty = volume.every((m) => m.sets === 0)
  const notes = useMemo(
    () =>
      painNotes(
        data.painLogs.map((l) => ({ exerciseId: l.exercise_id, loggedOn: l.logged_on, rating: l.rating })),
        index.performedDates,
        index.name,
        index.weightsFor,
        today,
      ),
    [data.painLogs, index, today],
  )

  const colorOf = (m: MuscleId) =>
    mode === 'volume'
      ? VOLUME_COLORS[byId.get(m)!.status]
      : ranks.has(m)
        ? rankColor(ranks.get(m)!.level)
        : UNRANKED_COLOR
  const counts = STATUS_ORDER.map((s) => [s, volume.filter((m) => m.status === s).length] as const)
  const sorted = [...volume].sort(
    (a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) || a.sets - b.sets,
  )
  const inspected = selected ? byId.get(selected)! : null

  return (
    <>
      <div className={styles.weekNav}>
        <button type="button" onClick={() => setWeek(addDays(week, -7))} aria-label="Previous week">
          ‹
        </button>
        <div>
          <p className={styles.weekLabel}>{week === thisWeek ? 'This week' : `Week of ${fmtWeek(week)}`}</p>
          <p className={ui.muted}>
            {fmtWeek(week)} – {fmtWeek(addDays(week, 6))}
          </p>
        </div>
        <button
          type="button"
          disabled={week >= thisWeek}
          onClick={() => setWeek(addDays(week, 7))}
          aria-label="Next week"
        >
          ›
        </button>
      </div>
      {empty && lastTrainedWeek && lastTrainedWeek !== week && (
        <button type="button" className={`${ui.secondary} ${styles.jump}`} onClick={() => setWeek(lastTrainedWeek)}>
          No training this week — jump to week of {fmtWeek(lastTrainedWeek)}
        </button>
      )}

      <Segmented options={MODES} value={mode} onChange={setMode} />

      <div className={ui.card}>
        <BodyMap colorOf={colorOf} selected={selected} onSelect={(m) => setSelected(m === selected ? null : m)} />
        <div className={styles.mapLegend}>
          {mode === 'volume'
            ? counts.map(([s, n]) => (
                <span key={s}>
                  <span className={styles.swatch} style={{ background: VOLUME_COLORS[s] }} />
                  {STATUS_LABEL[s]} · {n}
                </span>
              ))
            : LEVELS.map((l, i) => (
                <span key={l}>
                  <span className={styles.swatch} style={{ background: RANK_COLORS[i] }} />
                  {l}
                </span>
              ))}
        </div>
        {!inspected && <p className={styles.hint}>Tap a muscle for details.</p>}
      </div>

      {inspected && (
        <Inspector
          muscle={inspected}
          settings={settings}
          rank={ranks.get(inspected.id) ?? null}
          painNote={notes.find((n) => n.muscle === inspected.id)?.message}
        />
      )}

      <Section title={`Every muscle · target ${settings.mvd}+ sets`}>
        <div className={ui.list}>
          {sorted.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`${ui.row} ${styles.muscleRow}`}
              onClick={() => {
                setSelected(m.id)
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
            >
              <div className={styles.liftBody}>
                <span className={styles.liftName}>{MUSCLE_LABEL[m.id]}</span>
                <ProgressBar value={m.sets / settings.heavy} color={VOLUME_COLORS[m.status]} />
                <span className={styles.liftMeta}>
                  {formatNumber(m.sets)} sets · {m.sessions} day{m.sessions === 1 ? '' : 's'}
                  {m.status === 'below' && ` · ${formatNumber(m.deficit)} to go`}
                  {m.sessions === 1 && m.status !== 'untrained' && ' · 1x/wk'}
                </span>
              </div>
              <span className={styles.statusTag} style={{ color: VOLUME_COLORS[m.status] }}>
                {STATUS_LABEL[m.status]}
              </span>
            </button>
          ))}
        </div>
      </Section>

      <VolumeSettingsCard data={data} settings={settings} />
    </>
  )
}

function Inspector({
  muscle,
  settings,
  rank,
  painNote,
}: {
  muscle: MuscleVolume
  settings: VolumeSettings
  rank: { level: number; lift: string } | null
  painNote?: string
}) {
  const advice: Record<VolumeStatus, string> = {
    untrained: `Nothing logged this week. Add a movement that trains your ${MUSCLE_LABEL[muscle.id].toLowerCase()}.`,
    below: `${formatNumber(muscle.deficit)} more hard sets reaches the ${settings.mvd}-set minimum.`,
    met: muscle.sessions === 1 ? 'On target — consider splitting it over 2 days for better frequency.' : 'On target.',
    heavy: `Above ${settings.heavy} sets. If recovery or time is tight, this is a good place to trim.`,
  }
  return (
    <section className={`${ui.card} ${styles.inspector}`}>
      <div className={styles.standardHead}>
        <h3 className={styles.inspectorTitle}>{MUSCLE_LABEL[muscle.id]}</h3>
        {rank && <RankChip level={rank.level} label={rank.level >= 0 ? LEVELS[rank.level] : 'Untrained'} />}
      </div>
      <p className={styles.inspectorSets}>
        <span style={{ color: VOLUME_COLORS[muscle.status] }}>{formatNumber(muscle.sets)}</span> fractional sets ·{' '}
        {muscle.sessions} day{muscle.sessions === 1 ? '' : 's'}
      </p>
      <p>{advice[muscle.status]}</p>
      {rank && <p className={ui.muted}>Rank from {rank.lift}.</p>}
      {muscle.contributors.length > 0 && (
        <ul className={styles.contributors}>
          {muscle.contributors.map((c) => (
            <li key={c.exerciseId}>
              <span>{c.name}</span>
              <span className={ui.muted}>
                {c.sets} sets × {c.weight} = {formatNumber(c.fractional)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {painNote && <p className={styles.painNote}>{painNote}</p>}
    </section>
  )
}

function VolumeSettingsCard({ data, settings }: { data: AppData; settings: VolumeSettings }) {
  const save = useApi(api.updateProfile)
  const update = (patch: Partial<VolumeSettings>) =>
    save.mutate([
      data.profile.id,
      { preferences: { ...(data.profile.preferences as object), volume: { ...settings, ...patch } } },
    ])

  return (
    <Section title="Volume settings">
      <div className={ui.card}>
        <div className={ui.grid2}>
          <label className={ui.label}>
            Minimum sets / week
            <Stepper
              label="Minimum sets per week"
              value={settings.mvd}
              step={1}
              min={1}
              onChange={(v) => v && update({ mvd: v })}
            />
          </label>
          <label className={ui.label}>
            Heavy above
            <Stepper
              label="Heavy threshold"
              value={settings.heavy}
              step={1}
              min={settings.mvd + 1}
              onChange={(v) => v && update({ heavy: v })}
            />
          </label>
        </div>
        <label className={styles.toggle}>
          <input type="checkbox" checked={settings.hardOnly} onChange={(e) => update({ hardOnly: e.target.checked })} />
          Only count hard sets (RIR 3 or less)
        </label>
        <p className={styles.hint}>
          Primary mover = 1 set, secondary = ½ set. Around 4 hard sets a week per muscle is a common minimum for
          maintaining and building; adjust to suit you. Edit an exercise’s muscles in More → Exercise library.
        </p>
      </div>
    </Section>
  )
}
