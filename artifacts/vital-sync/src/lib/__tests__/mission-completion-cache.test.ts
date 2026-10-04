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
  level: 1,
  levelName: "Rookie",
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
  xpProgress: 90,
  disciplineScore: 68,
  longestStreak: 3,
};

const result: MissionResult = {
  mission: { ...pendingMission, completed: true },
  xpEarned: 50,
  newXp: 500,
  newLevel: 2,
  newStreak: 4,
  leveledUp: true,
  newDisciplineScore: 70,
  promoted: false,
  newIdentity: null,
  streakRecovered: false,
  earnedBadges: [],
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
        xp: 500,
        level: 2,
        levelName: "Rookie II",
        xpProgress: 0,
        xpToNextLevel: 1000,
        disciplineScore: 70,
      });
    queryClient.clear();
  });

  it("prevents pre-completion requests from restoring pending mission or old stats", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const snapshots = [
      [getGetTodayMissionQueryKey(), pendingMission],
      [getGetMissionsQueryKey(), [pendingMission]],
      [getGetStatsQueryKey(), stats],
    ] as const;
    const resolveRequests: Array<() => void> = [];
    const requests = snapshots.map(([queryKey, snapshot]) => {
      queryClient.setQueryData(queryKey, snapshot);
      return queryClient.fetchQuery({
        queryKey,
        queryFn: () => new Promise<typeof snapshot>((resolve) => {
          resolveRequests.push(() => resolve(snapshot));
        }),
      }).catch(() => undefined); // Cancellation is the expected outcome.
    });

    applyMissionCompletionToCache(queryClient, result);
    resolveRequests.forEach((resolve) => resolve());
    await Promise.all(requests);

    expect(queryClient.getQueryData<Mission>(getGetTodayMissionQueryKey())?.completed).toBe(true);
    expect(queryClient.getQueryData<Mission[]>(getGetMissionsQueryKey())?.[0].completed).toBe(true);
    expect(queryClient.getQueryData<Stats>(getGetStatsQueryKey())).toMatchObject({
      todayCompleted: true, streak: 4, xp: 500, level: 2,
    });
    queryClient.clear();
  });

  it("uses absolute reward values so replaying a success does not add XP twice", () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(getGetStatsQueryKey(), stats);
    applyMissionCompletionToCache(queryClient, result);
    applyMissionCompletionToCache(queryClient, result);
    expect(queryClient.getQueryData<Stats>(getGetStatsQueryKey())).toMatchObject({
      xp: 500, streak: 4, level: 2,
    });
    queryClient.clear();
  });

  it("preserves a different current mission and unrelated stats", () => {
    const queryClient = new QueryClient();
    const otherMission = { ...pendingMission, id: 99 };
    queryClient.setQueryData(getGetTodayMissionQueryKey(), otherMission);
    queryClient.setQueryData(getGetMissionsQueryKey(), [pendingMission, otherMission]);
    queryClient.setQueryData(getGetStatsQueryKey(), stats);
    applyMissionCompletionToCache(queryClient, result);
    expect(queryClient.getQueryData(getGetTodayMissionQueryKey())).toEqual(otherMission);
    expect(queryClient.getQueryData<Mission[]>(getGetMissionsQueryKey())?.[1]).toEqual(otherMission);
    expect(queryClient.getQueryData<Stats>(getGetStatsQueryKey())).toMatchObject({
      mealsToday: 1, workoutsThisWeek: 2,
    });
    queryClient.clear();
  });
});