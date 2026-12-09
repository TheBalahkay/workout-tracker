// Activity tracks turn a lifetime cardio total into real-world landmarks. Each track measures one
// logged quantity from the exercises it matches (stair-climber steps, rowing metres, run/walk miles).
// Amounts researched 2026-12-08 / 2026-12-09 (organizer / official sources where possible); see
// docs/research/landmarks-and-recovery.md.
export interface Landmark {
  id: string
  name: string
  /** Size of the landmark in the track's unit (steps, meters, miles, …). */
  amount: number
  note: string
}

interface LoggedSet {
  steps?: number | null
  distance_m?: number | null
}

/** The bits of an exercise a track needs to decide whether it counts. */
export interface TrackExercise {
  name: string
  unit: string
}

export interface ActivityTrack {
  id: string
  /** Card title, e.g. "Landmark climbs". */
  name: string
  /** Plural unit shown to the lifter, e.g. "steps". */
  unit: string
  /** "climb" → "climbs its 377 steps"; "row" → "rows its 2,000 meters". */
  verb: string
  /** Lead-in for the next landmark: "to the top of", "to the end of". */
  toward: string
  /** Decimal places shown (miles need one). */
  decimals: number
  /** Which logged exercises feed this track. */
  matches: (exercise: TrackExercise) => boolean
  /** How much of this track one logged set contributes. */
  measure: (set: LoggedSet) => number
  /** Smallest first. */
  landmarks: Landmark[]
}

const METERS_PER_MILE = 1609.344
// Only timed cardio counts, so strength lifts such as "Barbell Rows" never feed a track.
const cardioNamed = (pattern: RegExp) => (e: TrackExercise) => e.unit === 'min' && pattern.test(e.name)

export const STAIRS: ActivityTrack = {
  id: 'stairs',
  name: 'Landmark climbs',
  unit: 'steps',
  verb: 'climb',
  toward: 'to the top of',
  decimals: 0,
  matches: cardioNamed(/stair|step|climb/i),
  measure: (s) => s.steps ?? 0,
  landmarks: [
    { id: 'liberty', name: 'Statue of Liberty', amount: 377, note: 'to the crown' },
    { id: 'eiffel', name: 'Eiffel Tower', amount: 674, note: 'to the 2nd floor, the public stairs' },
    { id: 'empire', name: 'Empire State Building', amount: 1576, note: '86 floors, the Run-Up course' },
    { id: 'cn', name: 'CN Tower', amount: 1776, note: 'to the main deck' },
    { id: 'willis', name: 'Willis Tower', amount: 2149, note: '105 flights, SkyRise Chicago' },
    { id: 'manitou', name: 'Manitou Incline', amount: 2744, note: '~2,000 ft of gain' },
    { id: 'burj', name: 'Burj Khalifa', amount: 2909, note: 'to floor 160' },
    {
      id: 'kilimanjaro',
      name: 'Kilimanjaro',
      amount: 29011,
      note: '5,895 m from sea level, at a stair climber’s 8-inch step',
    },
    {
      id: 'everest',
      name: 'Mount Everest',
      amount: 43548,
      note: '8,849 m from sea level, at a stair climber’s 8-inch step',
    },
  ],
}

export const ROWING: ActivityTrack = {
  id: 'rowing',
  name: 'Rowing landmarks',
  unit: 'meters',
  verb: 'row',
  toward: 'to the end of',
  decimals: 0,
  matches: cardioNamed(/\brow(ing|er)?\b|\berg\b/i),
  measure: (s) => s.distance_m ?? 0,
  landmarks: [
    { id: 'olympic', name: 'An Olympic race', amount: 2000, note: 'the standard international course' },
    { id: 'henley', name: 'Henley Royal Regatta', amount: 2112, note: '1 mile 550 yards, upstream' },
    { id: 'boat-race', name: 'The Boat Race', amount: 6779, note: 'Putney to Mortlake on the Thames' },
    { id: 'channel', name: 'The English Channel', amount: 33800, note: 'Dover to Cap Gris-Nez, ~21 miles' },
    { id: 'panama', name: 'The Panama Canal', amount: 80000, note: 'ocean to ocean, ~80 km' },
    { id: 'thames', name: 'The River Thames', amount: 346000, note: 'source to sea, 346 km' },
    { id: 'atlantic', name: 'The Atlantic', amount: 4828000, note: 'La Gomera to Antigua, 3,000 miles' },
  ],
}

export const RUN_WALK: ActivityTrack = {
  id: 'run',
  name: 'Run & walk routes',
  unit: 'miles',
  verb: 'cover',
  toward: 'to the end of',
  decimals: 1,
  matches: cardioNamed(/\b(run|running|walk|walking|jog|jogging|hike|hiking|treadmill)\b/i),
  measure: (s) => (s.distance_m ?? 0) / METERS_PER_MILE,
  landmarks: [
    { id: 'golden-gate', name: 'Golden Gate Bridge', amount: 1.7, note: 'end to end' },
    { id: 'central-park', name: 'Central Park', amount: 6.1, note: 'the full drive loop' },
    { id: 'marathon', name: 'A marathon', amount: 26.2, note: '42.195 km' },
    { id: 'hadrian', name: 'Hadrian’s Wall Path', amount: 84, note: 'coast to coast across England' },
    { id: 'camino', name: 'The Camino Francés', amount: 500, note: 'the Pyrenees to Santiago, ~800 km' },
    { id: 'appalachian', name: 'The Appalachian Trail', amount: 2198.6, note: 'Georgia to Maine' },
  ],
}

export const TRACKS: ActivityTrack[] = [STAIRS, RUN_WALK, ROWING]

/**
 * A track amount for display with the track's decimals ("41.3", "2,015"). Totals round down (never
 * claim more than you did); amounts still to go round up.
 */
export function formatAmount(track: Pick<ActivityTrack, 'decimals'>, value: number, round: 'down' | 'up' = 'down') {
  const f = 10 ** track.decimals
  const v = round === 'down' ? Math.floor(value * f + 1e-9) / f : Math.ceil(value * f - 1e-9) / f
  return v.toLocaleString('en-US', { maximumFractionDigits: track.decimals })
}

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

type TrackSession = { performed_on?: string; session_exercises: { exercise_id: number; sets: LoggedSet[] }[] }
export type ExerciseOf = (id: number) => TrackExercise | undefined

/** Look up exercises by id for `trackTotal` / `trackSeries`. */
export function exerciseLookup(exercises: (TrackExercise & { id: number })[]): ExerciseOf {
  const byId = new Map(exercises.map((e) => [e.id, e]))
  return (id) => byId.get(id)
}

/** Lifetime total for a track (only the exercises it matches). */
export function trackTotal(track: ActivityTrack, sessions: TrackSession[], exerciseOf: ExerciseOf): number {
  let total = 0
  for (const s of sessions)
    for (const se of s.session_exercises) {
      const exercise = exerciseOf(se.exercise_id)
      if (exercise && track.matches(exercise)) for (const set of se.sets) total += track.measure(set)
    }
  return total
}

/** Running lifetime total by date, oldest first (for dating landmark achievements). */
export function trackSeries(
  track: ActivityTrack,
  sessions: TrackSession[],
  exerciseOf: ExerciseOf,
): { date: string; value: number }[] {
  let total = 0
  return [...sessions]
    .sort((a, b) => (a.performed_on ?? '').localeCompare(b.performed_on ?? ''))
    .flatMap((s) => {
      const add = trackTotal(track, [s], exerciseOf)
      if (add <= 0) return []
      total += add
      return [{ date: s.performed_on ?? '', value: total }]
    })
}
