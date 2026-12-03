import { useMemo, useState } from 'react'
import type { AppData } from '../../data/appData'
import { useGroupData } from '../../data/groupData'
import { buildGroupInsights } from '../../data/groupInsights'
import { formatDuration, formatNumber, plural } from '../../domain/format'
import { bestsOf } from '../../domain/prs'
import type { ExerciseLog } from '../../domain/types'
import { Empty, Section } from '../../ui/common'
import ui from '../../ui/common.module.css'
import { COLORS } from '../../ui/constants'
import { LineChart, type Series } from '../../ui/LineChart'
import styles from './group.module.css'

const MEMBER_COLORS = [COLORS.accent, COLORS.blue, '#f97316', '#e879f9', '#22d3ee', COLORS.gold]

const fmtDay = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })

export default function Group({ data }: { data: AppData }) {
  const group = useGroupData()
  const insights = useMemo(() => (group.data ? buildGroupInsights(group.data, data) : null), [group.data, data])
  const exerciseNames = useMemo(() => new Map(data.exercises.map((e) => [e.id, e.name])), [data.exercises])
  const [picked, setPicked] = useState<number | null>(null)

  if (group.isPending) return <p className={ui.muted}>Loading the crew…</p>
  if (!insights) return <Empty>Couldn’t load the group. Check your connection.</Empty>

  const exerciseId = picked ?? insights.popularExercises[0] ?? null
  const colorOf = new Map(insights.members.map((m, i) => [m.id, MEMBER_COLORS[i % MEMBER_COLORS.length]]))
  const me = data.profile.id

  return (
    <div>
      <Section title="Wins this week">
        {insights.wins.length === 0 ? (
          <Empty>No PRs this week yet. Be the first.</Empty>
        ) : (
          <div className={styles.wins}>
            {insights.wins.map((w) => (
              <div key={`${w.memberId}-${w.exercise}-${w.date}`} className={styles.win}>
                <span className={`${ui.chip} ${ui.chipPr}`}>PR</span>
                <span className={styles.winName}>{w.name}</span>
                <span>{w.exercise}</span>
                <span className={ui.muted}>
                  {w.pr.kind === 'time' ? formatDuration(w.pr.value) : formatNumber(w.pr.value)}
                  {w.pr.kind === 'e1rm'
                    ? ' e1RM'
                    : w.pr.kind === 'reps'
                      ? ' reps'
                      : w.pr.kind === 'weight'
                        ? ' lbs'
                        : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section title="Streaks · 2+ sessions a week">
        <div className={ui.list}>
          {insights.members.map((m, i) => (
            <div key={m.id} className={`${styles.member} ${m.id === me ? styles.me : ''}`}>
              <span className={styles.rankNo}>{i + 1}</span>
              <span className={styles.dot} style={{ background: colorOf.get(m.id) }} />
              <span className={styles.memberName}>{m.name}</span>
              <span className={styles.memberMeta}>
                {m.streak.thisWeek}/2 this week · {plural(m.workoutsThisMonth, 'workout')} / 30d
              </span>
              <span className={styles.streakNo}>{m.streak.current}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Leaderboard">
        <select
          className={ui.select}
          value={exerciseId ?? ''}
          onChange={(e) => setPicked(Number(e.target.value))}
          aria-label="Leaderboard exercise"
        >
          {[...insights.logs.keys()]
            .sort((a, b) => (exerciseNames.get(a) ?? '').localeCompare(exerciseNames.get(b) ?? ''))
            .map((id) => (
              <option key={id} value={id}>
                {exerciseNames.get(id)}
              </option>
            ))}
        </select>
        {exerciseId !== null && (
          <Leaderboard byMember={insights.logs.get(exerciseId)} members={insights.members} colorOf={colorOf} me={me} />
        )}
      </Section>

      {exerciseId !== null && (
        <Compare byMember={insights.logs.get(exerciseId)} members={insights.members} colorOf={colorOf} />
      )}

      <Section title="Recent activity">
        <div className={ui.list}>
          {insights.feed.map(({ session, name, prCount }) => (
            <div key={session.id} className={styles.feedItem}>
              <span className={styles.dot} style={{ background: colorOf.get(session.profile_id) }} />
              <div className={styles.feedBody}>
                <p>
                  <strong>{name}</strong> · {session.routine?.name ?? 'Workout'}
                </p>
                <p className={ui.muted}>
                  {fmtDay(session.performed_on)} · {plural(session.session_exercises.length, 'exercise')}
                </p>
              </div>
              {prCount > 0 && <span className={`${ui.chip} ${ui.chipPr}`}>{prCount} PR</span>}
            </div>
          ))}
        </div>
      </Section>
    </div>
  )
}

type ByMember = Map<string, ExerciseLog[]> | undefined
type Members = ReturnType<typeof buildGroupInsights>['members']

function Leaderboard({
  byMember,
  members,
  colorOf,
  me,
}: {
  byMember: ByMember
  members: Members
  colorOf: Map<string, string>
  me: string
}) {
  if (!byMember?.size) return <Empty>Nobody has logged this yet.</Empty>
  const rows = members
    .filter((m) => byMember.has(m.id))
    .map((m) => {
      const b = bestsOf(byMember.get(m.id)!.filter((l) => !l.excludedReason))
      const weighted = b.e1rm > 0
      return {
        m,
        score: weighted ? b.e1rm : b.reps,
        label: weighted ? `${formatNumber(Math.round(b.e1rm))} e1RM` : `${formatNumber(b.reps)} reps`,
        ratio: weighted && m.bodyWeight ? `${(b.e1rm / m.bodyWeight).toFixed(2)}× BW` : '',
      }
    })
    .sort((a, b) => b.score - a.score)

  return (
    <div className={ui.list}>
      {rows.map((r, i) => (
        <div key={r.m.id} className={`${styles.member} ${r.m.id === me ? styles.me : ''}`}>
          <span className={styles.rankNo}>{i + 1}</span>
          <span className={styles.dot} style={{ background: colorOf.get(r.m.id) }} />
          <span className={styles.memberName}>{r.m.name}</span>
          <span className={styles.memberMeta}>{r.ratio}</span>
          <span className={styles.score}>{r.label}</span>
        </div>
      ))}
    </div>
  )
}

function Compare({
  byMember,
  members,
  colorOf,
}: {
  byMember: ByMember
  members: Members
  colorOf: Map<string, string>
}) {
  const chart = useMemo(() => {
    if (!byMember || byMember.size < 1) return null
    const dates = [...new Set([...byMember.values()].flatMap((logs) => logs.map((l) => l.performedOn)))].sort()
    const series: Series[] = members
      .filter((m) => byMember.has(m.id))
      .map((m) => {
        const perDay = new Map(byMember.get(m.id)!.map((l) => [l.performedOn, bestsOf([l])]))
        const weighted = [...perDay.values()].some((b) => b.e1rm > 0)
        return {
          label: m.name,
          color: colorOf.get(m.id)!,
          data: dates.map((d) => {
            const b = perDay.get(d)
            return b ? Math.round((weighted ? b.e1rm : b.reps) * 10) / 10 : null
          }),
        }
      })
    return { dates, series }
  }, [byMember, members, colorOf])

  if (!chart || chart.dates.length < 2) return null
  return (
    <Section title="Compare progress">
      <div className={`${ui.card} ${styles.chart}`}>
        <LineChart labels={chart.dates} series={chart.series} formatValue={(n) => formatNumber(n)} />
        <div className={styles.legend}>
          {chart.series.map((s) => (
            <span key={s.label}>
              <span className={styles.dot} style={{ background: s.color }} /> {s.label}
            </span>
          ))}
        </div>
      </div>
    </Section>
  )
}
