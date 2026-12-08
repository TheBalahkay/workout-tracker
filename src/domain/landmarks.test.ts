import { describe, expect, it } from 'vitest'
import { climbProgress, totalSteps } from './landmarks'

describe('landmark climbs', () => {
  it('counts conquered landmarks and the next target', () => {
    const p = climbProgress(2015)
    expect(p.conquered.map((c) => c.landmark.id)).toEqual(['liberty', 'eiffel', 'empire', 'cn'])
    expect(p.conquered[0].times).toBe(5)
    expect(p.next).toMatchObject({ remaining: 134 })
    expect(p.next!.landmark.id).toBe('willis')
  })

  it('keeps going past the tallest landmark', () => {
    expect(climbProgress(3000).next).toMatchObject({ remaining: 2818 })
  })

  it('sums logged steps', () => {
    expect(totalSteps([{ session_exercises: [{ sets: [{ steps: 2015 }, { steps: null }] }] }])).toBe(2015)
  })
})
