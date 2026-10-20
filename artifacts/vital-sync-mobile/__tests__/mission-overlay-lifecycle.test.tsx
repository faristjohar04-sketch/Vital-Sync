/**
 * Screen-level lifecycle regression coverage, not a native-device test.
 * Emit AppState changes through the production screen's subscriptions and
 * deliberately hold entrance callbacks open to interrupt animations mid-flight.
 */
jest.mock("react-native", () => {
  const actual = jest.requireActual("react-native");
  const listeners = new Set<(mockState: string) => void>();
  const appState = {
    currentState: "active",
    addEventListener: (_event: string, listener: (mockState: string) => void) => {
      listeners.add(listener);
      return { remove: () => listeners.delete(listener) };
    },
    emit: (state: string) => {
      appState.currentState = state;
      listeners.forEach((listener) => listener(state));
    },
  };
  const result = Object.create(null);
  Object.defineProperties(result, Object.getOwnPropertyDescriptors(actual));
  Object.defineProperty(result, "AppState", { value: appState });
  return result;
});

jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn().mockResolvedValue(null),
    setItem: jest.fn().mockResolvedValue(undefined),
  },
}));
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@expo/vector-icons", () => ({
  Feather: () => null,
  MaterialCommunityIcons: () => null,
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
jest.mock("@tanstack/react-query", () => {
  const client = { invalidateQueries: jest.fn().mockResolvedValue(undefined) };
  return { useQueryClient: () => client };
});
jest.mock("@/components/LoopingHeartbeat", () => ({ LoopingHeartbeat: () => null }));
jest.mock("@/hooks/useStreakNotifications", () => ({
  cancelStreakNotification: jest.fn(),
  cancelMorningBriefing: jest.fn(),
  getNotificationPermissionStatus: jest.fn().mockResolvedValue("granted"),
}));
jest.mock("@/lib/nudgeEnable", () => ({
  restoreNotificationNudgeState: jest.fn(),
}));
jest.mock("@workspace/api-client-react", () => {
  const mission = {
    id: 182,
    title: "Lifecycle test mission",
    description: "Complete a short walk",
    category: "MOVEMENT",
    xpReward: 50,
    completed: false,
  };
  return {
    useGetTodayMission: () => ({ data: mission }),
    useGetTodayDirective: () => ({}),
    useGetStats: () => ({ data: { streak: 2, level: 1, xpProgress: 50, xpToNextLevel: 100 } }),
    useGetProfile: () => ({ data: { name: "Operative" } }),
    useGetOnboarding: () => ({}),
    useGetDailyReward: () => ({}),
    useCompleteMission: jest.fn(),
    useActivateStreakFreeze: () => ({}),
    useClaimDailyReward: () => ({}),
    getGetTodayMissionQueryKey: () => ["mission"],
    getGetStatsQueryKey: () => ["stats"],
    getGetDailyRewardQueryKey: () => ["dailyReward"],
    trackAnalyticsEvent: jest.fn().mockResolvedValue(undefined),
  };
});

import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react-native";
import { Animated, AppState } from "react-native";
import * as Haptics from "expo-haptics";
import { useCompleteMission } from "@workspace/api-client-react";
import MissionScreen from "../app/(tabs)/index";

const appState = AppState as typeof AppState & { emit: (state: string) => void };
type AnimationCallback = (result: { finished: boolean }) => void;

describe("mission overlays after backgrounding", () => {
  let animationCallbacks: AnimationCallback[];
  let mutate: jest.Mock;
  let timeoutSpy: jest.SpyInstance;
  let clearTimeoutSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-10-20T12:00:00Z"));
    animationCallbacks = [];
    appState.emit("active");
    jest.clearAllMocks();
    timeoutSpy = jest.spyOn(global, "setTimeout");
    clearTimeoutSpy = jest.spyOn(global, "clearTimeout");
    // Keep native-driver entrance animations in flight until the test
    // explicitly delivers completion or interruption.
    jest.spyOn(Animated, "parallel").mockImplementation(() => ({
      start: (callback?: AnimationCallback) => {
        if (callback) animationCallbacks.push(callback);
      },
      stop: jest.fn(),
      reset: jest.fn(),
    }));
    jest.spyOn(Animated, "timing").mockImplementation(() => ({
      start: jest.fn(),
      stop: jest.fn(),
      reset: jest.fn(),
    }));
    mutate = jest.fn((_input, options) => options.onSuccess({
      xpEarned: 50, newStreak: 3, leveledUp: true, newLevel: 2, earnedBadges: [],
    }));
    (useCompleteMission as jest.Mock).mockReturnValue({ mutate });
  });

  afterEach(async () => {
    await cleanup();
    jest.clearAllTimers();
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  async function completeMission() {
    await render(<MissionScreen />);
    // Flushing render first keeps storage promises outside the press's act scope.
    await fireEvent.press(screen.getByLabelText("Complete mission"));
    expect(mutate).toHaveBeenCalledTimes(1);
    expect(screen.getAllByText("MISSION COMPLETE")).toHaveLength(2);
    expect(screen.getByTestId("mission-xp-receipt-value")).toHaveTextContent("+50 XP");
  }

  async function advance(ms: number) {
    await act(async () => { jest.advanceTimersByTime(ms); });
  }

  async function changeState(state: string) {
    await act(async () => { appState.emit(state); });
  }

  function lastTimerWithDelay(delay: number) {
    const index = timeoutSpy.mock.calls.findLastIndex((call) => call[1] === delay);
    expect(index).toBeGreaterThanOrEqual(0);
    return timeoutSpy.mock.results[index].value;
  }

  function expectOverlaysDismissed() {
    // The persistent completed card remains, but the celebration is gone.
    expect(screen.getAllByText("MISSION COMPLETE")).toHaveLength(1);
    expect(screen.queryByText("LEVEL UP")).toBeNull();
    expect(screen.getByTestId("mission-xp-receipt-value")).toHaveTextContent("+50 XP");
  }

  it("does not replay celebration or start the pending level-up after interrupting entrance", async () => {
    await completeMission();
    await advance(100); // inside the 320ms celebration entrance; rank delay is 600ms
    const fadeTimer = lastTimerWithDelay(1_850);
    const rankStartTimer = lastTimerWithDelay(600);
    const stopAnimation = jest.spyOn(Animated.Value.prototype, "stopAnimation");
    stopAnimation.mockClear();
    await changeState("inactive");
    expectOverlaysDismissed();
    expect(clearTimeoutSpy).toHaveBeenCalledWith(fadeTimer);
    expect(clearTimeoutSpy).toHaveBeenCalledWith(rankStartTimer);
    expect(stopAnimation).toHaveBeenCalledTimes(4);
    await changeState("background");
    await advance(5_000);
    await changeState("active");
    await advance(5_000);
    expectOverlaysDismissed();
    expect(mutate).toHaveBeenCalledTimes(1);
  });

  it("dismisses the visible delayed level-up during its entrance and cancels its hold timer", async () => {
    await completeMission();
    await advance(700); // rank is visible, its 400ms entrance is still in flight
    expect(screen.getByText("LEVEL UP")).toBeTruthy();
    const entranceFinished = animationCallbacks[animationCallbacks.length - 1];
    const fadeTimer = lastTimerWithDelay(1_850);
    await changeState("inactive");
    // Model the native driver reporting an interrupted entrance while inactive.
    await act(async () => { entranceFinished({ finished: false }); });
    expectOverlaysDismissed();
    expect(clearTimeoutSpy).toHaveBeenCalledWith(fadeTimer);
    expect(timeoutSpy.mock.calls.filter((call) => call[1] === 2_200)).toHaveLength(0);
    const hapticsAtDismissal = (Haptics.notificationAsync as jest.Mock).mock.calls.length;
    await changeState("background");
    await changeState("active");
    await advance(10_000);
    expectOverlaysDismissed();
    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(hapticsAtDismissal);
  });

  it("cancels a level-up dismissal already scheduled by a finished entrance", async () => {
    await completeMission();
    await advance(1_100);
    expect(screen.getByText("LEVEL UP")).toBeTruthy();
    await act(async () => {
      animationCallbacks[animationCallbacks.length - 1]({ finished: true });
    });
    const rankDismissTimer = lastTimerWithDelay(2_200);
    await changeState("background"); // Android may skip inactive
    expect(clearTimeoutSpy).toHaveBeenCalledWith(rankDismissTimer);
    expectOverlaysDismissed();
    await changeState("active");
    await advance(10_000);
    expectOverlaysDismissed();
  });
});
