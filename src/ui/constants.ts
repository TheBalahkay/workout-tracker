/** Chart colors (Chart.js needs literal values, not CSS variables). */
export const COLORS = {
  accent: '#c8f135',
  gold: '#ffd700',
  muted: '#8a8aa6',
  blue: '#60a5fa',
  excluded: '#4a4a5e',
} as const

export const PR_EXCLUSION_REASONS = ['Bad form', 'Pre-injury', 'Spotted / assisted', 'Mis-logged', 'Other'] as const
