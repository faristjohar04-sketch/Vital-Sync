import { QueryClient } from "@tanstack/react-query";
import {
  getGetMissionsQueryKey,
  getGetStatsQueryKey,
  getGetTodayMissionQueryKey,
  type Mission,
  type MissionResult,
  type Stats,
} from "@workspace/api-client-react";
import { describe, expect, it } from "vitest";
import { applyMissionCompletionToCache } from "../mission-completion-cache";

const pendingMission: Mission = {
  id: 42,
  title: "Complete a focused walk",
  description: "Move for 20 minutes.",
  xpReward: 50,
  completed: false,
  date: "2026-08-24",
  category: "MOVEMENT",
};

const stats: Stats = {
  xp: 450,
  level: 2,
  levelName: "Rookie II",
  streak: 3,
  rank: "Private",
  identityName: "Civilian",
  nextIdentityName: "Cadet",
  identityProgress: 9,
  todayCompleted: false,
  totalMissions: 12,
  mealsToday: 1,
  workoutsThisWeek: 2,
  xpToday: 0,
  xpToNextLevel: 50,
  xpProgress: 0,
  disciplineScore: 68,
  longestStreak: 3,
};

const result: MissionResult = {
  mission: { ...pendingMission, completed: true },
  xpEarned: 50,
  newXp: 500,
  newLevel: 3,
  newStreak: 4,
  leveledUp: true,
  newDisciplineScore: 70,
  promoted: false,
  newIdentity: null,
  streakRecovered: false,
};

describe("applyMissionCompletionToCache", () => {
  it("synchronizes every shared mission surface before refetching", () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(getGetTodayMissionQueryKey(), pendingMission);
    queryClient.setQueryData(getGetMissionsQueryKey(), [pendingMission]);
    queryClient.setQueryData(getGetStatsQueryKey(), stats);

    applyMissionCompletionToCache(queryClient, result);

    expect(queryClient.getQueryData<Mission>(getGetTodayMissionQueryKey()))
      .toMatchObject({ id: 42, completed: true });
    expect(queryClient.getQueryData<Mission[]>(getGetMissionsQueryKey()))
      .toEqual([{ ...pendingMission, completed: true }]);
    expect(queryClient.getQueryData<Stats>(getGetStatsQueryKey()))
      .toMatchObject({
        todayCompleted: true,
        streak: 4,
        longestStreak: 4,
      });
  });
});