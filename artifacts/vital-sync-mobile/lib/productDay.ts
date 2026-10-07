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

/** The next mission becomes eligible at the UTC boundary after its assigned day. */
export function getNextMissionUnlockAt(missionDay: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(missionDay)) return null;
  const dayStart = new Date(`${missionDay}T00:00:00.000Z`);
  if (!Number.isFinite(dayStart.getTime()) || getProductDayKey(dayStart) !== missionDay) {
    return null;
  }
  dayStart.setUTCDate(dayStart.getUTCDate() + 1);
  return dayStart;
}