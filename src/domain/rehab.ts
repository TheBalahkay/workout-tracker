// Rehab & mobility ladders, written in our own words. "Inspired by" presets paraphrase free public
// content from the linked creators, credit and link them, and are not affiliated or endorsed. The
// generic ladders are built from widely used principles (isometrics before full range, full range
// before load, slow progression gated by comfort). None of this is medical advice.

export interface RehabStep {
  name: string
  prescription: string
  advance: string
  regress: string
  url?: string
}

export interface RehabTemplate {
  key: string
  title: string
  bodyArea: BodyArea
  summary: string
  equipment: string[]
  /** Where the idea comes from; shown with a "not affiliated" note. */
  source?: { label: string; url: string }
  /** False until the owner has checked the steps against the source. */
  reviewed: boolean
  defaultIntegration: 'warmup' | 'finisher' | 'daily'
  steps: RehabStep[]
}

export const BODY_AREAS = [
  { id: 'lower_back', label: 'Lower back' },
  { id: 'knees', label: 'Knees' },
  { id: 'shoulders', label: 'Shoulders' },
  { id: 'hips', label: 'Hips & groin' },
  { id: 'ankles', label: 'Ankles' },
  { id: 'elbows_wrists', label: 'Elbows & wrists' },
] as const
export type BodyArea = (typeof BODY_AREAS)[number]['id']

export const REHAB_TEMPLATES: RehabTemplate[] = [
  {
    key: 'knee-kot-v1',
    title: 'Knee resilience path',
    bodyArea: 'knees',
    summary: 'Backward walking and shin/calf prep, then step-ups, then deep split squats — no weights needed to start.',
    equipment: ['Bodyweight', 'Low step', 'Wall'],
    source: { label: 'Inspired by The Knees Over Toes Guy', url: 'https://www.youtube.com/@TheKneesovertoesguy' },
    reviewed: false,
    defaultIntegration: 'warmup',
    steps: [
      {
        name: 'Backward walking',
        prescription:
          'Up to 400 yards of backward walking (about 5–10 min), up to 3× a week; 200 yards if pulling a sled',
        advance: '400 easy yards with no knee discomfort',
        regress: 'Shorter steps, slower pace, fewer yards',
      },
      {
        name: 'Tibialis raises + calf raises',
        prescription: '1–2 × 25 tibialis raises against a wall (pause at the top) + 1–2 × 25 calf raises',
        advance: '25 strict reps of each without cramping',
        regress: 'Feet closer to the wall; fewer reps',
      },
      {
        name: 'Step-ups with knee travelling forward',
        prescription: '2–3 × 15–20 per leg off a low step, slow lowering',
        advance: '20 comfortable reps per leg off a 4–6 in step',
        regress: 'Do it on flat ground, tapping the heel down',
      },
      {
        name: 'Assisted deep split squat (front foot raised)',
        prescription: '3 × 5–8 per leg, front foot on a step, hands on a support, as deep as comfortable',
        advance: 'Full depth (hamstring to calf) on all sets, comfortably',
        regress: 'Raise the front foot higher and use the support more',
      },
      {
        name: 'Flat-ground deep split squat + couch stretch',
        prescription: '3 × 5–8 per leg on flat ground + 60 s couch stretch per side',
        advance: 'Smooth unassisted reps — ready to add light dumbbells',
        regress: 'Go back to the raised front foot',
      },
    ],
  },
  {
    key: 'low-back-lba-v1',
    title: 'Low back extension ladder',
    bodyArea: 'lower_back',
    summary: 'Build tolerance on a 45° back extension: holds first, then one leg, then full range, then load.',
    equipment: ['45° back extension bench', 'Light plate'],
    source: { label: 'Inspired by Low Back Ability', url: 'https://www.youtube.com/@lowbackability' },
    reviewed: false,
    defaultIntegration: 'warmup',
    steps: [
      {
        name: 'Two-leg hold',
        prescription: 'Hold a straight line on a 45° bench, building to 2:00 total (chunks are fine)',
        advance: 'One continuous 2:00 hold, comfortable',
        regress:
          'Start smaller: 3 × 10–15 s holds with 60 s rest, adding ~5 s when your back feels fine the next morning',
      },
      {
        name: 'Single-leg hold',
        prescription: 'Hold on one leg, building to 1:00 per side',
        advance: '1:00 per side without the hips shifting',
        regress: 'Back to two-leg holds',
      },
      {
        name: 'Two-leg full-range reps',
        prescription: 'Slow, segmented rounding down and back up — build to 30 reps',
        advance: '30 controlled reps through full range',
        regress: 'Top-half reps only, or back to holds',
      },
      {
        name: 'Single-leg full-range reps',
        prescription: 'Controlled reps on one leg — build to 20 per side',
        advance: '20 clean reps per side',
        regress: 'Back to two-leg reps',
      },
      {
        name: 'Loaded back extensions',
        prescription: '3 × 10–15 holding a light plate or dumbbell',
        advance: 'Add 5 lbs once 15 reps feel smooth',
        regress: 'Drop the weight, bodyweight reps',
      },
    ],
  },
  {
    key: 'shoulder-reverse-v1',
    title: 'Shoulder reverse-out',
    bodyArea: 'shoulders',
    summary: 'Light band work, then slow-lowering dumbbell rows, external rotations and Y-raises, then load.',
    equipment: ['Light band', 'Light dumbbells', 'Incline bench'],
    source: { label: 'From a shoulder video you shared', url: 'https://www.youtube.com/shorts/s57DUHHfWGs' },
    reviewed: false,
    defaultIntegration: 'warmup',
    steps: [
      {
        name: 'Band pull-aparts + external rotation',
        prescription: '2–3 × 10–12 with a light band, squeeze the shoulder blades and control the return',
        advance: 'No pinching anywhere in the range',
        regress: 'Lighter band, or 10 s holds instead of reps',
      },
      {
        name: 'Slow-lowering trio (light dumbbells)',
        prescription:
          'Up to 3 × 8 of each with a 4 s lowering: chest-supported row squeeze, side-lying external rotation, incline Y-raise',
        advance: '3 × 8 of each at a strict 4 s tempo, no compensation',
        regress: 'Lighter weight, or bodyweight prone Y-raises',
      },
      {
        name: 'Trio with progressive load',
        prescription: 'Same trio and tempo; add a little weight over time (aim for about +25% from where you started)',
        advance: 'Hold the tempo at the heavier weight',
        regress: 'Drop the weight ~20% and ease off heavy overhead pressing for a bit',
      },
    ],
  },
  {
    key: 'lower-back-v1',
    title: 'Lower back basics (no bench)',
    bodyArea: 'lower_back',
    summary: 'Build tolerance with holds, then range of motion, then load, then rotation control.',
    equipment: ['Floor or bench', 'Band'],
    reviewed: true,
    defaultIntegration: 'warmup',
    steps: [
      {
        name: 'Back extension hold',
        prescription: '3 × 20–30 s hold at a comfortable angle (bench or floor)',
        advance: 'All holds feel easy and pain stays at 2/10 or less for two sessions',
        regress: 'Shorten holds to 10 s or reduce the angle',
      },
      {
        name: 'Bodyweight back extension, full range',
        prescription: '2–3 × 10–15 slow reps, pause at the top',
        advance: '15 smooth reps on every set with pain at 2/10 or less, twice',
        regress: 'Go back to holds, or limit the range',
      },
      {
        name: 'Loaded hip hinge (light RDL or loaded back extension)',
        prescription: '3 × 8–12 with a light load, controlled lowering',
        advance: 'Add small amounts of load while staying at 2/10 or less',
        regress: 'Remove load and return to bodyweight extensions',
      },
      {
        name: 'Anti-rotation & side-core work',
        prescription: '3 × 20–30 s side plank each side + 3 × 10 cable or band anti-rotation presses',
        advance: 'Longer holds or more resistance, comfortable for two sessions',
        regress: 'Knees-down side plank, lighter band',
      },
    ],
  },
  {
    key: 'knee-v1',
    title: 'Knee basics',
    bodyArea: 'knees',
    summary: 'Warm the area with low-impact work, then build knee range under control, then add load.',
    equipment: ['Bodyweight', 'Support', 'Light dumbbells'],
    reviewed: true,
    defaultIntegration: 'warmup',
    steps: [
      {
        name: 'Calf & tibialis raises',
        prescription: '2 × 15–25 calf raises + 2 × 15–25 tibialis raises',
        advance: 'All reps comfortable with pain at 2/10 or less, twice',
        regress: 'Fewer reps, use support',
      },
      {
        name: 'Assisted split squat, knee travelling forward',
        prescription: '3 × 8–12 per side holding a support, only as deep as comfortable',
        advance: 'Full comfortable depth on every rep, twice',
        regress: 'Reduce depth or use more support',
      },
      {
        name: 'Unassisted split squat / step-down, full range',
        prescription: '3 × 8–12 per side, slow lowering',
        advance: 'Smooth full range with pain at 2/10 or less',
        regress: 'Return to the assisted version',
      },
      {
        name: 'Loaded lengthened quad work',
        prescription: '3 × 8–12 with light dumbbells (split squat, slow lowering) or controlled reverse sled',
        advance: 'Add load gradually while staying comfortable',
        regress: 'Drop the load',
      },
    ],
  },
]

export interface RehabLogLite {
  stepIndex: number
  completed: boolean
  pain: number | null
  loggedOn: string
}

export type RehabSuggestion =
  { kind: 'advance'; message: string } | { kind: 'hold'; message: string } | { kind: 'step-back'; message: string }

/**
 * Comfort-gated nudges based on the logs for the current step (most recent first).
 * These are suggestions the person can ignore — the app never changes their step on its own.
 */
export function rehabSuggestion(logs: RehabLogLite[], currentStep: number, stepCount: number): RehabSuggestion | null {
  const atStep = logs.filter((l) => l.stepIndex === currentStep)
  const latest = atStep[0]
  if (!latest) return null

  if (latest.pain !== null && latest.pain >= 5) {
    return currentStep > 0
      ? { kind: 'step-back', message: `Discomfort hit ${latest.pain}/10. Consider stepping back a level for a while.` }
      : {
          kind: 'hold',
          message: `Discomfort hit ${latest.pain}/10. Keep this step easy, and check in with a professional if it persists.`,
        }
  }
  const lastTwo = atStep.slice(0, 2)
  if (lastTwo.length === 2 && lastTwo.every((l) => l.completed && (l.pain ?? 0) <= 2) && currentStep < stepCount - 1) {
    return { kind: 'advance', message: 'Two comfortable sessions in a row — you could try the next step.' }
  }
  if (latest.pain !== null && latest.pain >= 3) {
    return {
      kind: 'hold',
      message: `Discomfort at ${latest.pain}/10 — stay on this step until it settles to 2/10 or less.`,
    }
  }
  return null
}

/** Which body area a muscle's pain most likely points to, for suggesting a recovery path. */
export const AREA_FOR_MUSCLE: Partial<Record<string, BodyArea>> = {
  quads: 'knees',
  tibialis: 'knees',
  calves: 'knees',
  adductors: 'hips',
  hip_flexors: 'hips',
  glutes: 'lower_back',
  hamstrings: 'lower_back',
  lower_back: 'lower_back',
  front_delts: 'shoulders',
  side_delts: 'shoulders',
  rear_delts: 'shoulders',
  chest: 'shoulders',
  traps: 'shoulders',
}
