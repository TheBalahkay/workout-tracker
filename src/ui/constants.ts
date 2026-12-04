/** Chart colors (Chart.js needs literal values, not CSS variables). */
export const COLORS = {
  accent: '#c8f135',
  pr: '#ff5ca8',
  muted: '#8a8aa6',
  blue: '#60a5fa',
  excluded: '#4a4a5e',
} as const

export const PR_EXCLUSION_REASONS = ['Bad form', 'Pre-injury', 'Spotted / assisted', 'Mis-logged', 'Other'] as const

/** Strength-rank tiers, Beginner → Elite (index = standards level). */
export const RANK_COLORS = ['#94A3B8', '#10B981', '#3B82F6', '#A855F7', '#F59E0B'] as const
export const UNRANKED_COLOR = '#3a3a4a'
export const rankColor = (level: number | null | undefined) =>
  level === null || level === undefined || level < 0 ? UNRANKED_COLOR : RANK_COLORS[Math.min(level, 4)]

/** Weekly volume status colors. */
export const VOLUME_COLORS = {
  untrained: '#3a3a4a',
  below: '#f97316',
  met: '#c8f135',
  heavy: '#ef4444',
} as const

export const ROUTINE_TAG_SUGGESTIONS = [
  'strength',
  'hypertrophy',
  'rehab',
  'injury recovery',
  'mobility',
  'arm specialization',
  'conditioning',
  'home',
] as const

/** Tags whose features are still being designed — shown with a WIP badge. */
export const WIP_TAGS = new Set(['rehab', 'injury recovery'])
