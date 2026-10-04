// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  getGetStatsQueryKey,
  getGetTodayMissionQueryKey,
  type Mission,
  type MissionResult,
  type Stats,
} from "@workspace/api-client-react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Layout } from "@/components/layout";
import { applyMissionCompletionToCache } from "../mission-completion-cache";

vi.mock("@clerk/react", () => ({
  useUser: () => ({ user: { id: "test-operative" } }),
  useClerk: () => ({ signOut: vi.fn() }),
}));
vi.mock("@/components/bottom-nav", () => ({ BottomNav: () => null }));
vi.mock("wouter", () => ({
  useLocation: () => ["/onboarding", vi.fn()],
  Link: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("onboarding mission shell", () => {
  it.each([false, true])(
    "removes pending feedback and updates the header without a GET (storage blocked: %s)",
    async (storageBlocked) => {
      const client = new QueryClient({
        defaultOptions: { queries: { staleTime: Infinity, retry: false } },
      });
      const fetchSpy = vi.spyOn(globalThis, "fetch");
      const mission: Mission = {
        id: 42, title: "Walk", description: "Walk for 20 minutes",
        xpReward: 50, completed: false, date: "2026-10-03", category: "MOVEMENT",
      };
      const stats: Stats = {
        xp: 450, level: 1, levelName: "Rookie", streak: 3, rank: "Private",
        identityName: "Civilian", nextIdentityName: "Cadet", identityProgress: 0,
        todayCompleted: false, totalMissions: 12, mealsToday: 0,
        workoutsThisWeek: 0, xpToday: 0, xpToNextLevel: 50, xpProgress: 90,
        disciplineScore: 68, longestStreak: 3,
      };
      const result: MissionResult = {
        mission: { ...mission, completed: true }, xpEarned: 50, newXp: 500,
        newLevel: 2, newStreak: 4, leveledUp: true, newDisciplineScore: 70,
        promoted: false, newIdentity: null, streakRecovered: false, earnedBadges: [],
      };
      client.setQueryData(getGetStatsQueryKey(), stats);
      client.setQueryData(getGetTodayMissionQueryKey(), mission);
      if (storageBlocked) {
        vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
          throw new Error("Storage unavailable");
        });
        vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
          throw new Error("Storage unavailable");
        });
      }
      const shell = () => (
        <QueryClientProvider client={client}>
          <Layout><div>Onboarding questions</div></Layout>
        </QueryClientProvider>
      );
      const { unmount } = render(shell());
      expect(screen.getByRole("link", { name: /today's mission is pending/i })).toBeTruthy();
      expect(screen.getByText("3d")).toBeTruthy();
      expect(screen.getByText("Lv.1")).toBeTruthy();

      await act(async () => {
        applyMissionCompletionToCache(client, result, "test-operative");
      });
      // React Query batches observer notifications onto the next render.
      await waitFor(() => {
        expect(screen.queryByRole("link", { name: /today's mission is pending/i })).toBeNull();
      });
      expect(screen.getByText("4d")).toBeTruthy();
      expect(screen.getByText("Lv.2")).toBeTruthy();
      expect(screen.getByText("1000 XP to Lv.3")).toBeTruthy();

      // Re-entering the onboarding shell must use the same confirmed state.
      unmount();
      render(shell());
      expect(screen.queryByRole("link", { name: /today's mission is pending/i })).toBeNull();
      expect(screen.getByText("4d")).toBeTruthy();
      expect(fetchSpy).not.toHaveBeenCalled();
      client.clear();
    },
  );
});