import { describe, expect, it } from 'vitest'
import { nextRoutineId } from './rotation'

const routines = [
  { id: 'D', rotation_position: 3 },
  { id: 'A', rotation_position: 1 },
  { id: 'E', rotation_position: null },
  { id: 'C', rotation_position: 2 },
]

describe('nextRoutineId', () => {
  it('suggests the routine after the last one performed', () => {
    expect(nextRoutineId(routines, ['A', 'D'])).toBe('C')
  })

  it('wraps around the rotation', () => {
    expect(nextRoutineId(routines, ['D'])).toBe('A')
  })

  it('skips sessions that were not part of the rotation', () => {
    expect(nextRoutineId(routines, [null, 'E', 'C'])).toBe('D')
  })

  it('starts at the beginning with no history', () => {
    expect(nextRoutineId(routines, [])).toBe('A')
  })

  it('returns null when nothing is in the rotation', () => {
    expect(nextRoutineId([{ id: 'E', rotation_position: null }], ['E'])).toBeNull()
  })
})
