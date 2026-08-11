/**
 * Tick-flash crossing detection — production logic shared with tests.
 *
 * Extracted from VideoTemplate.tsx so the unit tests exercise the actual
 * snap-point list and predicate rather than duplicating them.
 */

/** Keyframe snap points (seconds): title-in, tagline-in, fade-out */
export const SNAP_POINTS: { t: number; label: string }[] = [
  { t: 2, label: 'Title in' },
  { t: 4, label: 'Tagline in' },
  { t: 9, label: 'Fade out' },
];

/** How far past a snap point the crossing window stays open (seconds). */
export const CROSSING_WINDOW_S = 0.4;

/**
 * Returns every snap point crossed in a single time step.
 *
 * A crossing is detected when:
 *   - The previous time was strictly before the snap point, AND
 *   - The current time is at or past the snap point, AND
 *   - The current time is still within the crossing window (< 0.4 s past the snap).
 *
 * This means a backwards jump (loop reset: prev ≈ 10 s → current ≈ 0 s) will
 * never satisfy `prev < snapT` for snap points already passed, so no spurious
 * flash fires on loop.
 *
 * @param prev - Time value from the previous animation frame (seconds).
 * @param current - Time value from the current animation frame (seconds).
 * @returns Array of snap points whose crossing was detected (usually 0 or 1).
 */
export function detectTickCrossings(
  prev: number,
  current: number,
): { t: number; label: string }[] {
  const crossed: { t: number; label: string }[] = [];
  for (const snap of SNAP_POINTS) {
    if (prev < snap.t && current >= snap.t && current - snap.t < CROSSING_WINDOW_S) {
      crossed.push(snap);
    }
  }
  return crossed;
}
