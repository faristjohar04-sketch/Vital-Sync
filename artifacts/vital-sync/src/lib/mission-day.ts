export function missionsForDay<T extends { date: string }>(missions: T[], day: string): T[] {
  return missions.filter((mission) => mission.date === day);
}

export function getNextMissionUnlockAt(missionDay: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(missionDay)) return null;
  const dayStart = new Date(`${missionDay}T00:00:00.000Z`);
  if (!Number.isFinite(dayStart.getTime()) || dayStart.toISOString().slice(0, 10) !== missionDay) {
    return null;
  }
  dayStart.setUTCDate(dayStart.getUTCDate() + 1);
  return dayStart;
}