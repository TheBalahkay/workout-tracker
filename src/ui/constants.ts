/** Chart colors (Chart.js needs literal values, not CSS variables). */
export const COLORS = {
  accent: 'var(--accent)',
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
  met: 'var(--accent)',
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

export const THEMES = [
  { id: 'iron', label: 'Iron', bg: '#0f0f13', accent: '#c8f135' },
  { id: 'ember', label: 'Ember', bg: '#120d0b', accent: '#ff8a3d' },
  { id: 'ocean', label: 'Ocean', bg: '#0a1018', accent: '#38d9f5' },
  { id: 'grape', label: 'Grape', bg: '#100c16', accent: '#c084fc' },
  { id: 'light', label: 'Daylight', bg: '#f4f4f7', accent: '#5b8c00' },
] as const
export type ThemeId = (typeof THEMES)[number]['id']
const THEME_KEY = 'iron.theme'

export function applyTheme(id: ThemeId) {
  const theme = THEMES.find((t) => t.id === id) ?? THEMES[0]
  if (theme.id === 'iron') document.documentElement.removeAttribute('data-theme')
  else document.documentElement.setAttribute('data-theme', theme.id)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.bg)
  localStorage.setItem(THEME_KEY, theme.id)
}

export const savedTheme = (): ThemeId => (localStorage.getItem(THEME_KEY) as ThemeId | null) ?? 'iron'
