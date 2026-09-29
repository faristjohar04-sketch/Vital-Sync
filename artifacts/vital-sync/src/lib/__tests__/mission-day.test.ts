import { describe, expect, it } from "vitest";
import { missionsForDay } from "../mission-day";

describe("daily mission focus", () => {
  it("excludes historical missions from today's available work and XP", () => {
    const missions = [
      { id: 1, date: "2026-09-28", completed: false, xpReward: 100 },
      { id: 2, date: "2026-09-28", completed: true, xpReward: 75 },
      { id: 3, date: "2026-09-29", completed: true, xpReward: 50 },
    ];

    const today = missionsForDay(missions, "2026-09-29");
    expect(today.map(({ id }) => id)).toEqual([3]);
    expect(today.filter((mission) => !mission.completed)).toEqual([]);
    expect(today.filter((mission) => mission.completed).reduce((xp, mission) => xp + mission.xpReward, 0)).toBe(50);
  });
});