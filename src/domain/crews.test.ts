import { describe, expect, it } from 'vitest'
import {
  crewSessions,
  invitable,
  invitesFor,
  mainCrew,
  MAX_CREW,
  myCrews,
  ownerOf,
  seatsLeft,
  type Crew,
} from './crews'
import { bossRaid, squadCombo } from './game'

const crew = (id: string, members: [string, string][], invites: string[] = []): Crew => ({
  id,
  name: id,
  createdAt: '2026-12-01T00:00:00Z',
  members: members.map(([profileId, joinedAt], i) => ({ profileId, joinedAt, role: i === 0 ? 'owner' : 'member' })),
  invites: invites.map((profileId) => ({ profileId, invitedBy: members[0][0] })),
})

const lift = (date: string) => ({
  performedOn: date,
  exerciseId: 1,
  unit: 'lbs' as const,
  sets: [
    { reps: 8, weight: 100, durationSec: null },
    { reps: 8, weight: 100, durationSec: null },
  ],
  hitTarget: false,
})
const s = (memberId: string, date: string) => ({ memberId, performedOn: date, logs: [lift(date)] })

describe('crews', () => {
  const gym = crew('gym', [
    ['a', '2026-11-01'],
    ['b', '2026-11-02'],
  ])
  const home = crew('home', [['b', '2026-10-01']], ['a'])

  it('lists your crews by join date and picks the main one', () => {
    expect(myCrews([gym, home], 'b').map((c) => c.id)).toEqual(['home', 'gym'])
    expect(mainCrew([gym, home], 'b', undefined)?.id).toBe('home')
    expect(mainCrew([gym, home], 'b', 'gym')?.id).toBe('gym')
    // A main crew you've left falls back to your first one.
    expect(mainCrew([gym, home], 'a', 'home')?.id).toBe('gym')
    expect(mainCrew([home], 'c', null)).toBeNull()
  })

  it('finds pending invites and the owner', () => {
    expect(invitesFor([gym, home], 'a').map((c) => c.id)).toEqual(['home'])
    expect(invitesFor([gym, home], 'b')).toEqual([])
    expect(ownerOf(gym)).toBe('a')
  })

  it('only offers signed-in people not already in or invited, while seats remain', () => {
    const people = [
      { id: 'a', signedIn: true },
      { id: 'b', signedIn: true },
      { id: 'c', signedIn: true },
      { id: 'imported', signedIn: false },
    ]
    expect(invitable(home, people).map((p) => p.id)).toEqual(['c'])
    expect(seatsLeft(home)).toBe(MAX_CREW - 2)
    const full = crew(
      'full',
      Array.from({ length: MAX_CREW - 1 }, (_, i) => [`m${i}`, '2026-11-01'] as [string, string]),
      ['x'],
    )
    expect(seatsLeft(full)).toBe(0)
    expect(invitable(full, people)).toEqual([])
  })

  it('scopes the boss to the crew: effort counts in every crew you are in', () => {
    const sessions = [s('a', '2026-12-01'), s('b', '2026-12-02'), s('c', '2026-12-02')]
    const gymRaid = bossRaid(crewSessions(sessions, gym), '2026-12-03', () => 100, gym.members.length)
    const homeRaid = bossRaid(crewSessions(sessions, home), '2026-12-03', () => 100, home.members.length)
    expect([...gymRaid.byMember.keys()].sort()).toEqual(['a', 'b'])
    expect(gymRaid.hp).toBe(60)
    // b's sets count fully in both crews.
    expect(homeRaid.byMember.get('b')).toBe(gymRaid.byMember.get('b'))
    expect(homeRaid.hp).toBe(30)
  })

  it('lets a crew of one build a squad combo', () => {
    const solo = [s('a', '2026-11-23'), s('a', '2026-11-25')]
    expect(squadCombo(solo, '2026-11-30')).toBe(0)
    expect(squadCombo(solo, '2026-11-30', 1)).toBe(1)
  })
})
