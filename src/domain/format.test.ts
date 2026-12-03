import { describe, expect, it } from 'vitest'
import { formatDuration, formatSet, formatSets } from './format'

const set = (reps: number | null, weight: number | null, durationSec: number | null = null) => ({
  reps,
  weight,
  durationSec,
})

describe('format', () => {
  it('formats weighted sets', () => {
    expect(formatSet({ unit: 'lbs' }, set(8, 165))).toBe('165 × 8')
    expect(formatSet({ unit: 'lbs' }, set(5, 52.5))).toBe('52.5 × 5')
  })

  it('formats bodyweight sets with and without added weight', () => {
    expect(formatSet({ unit: 'bw' }, set(12, null))).toBe('BW × 12')
    expect(formatSet({ unit: 'bw' }, set(5, 25))).toBe('+25 × 5')
  })

  it('formats timed sets as m:ss', () => {
    expect(formatSet({ unit: 'sec' }, set(null, null, 172))).toBe('2:52')
    expect(formatDuration(65)).toBe('1:05')
  })

  it('collapses sets at the same weight into gym shorthand', () => {
    expect(formatSets({ unit: 'lbs' }, [set(8, 165), set(7, 165)])).toBe('165 × 8, 7')
    expect(formatSets({ unit: 'bw' }, [set(12, null), set(10, null)])).toBe('BW × 12, 10')
  })

  it('lists each set when the weight changes', () => {
    expect(formatSets({ unit: 'lbs' }, [set(8, 165), set(6, 175)])).toBe('165 × 8, 175 × 6')
  })
})
