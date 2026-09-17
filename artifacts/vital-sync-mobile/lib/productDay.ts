/**
 * Vital Sync's mission, streak, and Directive day is defined by the API in UTC.
 * Keep local persistence on the same boundary so completion state cannot drift
 * from the server near midnight.
 */
export function getProductDayKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function getMissionCompletionStorageKey(now = new Date()): string {
  return `completed_mission_${getProductDayKey(now)}`;
}