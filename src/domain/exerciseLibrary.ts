// The shared exercise library: spotting duplicates, keeping "your" exercises separate from
// everyone's one-offs, and form video links. Pure logic, no React or Supabase.

export interface LibraryExercise {
  id: number
  name: string
  unit: string
  created_by: string | null
  created_at: string
  archived_at: string | null
}

// Common gym shorthand, so "DB OHP" and "Dumbbell Overhead Press" compare equal.
const ALIASES: Record<string, string[]> = {
  db: ['dumbbell'],
  dumbell: ['dumbbell'],
  dumbells: ['dumbbell'],
  bb: ['barbell'],
  kb: ['kettlebell'],
  ohp: ['overhead', 'press'],
  rdl: ['romanian', 'deadlift'],
  rdls: ['romanian', 'deadlift'],
  bw: ['bodyweight'],
  ext: ['extension'],
  pushup: ['push', 'up'],
  pullup: ['pull', 'up'],
  chinup: ['chin', 'up'],
  situp: ['sit', 'up'],
  latereal: ['lateral'],
  triceps: ['tricep'],
  biceps: ['bicep'],
}
const STOPWORDS = new Set(['the', 'a', 'an', 'with', 'on', 'and', 'of'])

/** Lower-case words with shorthand expanded and simple plurals dropped ("DB Curls" → dumbbell curl). */
export function nameTokens(name: string): string[] {
  return name
    .toLowerCase()
    .replace(/[-_/]/g, ' ')
    .replace(/[^a-z0-9 ]/g, '')
    .split(/\s+/)
    .filter((w) => w && !STOPWORDS.has(w))
    .flatMap((w) => ALIASES[w] ?? [w.length > 2 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w])
}

function levenshtein(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j]
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = tmp
    }
  }
  return row[b.length]
}

export type MatchReason = 'same' | 'spelling' | 'contains'

export const REASON_LABEL: Record<MatchReason, string> = {
  same: 'Same name, written differently',
  spelling: 'Spelled almost the same',
  contains: 'One name contains the other — maybe a variation',
}

/** How alike two exercise names are, or null when they're clearly different. */
export function nameMatch(a: string, b: string): { reason: MatchReason; score: number } | null {
  const ta = nameTokens(a)
  const tb = nameTokens(b)
  if (!ta.length || !tb.length) return null
  const ja = [...ta].sort().join(' ')
  const jb = [...tb].sort().join(' ')
  if (ja === jb) return { reason: 'same', score: 1 }
  const distance = levenshtein(ja, jb)
  if (distance <= Math.max(1, Math.floor(Math.max(ja.length, jb.length) * 0.15)))
    return { reason: 'spelling', score: 0.9 }
  const [small, big] = ta.length <= tb.length ? [new Set(ta), new Set(tb)] : [new Set(tb), new Set(ta)]
  if (small.size >= 2 && [...small].every((w) => big.has(w))) return { reason: 'contains', score: 0.6 }
  return null
}

export interface DuplicatePair {
  a: LibraryExercise
  b: LibraryExercise
  reason: MatchReason
  score: number
}

const pairKey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`)

/** Likely duplicates among active exercises (same unit only), best matches first. */
export function findDuplicates(exercises: LibraryExercise[], dismissed: Set<string> = new Set()): DuplicatePair[] {
  const active = exercises.filter((e) => !e.archived_at)
  const out: DuplicatePair[] = []
  for (let i = 0; i < active.length; i++)
    for (let j = i + 1; j < active.length; j++) {
      const [a, b] = [active[i], active[j]]
      if (a.unit !== b.unit || dismissed.has(pairKey(a.id, b.id))) continue
      const m = nameMatch(a.name, b.name)
      if (m) out.push({ a, b, ...m })
    }
  return out.sort((x, y) => y.score - x.score || x.a.name.localeCompare(y.a.name))
}

export const duplicateKey = (p: Pick<DuplicatePair, 'a' | 'b'>) => pairKey(p.a.id, p.b.id)

/** Existing exercises that look like a name being typed (warns before a duplicate is created). */
export function similarTo<E extends LibraryExercise>(name: string, exercises: E[], exceptId?: number): E[] {
  if (nameTokens(name).length === 0) return []
  return exercises
    .filter((e) => !e.archived_at && e.id !== exceptId)
    .map((e) => ({ e, m: nameMatch(name, e.name) }))
    .filter((x) => x.m)
    .sort((x, y) => y.m!.score - x.m!.score)
    .slice(0, 3)
    .map((x) => x.e)
}

/**
 * "Your" exercises: ones you've logged, have in a routine or created. Everything else is someone
 * else's, shown only when you ask for everyone's or search for it.
 */
export function myExerciseIds(
  me: string,
  exercises: LibraryExercise[],
  loggedIds: Iterable<number>,
  routineIds: Iterable<number>,
): Set<number> {
  const ids = new Set([...loggedIds, ...routineIds])
  for (const e of exercises) if (e.created_by === me) ids.add(e.id)
  return ids
}

/** Someone else's exercise added in the last `days` days (shown with a "New" tag). */
export function isNewFromOthers(e: LibraryExercise, me: string, today: string, days = 14): boolean {
  if (e.created_by === me || e.archived_at) return false
  return Date.parse(today) - Date.parse(e.created_at.slice(0, 10)) <= days * 86_400_000
}

/** A safe https link for a form video, or null. */
export function cleanVideoUrl(input: string | null | undefined): string | null {
  const value = input?.trim()
  if (!value) return null
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`)
    if (url.protocol === 'http:') url.protocol = 'https:'
    return url.protocol === 'https:' && url.hostname.includes('.') ? url.toString() : null
  } catch {
    return null
  }
}

/** YouTube video id from watch, youtu.be, shorts and embed links (for a thumbnail), else null. */
export function youTubeId(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    const u = new URL(url)
    const host = u.hostname.replace(/^(www|m)\./, '')
    let id: string | null = null
    if (host === 'youtu.be') id = u.pathname.slice(1)
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com')
      id = u.searchParams.get('v') ?? u.pathname.match(/^\/(shorts|embed|live)\/([^/]+)/)?.[2] ?? null
    return id && /^[\w-]{6,20}$/.test(id) ? id : null
  } catch {
    return null
  }
}
