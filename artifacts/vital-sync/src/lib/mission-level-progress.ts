// Keep these bands aligned with the API's getLevelInfo. MissionResult includes
// the authoritative XP and level, but not the header's progress fields.
const LEVEL_BANDS = [
  { level: 1, min: 0, name: "Rookie" },
  { level: 2, min: 500, name: "Rookie II" },
  { level: 3, min: 1500, name: "Rookie III" },
  { level: 4, min: 3000, name: "Disciplined" },
  { level: 5, min: 5000, name: "Disciplined II" },
  { level: 6, min: 7500, name: "Disciplined III" },
  { level: 7, min: 10000, name: "Warrior" },
  { level: 8, min: 15000, name: "Warrior II" },
  { level: 9, min: 20000, name: "Warrior III" },
  { level: 10, min: 30000, name: "Elite" },
  { level: 20, min: 50000, name: "Elite II" },
  { level: 50, min: 100000, name: "Champion" },
];

export function getMissionLevelProgress(xp: number, level: number) {
  const index = LEVEL_BANDS.findIndex((band) => band.level === level);
  const current = LEVEL_BANDS[index];
  const next = LEVEL_BANDS[index + 1];
  if (!current) return {};
  return {
    levelName: current.name,
    xpToNextLevel: next ? next.min - xp : 0,
    xpProgress: next
      ? Math.round(((xp - current.min) / (next.min - current.min)) * 100)
      : 100,
  };
}