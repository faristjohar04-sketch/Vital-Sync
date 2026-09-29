export function missionsForDay<T extends { date: string }>(missions: T[], day: string): T[] {
  return missions.filter((mission) => mission.date === day);
}