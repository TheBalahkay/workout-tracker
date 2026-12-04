// Rehab & mobility ladders. Built-in templates are PLACEHOLDERS written from general, widely used
// principles (isometrics before full range, full range before load, slow progression gated by
// comfort). They are not anyone's program and not medical advice; refine them with a professional.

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
    key: 'lower-back-v1',
    title: 'Lower back resilience',
    bodyArea: 'lower_back',
    summary: 'Build tolerance with holds, then range of motion, then load, then rotation control.',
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
    title: 'Knee & tendon resilience',
    bodyArea: 'knees',
    summary: 'Warm the area with low-impact work, then build knee range under control, then add load.',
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
