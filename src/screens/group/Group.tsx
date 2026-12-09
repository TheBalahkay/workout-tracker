import { useEffect, useMemo, useState } from 'react'
import type { AppData, AppIndex } from '../../data/appData'
import { memberConfig, useGroupData } from '../../data/groupData'
import { buildGroupInsights } from '../../data/groupInsights'
import { formatDuration, formatNumber, plural } from '../../domain/format'
import { bestsOf } from '../../domain/prs'
import { improvement } from '../../domain/compare'
import type { ExerciseLog, Unit } from '../../domain/types'
import { Empty, Section, Segmented } from '../../ui/common'
import ui from '../../ui/common.module.css'
import { COLORS } from '../../ui/constants'
import { LineChart, type Series } from '../../ui/LineChart'
import { CrewManage, CrewSection } from './Crew'
import { ProfilePage } from './ProfilePage'
import { Reactions } from './Reactions'
import { groupGameData } from '../../data/groupGame'
import { mainCrew, myCrews } from '../../domain/crews'
import { sharedLifts } from '../../domain/game'
import { addDays, localDate } from '../../domain/dates'
import { SessionView } from './SessionView'
import styles from './group.module.css'

const SECTIONS = [
  { id: 'feed', label: 'Feed' },
  { id: 'crew', label: 'Crew' },
  { id: 'progress', label: 'Progress' },
] as const
type GroupSection = (typeof SECTIONS)[number]['id']

const BOARDS = [
  { id: 'improvement', label: '% improvement' },
  { id: 'best', label: 'Best lift' },
] as const
type Board = (typeof BOARDS)[number]['id']

const MEMBER_COLORS = [COLORS.accent, COLORS.blue, '#f97316', '#e879f9', '#22d3ee', COLORS.pr]

const fmtDay = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })

export default function Group({
  data,
  index,
  onStartWorkout,
}: {
  data: AppData
  index: AppIndex
  onStartWorkout: () => void
}) {
  const group = useGroupData()
  const insights = useMemo(() => (group.data ? buildGroupInsights(group.data, data) : null), [group.data, data])
  const exerciseNames = useMemo(() => new Map(data.exercises.map((e) => [e.id, e.name])), [data.exercises])
  // Kept while you open a workout or profile, so Back returns to the same sub-tab.
  const [section, setSection] = useState<GroupSection>('feed')
  // Improvement (you vs. your own start) is the default; absolute bests are opt-in.
  const [board, setBoard] = useState<Board>('improvement')
  const exerciseUnits = useMemo(() => new Map(data.exercises.map((e) => [e.id, e.unit as Unit])), [data.exercises])
  const unitOf = (id: number) => exerciseUnits.get(id)
  const configFor = useMemo(
    () => (group.data ? memberConfig(group.data, new Map(data.exercises.map((e) => [e.id, e]))) : () => null),
    [group.data, data.exercises],
  )
  // null = auto-rotate. Component state, so reopening the tab always starts on auto again.
  const [picked, setPicked] = useState<number | null>(null)
  const [rotation, setRotation] = useState(0)
  const rotationList = useMemo(() => {
    if (!group.data || !insights) return []
    const shared = sharedLifts(groupGameData(group.data, data).sessions, addDays(localDate(), -14))
    return [...new Set([...shared, ...insights.popularExercises])].slice(0, 8)
  }, [group.data, data, insights])
  useEffect(() => {
    if (section !== 'progress' || picked !== null || rotationList.length < 2) return
    const id = setInterval(() => setRotation((r) => r + 1), 6000)
    return () => clearInterval(id)
  }, [section, picked, rotationList.length])
  const [view, setView] = useState<{ kind: 'session' | 'profile' | 'crew'; id: string; comment?: boolean } | null>(null)
  // Picked crew for this visit; null = your main crew.
  const [crewId, setCrewId] = useState<string | null>(null)

  if (group.isPending) return <p className={ui.muted}>Loading the crew…</p>
  if (!insights || !group.data) return <Empty>Couldn’t load the group. Check your connection.</Empty>

  const openSession = (id: string, comment = false) => {
    setView({ kind: 'session', id, comment })
    window.scrollTo({ top: 0 })
  }
  const openProfile = (id: string) => {
    setView({ kind: 'profile', id })
    window.scrollTo({ top: 0 })
  }
  const viewed = view?.kind === 'session' ? group.data.sessions.find((s) => s.id === view.id) : null
  if (viewed) {
    return (
      <SessionView
        session={viewed}
        group={group.data}
        insights={insights}
        data={data}
        index={index}
        onStartWorkout={onStartWorkout}
        scrollToComments={view?.comment}
        onBack={() => setView(null)}
        onOpenProfile={openProfile}
      />
    )
  }
  const me = data.profile.id
  const crews = myCrews(group.data.crews, me)
  const main = mainCrew(group.data.crews, me, (data.profile.preferences as { mainCrew?: string } | null)?.mainCrew)
  const crew = crews.find((c) => c.id === crewId) ?? main
  const managed = view?.kind === 'crew' ? crews.find((c) => c.id === view.id) : null
  if (managed) {
    return (
      <CrewManage
        group={group.data}
        data={data}
        crew={managed}
        crewCount={crews.length}
        isMain={managed.id === main?.id}
        onBack={() => setView(null)}
        onPick={(id) => {
          setCrewId(id)
          setView(null)
        }}
      />
    )
  }
  if (view?.kind === 'profile') {
    return (
      <ProfilePage
        memberId={view.id}
        group={group.data}
        insights={insights}
        data={data}
        onBack={() => setView(null)}
        onOpenSession={openSession}
      />
    )
  }
  const commentCount = (sessionId: string) => group.data.comments.filter((c) => c.session_id === sessionId).length
  const sessionFor = (memberId: string, date: string) =>
    group.data.sessions.find((s) => s.profile_id === memberId && s.performed_on === date)?.id

  const exerciseId = picked ?? rotationList[rotation % Math.max(1, rotationList.length)] ?? null
  const colorOf = new Map(insights.members.map((m, i) => [m.id, MEMBER_COLORS[i % MEMBER_COLORS.length]]))

  return (
    <div>
      <Segmented options={SECTIONS} value={section} onChange={setSection} />
      {section === 'feed' && (
        <>
          <Section title="Wins this week">
            {insights.wins.length === 0 ? (
              <Empty>No PRs this week yet. Be the first.</Empty>
            ) : (
              <div className={styles.wins}>
                {insights.wins.map((w) => (
                  <button
                    key={`${w.memberId}-${w.exercise}-${w.date}`}
                    type="button"
                    className={styles.win}
                    onClick={() => {
                      const id = sessionFor(w.memberId, w.date)
                      if (id) openSession(id)
                    }}
                  >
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
                  </button>
                ))}
              </div>
            )}
          </Section>
          <Section title="Last 30 days">
            {insights.feed.length === 0 && <Empty>No workouts in the last 30 days.</Empty>}
            <div className={ui.list}>
              {insights.feed.map(({ session, name, prCount }) => (
                <div key={session.id} className={styles.feedWrap}>
                  <button type="button" className={styles.feedItem} onClick={() => openSession(session.id)}>
                    <span className={styles.dot} style={{ background: colorOf.get(session.profile_id) }} />
                    <div className={styles.feedBody}>
                      <p>
                        <strong>{name}</strong> ·{' '}
                        {session.routine?.name ??
                          (session.session_exercises.length === 1
                            ? exerciseNames.get(session.session_exercises[0].exercise_id)
                            : null) ??
                          'Workout'}
                      </p>
                      <p className={ui.muted}>
                        {fmtDay(session.performed_on)} · {plural(session.session_exercises.length, 'exercise')}
                        {commentCount(session.id) > 0 && ` · ${plural(commentCount(session.id), 'comment')}`}
                      </p>
                    </div>
                    {prCount > 0 && <span className={`${ui.chip} ${ui.chipPr}`}>{prCount} PR</span>}
                  </button>
                  <Reactions
                    group={group.data}
                    sessionId={session.id}
                    me={me}
                    onComment={() => openSession(session.id, true)}
                  />
                </div>
              ))}
            </div>
          </Section>
        </>
      )}
      {section === 'crew' && (
        <CrewSection
          group={group.data}
          data={data}
          insights={insights}
          crews={crews}
          crew={crew}
          onPick={setCrewId}
          onManage={(id) => {
            setView({ kind: 'crew', id })
            window.scrollTo({ top: 0 })
          }}
          onOpenProfile={openProfile}
          colorOf={colorOf}
        />
      )}
      {section === 'progress' && (
        <>
          <Section title="Leaderboard">
            <select
              className={ui.select}
              value={picked ?? ''}
              onChange={(e) => setPicked(e.target.value ? Number(e.target.value) : null)}
              aria-label="Leaderboard exercise"
            >
              <option value="">
                Auto-rotate{exerciseId !== null && picked === null ? ` · ${exerciseNames.get(exerciseId)}` : ''}
              </option>
              {[...insights.logs.keys()]
                .sort((a, b) => (exerciseNames.get(a) ?? '').localeCompare(exerciseNames.get(b) ?? ''))
                .map((id) => (
                  <option key={id} value={id}>
                    {exerciseNames.get(id)}
                  </option>
                ))}
            </select>
            <Segmented options={BOARDS} value={board} onChange={setBoard} />
            {board === 'improvement' && (
              <p className={ui.muted}>
                % better than your own first session on this lift (or since your PR baseline). Everyone starts at 0.
              </p>
            )}
            {exerciseId !== null && unitOf(exerciseId) && (
              <Leaderboard
                mode={board}
                unit={unitOf(exerciseId)!}
                byMember={insights.logs.get(exerciseId)}
                members={insights.members}
                colorOf={colorOf}
                me={me}
                sinceOf={(memberId) => configFor(memberId, exerciseId)?.prSince}
              />
            )}
          </Section>

          {exerciseId !== null && unitOf(exerciseId) && (
            <Compare
              mode={board}
              unit={unitOf(exerciseId)!}
              byMember={insights.logs.get(exerciseId)}
              members={insights.members}
              colorOf={colorOf}
              sinceOf={(memberId) => configFor(memberId, exerciseId)?.prSince}
            />
          )}
        </>
      )}
    </div>
  )
}

type ByMember = Map<string, ExerciseLog[]> | undefined
type Members = ReturnType<typeof buildGroupInsights>['members']

interface BoardProps {
  mode: Board
  unit: Unit
  byMember: ByMember
  members: Members
  colorOf: Map<string, string>
  sinceOf: (memberId: string) => string | null | undefined
}

const pctLabel = (pct: number) => `${pct > 0 ? '+' : ''}${formatNumber(Math.round(pct * 10) / 10)}%`

function Leaderboard({ mode, unit, byMember, members, colorOf, me, sinceOf }: BoardProps & { me: string }) {
  if (!byMember?.size) return <Empty>Nobody has logged this yet.</Empty>
  const rows = members
    .filter((m) => byMember.has(m.id))
    .map((m) => {
      const logs = byMember.get(m.id)!.filter((l) => !l.excludedReason)
      if (mode === 'improvement') {
        const imp = improvement(unit, logs, sinceOf(m.id))
        return {
          m,
          score: imp?.pct ?? -Infinity,
          label: imp ? pctLabel(imp.pct) : 'New',
          meta: imp ? `${plural(imp.sessions, 'session')} since starting` : 'Needs a second session',
        }
      }
      const b = bestsOf(logs)
      const weighted = b.e1rm > 0
      return {
        m,
        score: weighted ? b.e1rm : b.reps,
        label: weighted ? `${formatNumber(Math.round(b.e1rm))} e1RM` : `${formatNumber(b.reps)} reps`,
        meta: weighted && m.bodyWeight ? `${(b.e1rm / m.bodyWeight).toFixed(2)}× BW` : '',
      }
    })
    .sort((a, b) => b.score - a.score)

  return (
    <div className={ui.list}>
      {rows.map((r, i) => (
        <div key={r.m.id} className={`${styles.member} ${r.m.id === me ? styles.me : ''}`}>
          <span className={styles.rankNo}>{Number.isFinite(r.score) ? i + 1 : '–'}</span>
          <span className={styles.dot} style={{ background: colorOf.get(r.m.id) }} />
          <span className={styles.memberName}>{r.m.name}</span>
          <span className={styles.memberMeta}>{r.meta}</span>
          <span className={styles.score}>{r.label}</span>
        </div>
      ))}
    </div>
  )
}

/** Everyone's trendline on one lift: % vs. their own start (default) or their actual best per session. */
function Compare({ mode, unit, byMember, members, colorOf, sinceOf }: BoardProps) {
  const chart = useMemo(() => {
    if (!byMember || byMember.size < 1) return null
    const perMember = members
      .filter((m) => byMember.has(m.id))
      .map((m) => {
        const logs = byMember.get(m.id)!.filter((l) => !l.excludedReason)
        if (mode === 'improvement') {
          const imp = improvement(unit, logs, sinceOf(m.id))
          return { m, points: new Map((imp?.trend ?? []).map((t) => [t.date, t.pct])) }
        }
        const weighted = logs.some((l) => bestsOf([l]).e1rm > 0)
        return {
          m,
          points: new Map(
            logs.map((l) => {
              const b = bestsOf([l])
              return [l.performedOn, Math.round((weighted ? b.e1rm : b.reps) * 10) / 10]
            }),
          ),
        }
      })
      .filter((x) => x.points.size > 0)
    const dates = [...new Set(perMember.flatMap((x) => [...x.points.keys()]))].sort()
    const series: Series[] = perMember.map(({ m, points }) => ({
      label: m.name,
      color: colorOf.get(m.id)!,
      data: dates.map((d) => points.get(d) ?? null),
    }))
    return { dates, series }
  }, [mode, unit, byMember, members, colorOf, sinceOf])

  if (!chart || chart.dates.length < 2) return null
  return (
    <Section title={mode === 'improvement' ? 'Compare progress · % vs. own start' : 'Compare progress'}>
      <div className={`${ui.card} ${styles.chart}`}>
        <LineChart
          labels={chart.dates}
          series={chart.series}
          formatValue={mode === 'improvement' ? pctLabel : (n) => formatNumber(n)}
        />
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
