/**
 * Least-squares line through the non-null values (x = index). Returns the fitted value at every
 * index, or null when there are fewer than 3 points to fit.
 */
export function trendLine(values: (number | null)[]): number[] | null {
  const pts = values.flatMap((y, x) => (y === null ? [] : [[x, y] as const]))
  if (pts.length < 3) return null

  const n = pts.length
  const sx = pts.reduce((s, [x]) => s + x, 0)
  const sy = pts.reduce((s, [, y]) => s + y, 0)
  const sxy = pts.reduce((s, [x, y]) => s + x * y, 0)
  const sxx = pts.reduce((s, [x]) => s + x * x, 0)
  const denom = n * sxx - sx * sx
  if (denom === 0) return null

  const slope = (n * sxy - sx * sy) / denom
  const intercept = (sy - slope * sx) / n
  return values.map((_, x) => Math.round((intercept + slope * x) * 10) / 10)
}
