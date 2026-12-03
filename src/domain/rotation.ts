export interface RotationRoutine {
  id: string
  rotation_position: number | null
}

/**
 * The routine to suggest next: the one after the most recently performed rotation routine,
 * wrapping around. Falls back to the first routine in the rotation.
 */
export function nextRoutineId(
  routines: RotationRoutine[],
  recentRoutineIds: (string | null)[],
): string | null {
  const rotation = routines
    .filter((r) => r.rotation_position !== null)
    .sort((a, b) => a.rotation_position! - b.rotation_position!)
  if (rotation.length === 0) return null

  const lastIndex = recentRoutineIds
    .map((id) => rotation.findIndex((r) => r.id === id))
    .find((i) => i >= 0)

  return lastIndex === undefined ? rotation[0].id : rotation[(lastIndex + 1) % rotation.length].id
}
