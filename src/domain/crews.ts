/** Crews (v3 step 4): small invite-only groups, each with its own weekly boss and squad combo. */

/** Seats per crew; pending invites hold a seat (enforced in the database too). */
export const MAX_CREW = 12

export interface CrewMember {
  profileId: string
  role: 'owner' | 'member'
  joinedAt: string
}

export interface CrewInvite {
  profileId: string
  invitedBy: string
}

export interface Crew {
  id: string
  name: string
  createdAt: string
  members: CrewMember[]
  invites: CrewInvite[]
}

export const isIn = (crew: Crew, profileId: string) => crew.members.some((m) => m.profileId === profileId)
export const ownerOf = (crew: Crew) => crew.members.find((m) => m.role === 'owner')?.profileId ?? null
export const seatsLeft = (crew: Crew) => Math.max(0, MAX_CREW - crew.members.length - crew.invites.length)

/** Your crews in the order you joined them. */
export function myCrews(crews: Crew[], me: string): Crew[] {
  const joined = (c: Crew) => c.members.find((m) => m.profileId === me)!.joinedAt
  return crews.filter((c) => isIn(c, me)).sort((a, b) => joined(a).localeCompare(joined(b)) || a.id.localeCompare(b.id))
}

/** Your main crew: the one you picked if you're still in it, else the first one you joined. */
export function mainCrew(crews: Crew[], me: string, preferred: string | null | undefined): Crew | null {
  const mine = myCrews(crews, me)
  return mine.find((c) => c.id === preferred) ?? mine[0] ?? null
}

/** Crews that invited you and are waiting on your answer. */
export const invitesFor = (crews: Crew[], me: string) =>
  crews.filter((c) => !isIn(c, me) && c.invites.some((i) => i.profileId === me))

/** People you could invite: signed in, not already in the crew or invited. */
export function invitable<P extends { id: string; signedIn: boolean }>(crew: Crew, profiles: P[]): P[] {
  if (seatsLeft(crew) === 0) return []
  const taken = new Set([...crew.members.map((m) => m.profileId), ...crew.invites.map((i) => i.profileId)])
  return profiles.filter((p) => p.signedIn && !taken.has(p.id))
}

/** Only this crew's members' sessions; a workout counts in every crew you're in. */
export function crewSessions<S extends { memberId: string }>(sessions: S[], crew: Crew): S[] {
  const ids = new Set(crew.members.map((m) => m.profileId))
  return sessions.filter((s) => ids.has(s.memberId))
}
