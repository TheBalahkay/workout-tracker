import { describe, expect, it } from 'vitest'
import {
  cleanVideoUrl,
  findDuplicates,
  isNewFromOthers,
  myExerciseIds,
  nameMatch,
  nameTokens,
  similarTo,
  youTubeId,
  type LibraryExercise,
} from './exerciseLibrary'

let nextId = 1
const ex = (name: string, unit = 'lbs', extra: Partial<LibraryExercise> = {}): LibraryExercise => ({
  id: nextId++,
  name,
  unit,
  created_by: 'me',
  created_at: '2026-12-01T00:00:00Z',
  archived_at: null,
  ...extra,
})

describe('exercise names', () => {
  it('expands shorthand and drops plurals', () => {
    expect(nameTokens('DB Bicep Curls')).toEqual(['dumbbell', 'bicep', 'curl'])
    expect(nameTokens('Barbell RDLs')).toEqual(['barbell', 'romanian', 'deadlift'])
  })

  it('spots the same lift written differently', () => {
    expect(nameMatch('DB OHP', 'Dumbbell Overhead Press')?.reason).toBe('same')
    expect(nameMatch('Push Ups', 'push-up')?.reason).toBe('same')
    expect(nameMatch('Dumbell seated external rotation', 'Dumbbell Seated External Rotations')?.reason).toBe('same')
    expect(nameMatch('Iso-Latereal Chest Press Machine', 'Iso-Lateral Chest Press Machine')?.reason).toBe('same')
  })

  it('flags close spellings and variations, but not different lifts', () => {
    expect(nameMatch('Cossack Squat', 'Cosack Squats')?.reason).toBe('spelling')
    expect(nameMatch('Cable Tricep Pushdowns', 'Ez bar cable tricep pushdown')?.reason).toBe('contains')
    expect(nameMatch('Barbell OHP', 'Dumbbell OHP')).toBeNull()
    expect(nameMatch('Barbell Rows', 'Barbell RDLs')).toBeNull()
    expect(nameMatch('Run', 'Bike')).toBeNull()
  })
})

describe('library clean-up', () => {
  it('finds duplicates with the same unit only, skipping dismissed pairs', () => {
    const a = ex('Push Ups', 'bw')
    const b = ex('Push-up', 'bw')
    const c = ex('Push up', 'lbs')
    const d = ex('Hanging Knee Raises', 'bw')
    const pairs = findDuplicates([a, b, c, d])
    expect(pairs.map((p) => [p.a.name, p.b.name])).toEqual([['Push Ups', 'Push-up']])
    expect(findDuplicates([a, b], new Set([`${a.id}-${b.id}`]))).toEqual([])
  })

  it('warns about look-alikes while you type a new name', () => {
    const list = [ex('Barbell Bench Press'), ex('Incline Bench'), ex('Barbell Deadlift')]
    expect(similarTo('bb bench press', list).map((e) => e.name)).toEqual(['Barbell Bench Press'])
    expect(similarTo('', list)).toEqual([])
  })

  it('separates your exercises from everyone else’s one-offs', () => {
    const mine = ex('Mine')
    const logged = ex('Logged', 'lbs', { created_by: 'friend' })
    const theirs = ex('Theirs', 'lbs', { created_by: 'friend', created_at: '2026-12-05T00:00:00Z' })
    const ids = myExerciseIds('me', [mine, logged, theirs], [logged.id], [])
    expect([...ids].sort()).toEqual([mine.id, logged.id].sort())
    expect(isNewFromOthers(theirs, 'me', '2026-12-09')).toBe(true)
    expect(isNewFromOthers(theirs, 'me', '2027-01-09')).toBe(false)
    expect(isNewFromOthers(mine, 'me', '2026-12-02')).toBe(false)
  })
})

describe('form videos', () => {
  it('keeps only https links', () => {
    expect(cleanVideoUrl('youtube.com/watch?v=abc123XYZ')).toBe('https://youtube.com/watch?v=abc123XYZ')
    expect(cleanVideoUrl('http://example.com/a')).toBe('https://example.com/a')
    expect(cleanVideoUrl('javascript:alert(1)')).toBeNull()
    expect(cleanVideoUrl('  ')).toBeNull()
  })

  it('reads YouTube ids from every link shape', () => {
    expect(youTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
    expect(youTubeId('https://youtu.be/dQw4w9WgXcQ?t=10')).toBe('dQw4w9WgXcQ')
    expect(youTubeId('https://youtube.com/shorts/abcDEF12345')).toBe('abcDEF12345')
    expect(youTubeId('https://vimeo.com/123')).toBeNull()
  })
})
