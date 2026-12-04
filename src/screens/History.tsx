import { useMemo, useState } from 'react'
import type { AppData, AppIndex, Session } from '../data/appData'
import { downloadCsv } from '../data/exportCsv'
import { useGroupData } from '../data/groupData'
import { Comments } from './group/Comments'
import type { Insights } from '../data/insights'
import { api, useApi } from '../data/mutations'
import { addDays, localDate } from '../domain/dates'
import { formatDuration, formatNumber, formatSets, plural } from '../domain/format'
import type { PR } from '../domain/prs'
import { BackHeader, Empty, Segmented } from '../ui/common'
import ui from '../ui/common.module.css'
import { PR_EXCLUSION_REASONS } from '../ui/constants'
import styles from './History.module.css'

interface Props {
  data: AppData
  index: AppIndex
  insights: Insights
  onEdit: (session: Session) => void
}

const RANGES = [
  { id: 'all', label: 'All' },
  { id: '30', label: '30 days' },
  { id: '90', label: '90 days' },
] as const
type Range = (typeof RANGES)[number]['id']

const fmtDate = (iso: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', opts)

const PR_TEXT: Record<PR['kind'], string> = { weight: 'Weight PR', e1rm: 'e1RM PR', reps: 'Rep PR', time: 'Time PR' }

export function History({ data, index, insights, onEdit }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [range, setRange] = useState<Range>('all')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const cutoff = range === 'all' ? '' : addDays(localDate(), -Number(range))
    return data.sessions.filter(
      (s) =>
        s.performed_on >= cutoff &&
        (!q ||
          (s.routine?.name ?? '').toLowerCase().includes(q) ||
          s.session_exercises.some((se) => index.exercisesById.get(se.exercise_id)?.name.toLowerCase().includes(q))),
    )
  }, [data.sessions, index, query, range])

  const selected = data.sessions.find((s) => s.id === selectedId)
  if (selected) {
    return (
      <SessionDetail
        session={selected}
        data={data}
        index={index}
        insights={insights}
        onBack={() => setSelectedId(null)}
        onEdit={() => onEdit(selected)}
      />
    )
  }

  const months = new Map<string, Session[]>()
  for (const s of filtered) {
    const key = s.performed_on.slice(0, 7)
    months.set(key, [...(months.get(key) ?? []), s])
  }

  return (
    <div>
      <div className={styles.toolbar}>
        <input
          className={ui.input}
          type="search"
          placeholder="Search exercises or routines"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button
          type="button"
          className={ui.secondary}
          onClick={() => downloadCsv(data, `iron-export-${localDate()}.csv`)}
          aria-label="Export CSV"
        >
          Export
        </button>
      </div>
      <Segmented options={RANGES} value={range} onChange={setRange} />

      {filtered.length === 0 && <Empty>No workouts match.</Empty>}

      {[...months].map(([month, sessions]) => (
        <section key={month} className={styles.month}>
          <h3 className={ui.kicker}>
            {fmtDate(`${month}-01`, { month: 'long', year: 'numeric' })} · {plural(sessions.length, 'workout')}
          </h3>
          <div className={ui.list}>
            {sessions.map((s) => {
              const prs = insights.prsBySession.get(s.id) ?? 0
              const sets = s.session_exercises.reduce((n, se) => n + se.sets.length, 0)
              const names = s.session_exercises.map((se) => index.exercisesById.get(se.exercise_id)?.name ?? '?')
              return (
                <button key={s.id} type="button" className={styles.session} onClick={() => setSelectedId(s.id)}>
                  <div className={styles.dateBlock}>
                    <span className={styles.day}>{fmtDate(s.performed_on, { day: 'numeric' })}</span>
                    <span className={styles.weekday}>{fmtDate(s.performed_on, { weekday: 'short' })}</span>
                  </div>
                  <div className={styles.sessionBody}>
                    <div className={styles.sessionTitle}>
                      <span>{s.routine?.name ?? 'Workout'}</span>
                      {prs > 0 && <span className={`${ui.chip} ${ui.chipPr}`}>{prs} PR</span>}
                    </div>
                    <p className={styles.names}>{names.join(' · ')}</p>
                    <p className={ui.muted}>
                      {plural(s.session_exercises.length, 'exercise')} · {plural(sets, 'set')}
                    </p>
                  </div>
                </button>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}

function SessionDetail({
  session,
  data,
  index,
  insights,
  onBack,
  onEdit,
}: {
  session: Session
  data: AppData
  index: AppIndex
  insights: Insights
  onBack: () => void
  onEdit: () => void
}) {
  const remove = useApi(api.deleteSession)
  const tag = useApi(api.setPrExclusion)
  const group = useGroupData()
  const bodyWeight = data.bodyWeights.find((b) => b.measured_on === session.performed_on)?.weight_lbs

  return (
    <div>
      <BackHeader
        title={fmtDate(session.performed_on, { weekday: 'long', month: 'short', day: 'numeric' })}
        onBack={onBack}
      />
      <p className={styles.detailMeta}>
        {session.routine?.name ?? 'Workout'}
        {bodyWeight ? ` · ${formatNumber(bodyWeight)} lbs body weight` : ''}
      </p>

      <div className={styles.actions}>
        <button type="button" className={ui.primary} onClick={onEdit}>
          Edit workout
        </button>
        <button
          type="button"
          className={ui.danger}
          disabled={remove.isPending}
          onClick={() =>
            confirm('Delete this workout? This cannot be undone.') && remove.mutate([session.id], { onSuccess: onBack })
          }
        >
          Delete
        </button>
      </div>

      <div className={ui.list}>
        {session.session_exercises.map((se) => {
          const config = index.config(se.exercise_id)
          if (!config) return null
          const prs = insights.prsByLoggedExercise.get(se.id) ?? []
          return (
            <article key={se.id} className={ui.card}>
              <div className={styles.exHead}>
                <h3 className={styles.exName}>{config.name}</h3>
                {prs.map((pr) => (
                  <span key={pr.kind} className={`${ui.chip} ${ui.chipPr}`}>
                    {PR_TEXT[pr.kind]}
                  </span>
                ))}
              </div>
              <p className={styles.summary}>
                {formatSets(
                  config,
                  se.sets.map((x) => ({ reps: x.reps, weight: x.weight, durationSec: x.duration_sec })),
                )}
              </p>
              <ol className={styles.sets}>
                {se.sets.map((x) => (
                  <li key={x.id}>
                    <span className={ui.muted}>Set {x.set_number}</span>
                    <span>
                      {config.unit === 'sec'
                        ? formatDuration(x.duration_sec)
                        : `${x.weight ? formatNumber(x.weight) : config.unit === 'bw' ? 'BW' : '—'} × ${formatNumber(x.reps)}`}
                      {x.rir !== null && <span className={ui.muted}> · RIR {x.rir}</span>}
                    </span>
                  </li>
                ))}
              </ol>
              {se.notes && <p className={styles.notes}>{se.notes}</p>}
              <label className={styles.tag}>
                <span>Count for PRs</span>
                <select
                  className={ui.select}
                  value={se.pr_excluded_reason ?? ''}
                  disabled={tag.isPending}
                  onChange={(e) => tag.mutate([se.id, e.target.value || null])}
                >
                  <option value="">Yes — counts toward PRs</option>
                  {PR_EXCLUSION_REASONS.map((r) => (
                    <option key={r} value={r}>
                      No — {r}
                    </option>
                  ))}
                </select>
              </label>
            </article>
          )
        })}
      </div>

      {group.data && (
        <Comments
          sessionId={session.id}
          sessionOwnerId={data.profile.id}
          comments={group.data.comments.filter((c) => c.session_id === session.id)}
          me={data.profile.id}
          names={new Map(group.data.profiles.map((p) => [p.id, p.display_name]))}
          lifts={session.session_exercises.map((se) => ({ id: se.id, name: index.name(se.exercise_id) }))}
        />
      )}
    </div>
  )
}
