/** Estimated one-rep max using the Epley formula: weight × (1 + reps / 30). */
export function estimateOneRepMax(weight: number, reps: number): number | null {
  if (weight <= 0 || reps <= 0) return null
  return Math.round(weight * (1 + reps / 30) * 10) / 10
}
