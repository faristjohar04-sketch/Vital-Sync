const mockStorage = new Map<string, string>();

jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (key: string) => mockStorage.get(key) ?? null),
    setItem: jest.fn(async (key: string, value: string) => {
      mockStorage.set(key, value);
    }),
    removeItem: jest.fn(async (key: string) => {
      mockStorage.delete(key);
    }),
  },
}));

jest.mock("expo-notifications", () => ({
  __esModule: true,
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  SchedulableTriggerInputTypes: {
    DAILY: "daily",
    DATE: "date",
  },
}));

jest.mock("react-native", () => ({
  Platform: { OS: "ios" },
}));

import {
  disableMissionAlerts,
  enableMissionAlerts,
  getMissionAlertsEnabled,
  scheduleMorningBriefing,
  scheduleStreakNotification,
} from "@/hooks/useStreakNotifications";
import * as Notifications from "expo-notifications";

const mockGetPermissionsAsync = Notifications.getPermissionsAsync as jest.Mock;
const mockRequestPermissionsAsync = Notifications.requestPermissionsAsync as jest.Mock;
const mockScheduleNotificationAsync = Notifications.scheduleNotificationAsync as jest.Mock;
const mockCancelScheduledNotificationAsync = Notifications.cancelScheduledNotificationAsync as jest.Mock;

describe("Mission Alerts settings", () => {
  beforeEach(() => {
    mockStorage.clear();
    jest.clearAllMocks();
    mockGetPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true });
    mockRequestPermissionsAsync.mockResolvedValue({ granted: true });
    mockScheduleNotificationAsync.mockImplementation(async ({ trigger }) =>
      trigger.hour === 7 ? "morning-alert" : "evening-alert",
    );
  });

  it("turns both alerts off and schedules both again when re-enabled", async () => {
    await enableMissionAlerts({ streak: 4, missionTitle: "Morning Run" });

    expect(await getMissionAlertsEnabled()).toBe(true);
    expect(mockScheduleNotificationAsync).toHaveBeenCalledTimes(2);

    await disableMissionAlerts();

    expect(await getMissionAlertsEnabled()).toBe(false);
    expect(mockCancelScheduledNotificationAsync).toHaveBeenCalledWith("morning-alert");
    expect(mockCancelScheduledNotificationAsync).toHaveBeenCalledWith("evening-alert");

    mockScheduleNotificationAsync.mockClear();
    await Promise.all([
      scheduleStreakNotification(),
      scheduleMorningBriefing(),
    ]);
    expect(mockScheduleNotificationAsync).not.toHaveBeenCalled();

    await enableMissionAlerts({ streak: 4, missionTitle: "Morning Run" });

    expect(await getMissionAlertsEnabled()).toBe(true);
    expect(mockScheduleNotificationAsync).toHaveBeenCalledTimes(2);
  });
});