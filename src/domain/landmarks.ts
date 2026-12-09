// Activity tracks turn a lifetime cardio total into real-world landmarks. Each track measures one
// logged quantity (stair-climber steps today; rowing metres or run/walk miles can be added as new
// tracks). Step counts researched 2026-12-08 (organizer / official sources where possible); see
// AGENTS.md → Research.
export interface Landmark {
  id: string
  name: string
  /** Size of the landmark in the track's unit (steps, metres, …). */
  amount: number
  note: string
}

interface LoggedSet {
  steps?: number | null
  distance_m?: number | null
}

export interface ActivityTrack {
  id: string
  /** Card title, e.g. "Landmark climbs". */
  name: string
  /** Plural unit shown to the lifter, e.g. "steps". */
  unit: string
  /** "climb" → "climbs its 377 steps"; "row" → "rows its 2,000 m". */
  verb: string
  /** How much of this track one logged set contributes. */
  measure: (set: LoggedSet) => number
  /** Smallest first. */
  landmarks: Landmark[]
}

export const STAIRS: ActivityTrack = {
  id: 'stairs',
  name: 'Landmark climbs',
  unit: 'steps',
  verb: 'climb',
  measure: (s) => s.steps ?? 0,
  landmarks: [
    { id: 'liberty', name: 'Statue of Liberty', amount: 377, note: 'to the crown' },
    { id: 'eiffel', name: 'Eiffel Tower', amount: 674, note: 'to the 2nd floor, the public stairs' },
    { id: 'empire', name: 'Empire State Building', amount: 1576, note: '86 floors, the Run-Up course' },
    { id: 'cn', name: 'CN Tower', amount: 1776, note: 'to the main deck' },
    { id: 'willis', name: 'Willis Tower', amount: 2149, note: '105 flights, SkyRise Chicago' },
    { id: 'manitou', name: 'Manitou Incline', amount: 2744, note: '~2,000 ft of gain' },
    { id: 'burj', name: 'Burj Khalifa', amount: 2909, note: 'to floor 160' },
  ],
}

export const TRACKS: ActivityTrack[] = [STAIRS]

export interface TrackProgress {
  total: number
  /** Each landmark with how many full times it has been completed. */
  conquered: { landmark: Landmark; times: number }[]
  next: { landmark: Landmark; remaining: number; progress: number }
}

/** Landmarks fully completed with a lifetime total, and the next one to chase. */
export function trackProgress(track: ActivityTrack, total: number): TrackProgress {
  const conquered = track.landmarks
    .filter((l) => total >= l.amount)
    .map((l) => ({ landmark: l, times: Math.floor(total / l.amount) }))
  const target = track.landmarks.find((l) => total < l.amount)
  // Past the biggest one, chase the next full lap of it.
  const lap = track.landmarks[track.landmarks.length - 1]
  const next = target
    ? { landmark: target, remaining: target.amount - total, progress: total / target.amount }
    : { landmark: lap, remaining: lap.amount - (total % lap.amount), progress: (total % lap.amount) / lap.amount }
  return { total, conquered, next }
}

type TrackSession = { performed_on?: string; session_exercises: { sets: LoggedSet[] }[] }

/** Lifetime total for a track (only entries that logged its quantity). */
export function trackTotal(track: ActivityTrack, sessions: TrackSession[]): number {
  return sessions.reduce(
    (n, s) => n + s.session_exercises.reduce((m, se) => m + se.sets.reduce((k, x) => k + track.measure(x), 0), 0),
    0,
  )
}

/** Running lifetime total by date, oldest first (for dating landmark achievements). */
export function trackSeries(track: ActivityTrack, sessions: TrackSession[]): { date: string; value: number }[] {
  let total = 0
  return [...sessions]
    .sort((a, b) => (a.performed_on ?? '').localeCompare(b.performed_on ?? ''))
    .flatMap((s) => {
      const add = trackTotal(track, [s])
      if (add <= 0) return []
      total += add
      return [{ date: s.performed_on ?? '', value: total }]
    })
}
