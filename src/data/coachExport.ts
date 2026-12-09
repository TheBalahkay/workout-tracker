import { addDays, weekStart } from '../domain/dates'
import { formatDuration, formatNumber } from '../domain/format'
import { MUSCLE_LABEL } from '../domain/muscles'
import { painNotes } from '../domain/pain'
import { analyzeVolume } from '../domain/volume'
import { volumeSettings, type AppData, type AppIndex } from './appData'
import type { Insights } from './insights'

export const COACH_PRESETS = [
  {
    id: 'volume',
    label: 'Minimum dose & volume audit',
    ask: 'Audit my weekly volume per muscle. Which muscles are untrained or below the minimum effective dose, which are over-trained, and what is the smallest change to my split that fixes it?',
  },
  {
    id: 'strength',
    label: 'Strength & PR progression',
    ask: 'Review my strength progression and PRs. Where am I progressing, where have I stalled, and what concrete changes (load, reps, sets, exercise order) should I make for the next 4 weeks?',
  },
  {
    id: 'rehab',
    label: 'Recovery & pain-free return',
    ask: 'Look at my pain notes and recovery work. Suggest training modifications and a gradual, conservative plan to keep training while things settle. Remind me to see a professional where appropriate — do not diagnose.',
  },
  { id: 'custom', label: 'My own goal', ask: '' },
] as const
export type CoachPreset = (typeof COACH_PRESETS)[number]['id']

export const COACH_WINDOWS = [
  { id: '7', label: '7 days' },
  { id: '14', label: '14 days' },
  { id: '30', label: '30 days' },
  { id: 'all', label: 'All time' },
] as const
export type CoachWindow = (typeof COACH_WINDOWS)[number]['id']

interface Options {
  data: AppData
  index: AppIndex
  insights: Insights
  window: CoachWindow
  preset: CoachPreset
  customGoal: string
  today: string
}

const setText = (
  unit: string,
  s: { reps: number | null; weight: number | null; rir: number | null; duration_sec: number | null },
) => {
  const main =
    unit === 'sec'
      ? formatDuration(s.duration_sec)
      : `${s.weight ? formatNumber(s.weight) : unit === 'bw' ? 'BW' : '—'}×${formatNumber(s.reps)}`
  return s.rir !== null ? `${main} (RIR ${s.rir})` : main
}

/**
 * A self-contained markdown prompt for Gemini (or any assistant). Windows are anchored to the most
 * recent workout when it is older than the window, so a break doesn't produce an empty export.
 */
export function buildCoachPrompt({ data, index, insights, window, preset, customGoal, today }: Options): string {
  const lastWorkout = data.sessions[0]?.performed_on ?? today
  const anchor = window === 'all' || lastWorkout >= addDays(today, -Number(window)) ? today : lastWorkout
  const from = window === 'all' ? '0000-01-01' : addDays(anchor, -Number(window) + 1)
  const sessions = data.sessions.filter((s) => s.performed_on >= from && s.performed_on <= anchor)
  const p = data.profile
  const age = p.birth_year ? Number(today.slice(0, 4)) - p.birth_year : null
  const ask =
    preset === 'custom'
      ? customGoal.trim() || 'Give me feedback on my training.'
      : COACH_PRESETS.find((x) => x.id === preset)!.ask

  const out: string[] = []
  out.push('You are an experienced, evidence-based strength coach. Be specific and practical, and keep it concise.')
  out.push('Do not diagnose injuries; suggest seeing a professional when pain is persistent or severe.', '')
  out.push(`## My goal\n${ask}`, '')

  out.push('## About me')
  out.push(
    [
      p.sex && `Sex: ${p.sex}`,
      age && `Age: ${age}`,
      p.height_in && `Height: ${p.height_in} in`,
      insights.bodyWeight && `Body weight: ${formatNumber(insights.bodyWeight)} lbs`,
      data.sessions.length &&
        `Training logged since ${data.sessions.at(-1)!.performed_on} (${data.sessions.length} workouts)`,
    ]
      .filter(Boolean)
      .map((x) => `- ${x}`)
      .join('\n'),
  )
  const split = data.routines
    .filter((r) => r.rotation_position !== null)
    .sort((a, b) => a.rotation_position! - b.rotation_position!)
  if (split.length) {
    out.push(`- Split (in order): ${split.map((r) => r.name).join(' → ')}`)
    for (const r of split)
      out.push(
        `  - ${r.name}: ${r.routine_items.map((it) => `${index.name(it.exercise_id)} ${it.set_count}×`).join(', ')}`,
      )
  }
  out.push('')

  const settings = volumeSettings(data)
  const weekFrom = weekStart(anchor)
  const volume = analyzeVolume(index.volumeEntries, index.weightsFor, settings, weekFrom, addDays(weekFrom, 6))
  out.push(
    `## Weekly volume (week of ${weekFrom}, fractional sets; target ≥ ${settings.mvd}, heavy > ${settings.heavy})`,
  )
  out.push('Primary mover = 1 set, secondary = 0.5 set.', '')
  out.push('| Muscle | Sets | Days | Status |', '|---|---|---|---|')
  for (const m of volume) {
    const status = { untrained: '0 sets', below: `below target (−${m.deficit})`, met: 'on target', heavy: 'heavy' }[
      m.status
    ]
    out.push(
      `| ${MUSCLE_LABEL[m.id]} | ${m.sets} | ${m.sessions} | ${status}${m.sessions === 1 && m.status !== 'untrained' ? ' · 1x/wk' : ''} |`,
    )
  }
  out.push('')

  const lifts = insights.exercises.filter((e) => e.lastDate >= from).slice(0, 20)
  if (lifts.length) {
    out.push('## Lifts in this period (best estimated 1RM, Epley)')
    for (const e of lifts) {
      const best = e.bestE1rm ? `e1RM ${formatNumber(Math.round(e.bestE1rm))}` : `best ${formatNumber(e.bestReps)} reps`
      const rank = e.standing ? ` · ${e.standing.label}` : ''
      const gain = e.gain ? ` · ${e.gain > 0 ? '+' : ''}${formatNumber(e.gain)} since start` : ''
      out.push(`- ${e.config.name}: ${best}${rank}${gain} · ${e.prCount} PRs`)
    }
    out.push('')
  }

  const notes = painNotes(
    data.painLogs.map((l) => ({ exerciseId: l.exercise_id, loggedOn: l.logged_on, rating: l.rating })),
    index.performedDates,
    index.name,
    index.weightsFor,
    anchor,
  )
  const pain = data.painLogs.filter((l) => l.logged_on >= from && l.logged_on <= anchor && l.rating > 0)
  if (pain.length || notes.length || data.rehabTracks.length) {
    out.push('## Pain & recovery (my own notes)')
    for (const n of notes) out.push(`- Pattern: ${n.message}`)
    for (const l of pain)
      out.push(`- ${l.logged_on} ${index.name(l.exercise_id)}: ${l.rating}/10${l.note ? ` — ${l.note}` : ''}`)
    for (const t of data.rehabTracks) {
      const step = t.steps[t.current_step]
      out.push(
        `- Recovery path "${t.title}" (${t.body_area}), step ${t.current_step + 1}/${t.steps.length}: ${step?.name ?? ''} — ${step?.prescription ?? ''}`,
      )
    }
    out.push('')
  }

  out.push(`## Workouts ${window === 'all' ? '(all time)' : `(${from} to ${anchor})`}`)
  if (!sessions.length) out.push('No workouts in this period.')
  for (const s of [...sessions].reverse()) {
    out.push(`### ${s.performed_on} — ${s.routine?.name ?? 'Workout'}`)
    for (const se of s.session_exercises) {
      const unit = index.exercisesById.get(se.exercise_id)?.unit ?? 'lbs'
      const flags = [
        se.pr_excluded_reason && `not counted for PRs: ${se.pr_excluded_reason}`,
        se.notes && `note: ${se.notes}`,
      ]
        .filter(Boolean)
        .join('; ')
      out.push(
        `- ${index.name(se.exercise_id)}: ${se.sets.map((x) => setText(unit, x)).join(', ')}${flags ? ` (${flags})` : ''}`,
      )
    }
  }
  out.push('', 'Units are lbs. RIR = reps in reserve (0 = failure). BW = bodyweight.')
  return out.join('\n')
}
