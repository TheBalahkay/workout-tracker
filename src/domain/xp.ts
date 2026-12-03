// Experience points turn consistency into visible progress.
//   +10 per completed set, +25 per workout, +100 per PR, +50 per streak week (2+ sessions).
// Level L needs 250 × L(L−1)/2 total XP: L2 = 250, L3 = 750, L4 = 1500, L5 = 2500, …
export const XP = { set: 10, workout: 25, pr: 100, streakWeek: 50 } as const

export interface XpInput {
  sets: number
  workouts: number
  prs: number
  streakWeeks: number
}

export interface XpStanding {
  xp: number
  level: number
  levelStartXp: number
  nextLevelXp: number
  progress: number
}

export const xpForLevel = (level: number) => (250 * level * (level - 1)) / 2

export function totalXp(input: XpInput): number {
  return input.sets * XP.set + input.workouts * XP.workout + input.prs * XP.pr + input.streakWeeks * XP.streakWeek
}

export function xpStanding(xp: number): XpStanding {
  let level = 1
  while (xpForLevel(level + 1) <= xp) level++
  const levelStartXp = xpForLevel(level)
  const nextLevelXp = xpForLevel(level + 1)
  return { xp, level, levelStartXp, nextLevelXp, progress: (xp - levelStartXp) / (nextLevelXp - levelStartXp) }
}
