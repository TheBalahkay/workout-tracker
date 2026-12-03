import { describe, expect, it } from 'vitest'
import { estimateOneRepMax } from './strength'

describe('estimateOneRepMax', () => {
  it('applies the Epley formula, rounded to 0.1', () => {
    expect(estimateOneRepMax(165, 8)).toBe(209)
    expect(estimateOneRepMax(52.5, 5)).toBe(61.3)
  })

  it('returns null when weight or reps are missing', () => {
    expect(estimateOneRepMax(0, 10)).toBeNull()
    expect(estimateOneRepMax(135, 0)).toBeNull()
  })
})
