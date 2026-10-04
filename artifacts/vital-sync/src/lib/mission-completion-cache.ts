import type { QueryClient } from "@tanstack/react-query";
import {
  getGetMissionsQueryKey,
  getGetStatsQueryKey,
  getGetTodayMissionQueryKey,
  type Mission,
  type MissionResult,
  type Stats,
} from "@workspace/api-client-react";
import { getMissionLevelProgress } from "./mission-level-progress";

const CONFIRMED_MISSION_DATE_KEY = "vs_confirmedMissionDate";

type ConfirmedMissionMarker = {
  date: string;
  missionId: number;
  userId: string;
};

function getLocalDateKey() {
  const date = new Date();
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

export function isMissionCompletionConfirmedToday(missionId?: number, userId?: string) {
  if (!missionId || !userId) return false;
  if (typeof window === "undefined") return false;
  try {
    const rawMarker = window.localStorage.getItem(CONFIRMED_MISSION_DATE_KEY);
    if (!rawMarker) return false;
    const marker: ConfirmedMissionMarker = JSON.parse(rawMarker);
    return marker.date === getLocalDateKey() &&
      marker.missionId === missionId &&
      marker.userId === userId;
  } catch {
    return false;
  }
}

function rememberConfirmedMissionCompletion(missionId: number, userId?: string) {
  if (!userId) return;
  if (typeof window === "undefined") return;
  try {
    const marker: ConfirmedMissionMarker = {
      date: getLocalDateKey(),
      missionId,
      userId,
    };
    window.localStorage.setItem(CONFIRMED_MISSION_DATE_KEY, JSON.stringify(marker));
  } catch {
    // Cache synchronization still covers sessions where storage is unavailable.
  }
}

/**
 * Applies the confirmed mission result to every shared mission surface before
 * the background refetch completes. The date-scoped marker protects navigation
 * from an in-flight stale response and naturally expires the next local day.
 */
export function applyMissionCompletionToCache(
  queryClient: QueryClient,
  result: MissionResult,
  userId?: string,
) {
  // Cancel before writing: a GET started before the completion POST must not
  // overwrite the confirmed result. Cancellation reverts synchronously.
  for (const queryKey of [
    getGetTodayMissionQueryKey(),
    getGetMissionsQueryKey(),
    getGetStatsQueryKey(),
  ]) {
    void queryClient.cancelQueries({ queryKey });
  }
  rememberConfirmedMissionCompletion(result.mission.id, userId);
  const completedMission: Mission = { ...result.mission, completed: true };

  queryClient.setQueryData<Mission>(
    getGetTodayMissionQueryKey(),
    (current) => {
      if (!current) return current;
      return current.id === completedMission.id
        ? completedMission
        : current;
    },
  );

  queryClient.setQueryData<Mission[]>(
    getGetMissionsQueryKey(),
    (current) => current?.map((mission) =>
      mission.id === completedMission.id ? completedMission : mission,
    ),
  );

  queryClient.setQueryData<Stats>(
    getGetStatsQueryKey(),
    (current) => {
      if (!current) return current;
      return {
        ...current,
        ...getMissionLevelProgress(result.newXp, result.newLevel),
        xp: result.newXp,
        level: result.newLevel,
        disciplineScore: result.newDisciplineScore,
        todayCompleted: true,
        streak: result.newStreak,
        longestStreak: Math.max(current.longestStreak ?? 0, result.newStreak),
      };
    },
  );
}