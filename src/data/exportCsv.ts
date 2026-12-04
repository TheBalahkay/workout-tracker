import type { AppData } from './appData'

const cell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
const line = (values: unknown[]) => values.map(cell).join(',')

/** One row per set, plus a body-weight section — opens cleanly in Sheets/Excel and AI tools. */
export function buildCsv(data: AppData): string {
  const names = new Map(data.exercises.map((e) => [e.id, e.name]))
  const rows = [
    line(['Date', 'Routine', 'Exercise', 'Set', 'Reps', 'Weight', 'RIR', 'Duration (sec)', 'Notes', 'PR excluded']),
  ]
  for (const s of [...data.sessions].reverse()) {
    for (const se of s.session_exercises) {
      for (const set of se.sets) {
        rows.push(
          line([
            s.performed_on,
            s.routine?.name ?? '',
            names.get(se.exercise_id) ?? se.exercise_id,
            set.set_number,
            set.reps,
            set.weight,
            set.rir,
            set.duration_sec,
            set.set_number === 1 ? se.notes : '',
            se.pr_excluded_reason ?? '',
          ]),
        )
      }
    }
  }
  rows.push('', line(['Date', 'Body weight (lbs)']))
  for (const bw of [...data.bodyWeights].reverse()) rows.push(line([bw.measured_on, bw.weight_lbs]))
  return rows.join('\n')
}

export function downloadText(filename: string, text: string, type: string) {
  const blob = new Blob(['\uFEFF' + text], { type: `${type};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadCsv(data: AppData, filename: string) {
  downloadText(filename, buildCsv(data), 'text/csv')
}
