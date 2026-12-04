import { MUSCLES, type MuscleId, type MuscleWeights } from './muscles'

export interface VolumeSettings {
  /** Minimum viable dose: fractional hard sets per muscle per week. */
  mvd: number
  /** Above this many fractional sets a muscle is flagged as heavy (a trim candidate). */
  heavy: number
  /** Only count sets logged with RIR ≤ 3 (sets with no RIR still count). */
  hardOnly: boolean
}

export const DEFAULT_VOLUME_SETTINGS: VolumeSettings = { mvd: 4, heavy: 14, hardOnly: false }

export interface VolumeEntry {
  performedOn: string
  exerciseId: number
  exerciseName: string
  sets: { rir: number | null }[]
}

export type VolumeStatus = 'untrained' | 'below' | 'met' | 'heavy'

export interface MuscleVolume {
  id: MuscleId
  sets: number
  sessions: number
  status: VolumeStatus
  /** Sets still needed to reach the MVD (0 when met). */
  deficit: number
  contributors: { exerciseId: number; name: string; sets: number; weight: number; fractional: number }[]
}

const round = (n: number) => Math.round(n * 10) / 10

export function volumeStatus(sets: number, settings: VolumeSettings): VolumeStatus {
  if (sets <= 0) return 'untrained'
  if (sets < settings.mvd) return 'below'
  if (sets > settings.heavy) return 'heavy'
  return 'met'
}

/** Fractional weekly volume per muscle for entries within [from, to] (inclusive, YYYY-MM-DD). */
export function analyzeVolume(
  entries: VolumeEntry[],
  weightsFor: (exerciseId: number) => MuscleWeights,
  settings: VolumeSettings,
  from: string,
  to: string,
): MuscleVolume[] {
  const acc = new Map<
    MuscleId,
    { sets: number; days: Set<string>; contributors: Map<number, MuscleVolume['contributors'][number]> }
  >()
  for (const m of MUSCLES) acc.set(m.id, { sets: 0, days: new Set(), contributors: new Map() })

  for (const e of entries) {
    if (e.performedOn < from || e.performedOn > to) continue
    const counted = e.sets.filter((s) => !settings.hardOnly || s.rir === null || s.rir <= 3).length
    if (!counted) continue
    for (const [muscle, weight] of Object.entries(weightsFor(e.exerciseId)) as [MuscleId, number][]) {
      const a = acc.get(muscle)
      if (!a || !weight) continue
      a.sets += counted * weight
      a.days.add(e.performedOn)
      const c = a.contributors.get(e.exerciseId) ?? {
        exerciseId: e.exerciseId,
        name: e.exerciseName,
        sets: 0,
        weight,
        fractional: 0,
      }
      c.sets += counted
      c.fractional = round(c.sets * weight)
      a.contributors.set(e.exerciseId, c)
    }
  }

  return MUSCLES.map(({ id }) => {
    const a = acc.get(id)!
    const sets = round(a.sets)
    return {
      id,
      sets,
      sessions: a.days.size,
      status: volumeStatus(sets, settings),
      deficit: round(Math.max(0, settings.mvd - sets)),
      contributors: [...a.contributors.values()].sort((x, y) => y.fractional - x.fractional),
    }
  })
}
