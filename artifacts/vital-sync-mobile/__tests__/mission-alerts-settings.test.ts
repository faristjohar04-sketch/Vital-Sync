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
  getExpoPushTokenAsync: jest.fn(),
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

jest.mock("expo-constants", () => ({
  __esModule: true,
  default: {
    expoConfig: { extra: { eas: { projectId: "test-project" } } },
  },
}));

import {
  disableMissionAlerts,
  enableMissionAlerts,
  EXPO_PUSH_TOKEN_KEY,
  getMissionAlertsEnabled,
  registerExpoPushToken,
  scheduleMorningBriefing,
  scheduleStreakNotification,
  unregisterExpoPushToken,
} from "@/hooks/useStreakNotifications";
import * as Notifications from "expo-notifications";

const mockGetPermissionsAsync = Notifications.getPermissionsAsync as jest.Mock;
const mockGetExpoPushTokenAsync = Notifications.getExpoPushTokenAsync as jest.Mock;
const mockRequestPermissionsAsync = Notifications.requestPermissionsAsync as jest.Mock;
const mockScheduleNotificationAsync = Notifications.scheduleNotificationAsync as jest.Mock;
const mockCancelScheduledNotificationAsync = Notifications.cancelScheduledNotificationAsync as jest.Mock;

describe("Mission Alerts settings", () => {
  const originalDomain = process.env.EXPO_PUBLIC_DOMAIN;

  beforeEach(() => {
    mockStorage.clear();
    jest.clearAllMocks();
    process.env.EXPO_PUBLIC_DOMAIN = "api.example.test";
    mockGetPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true });
    mockGetExpoPushTokenAsync.mockResolvedValue({
      data: "ExponentPushToken[current-device]",
    });
    mockRequestPermissionsAsync.mockResolvedValue({ granted: true });
    mockScheduleNotificationAsync.mockImplementation(async ({ trigger }) =>
      trigger.hour === 7 ? "morning-alert" : "evening-alert",
    );
  });

  afterAll(() => {
    if (originalDomain === undefined) {
      delete process.env.EXPO_PUBLIC_DOMAIN;
    } else {
      process.env.EXPO_PUBLIC_DOMAIN = originalDomain;
    }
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

  it("removes the stored Expo token after the server confirms opt-out", async () => {
    const token = "ExponentPushToken[test-token]";
    mockStorage.set(EXPO_PUSH_TOKEN_KEY, token);
    const fetchMock = jest
      .spyOn(global, "fetch")
      .mockResolvedValue({ ok: true, status: 200 } as Response);

    await unregisterExpoPushToken("clerk-session-token");

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.test/api/push/expo-token",
      expect.objectContaining({
        method: "DELETE",
        headers: expect.objectContaining({
          Authorization: "Bearer clerk-session-token",
        }),
        body: JSON.stringify({ token }),
      }),
    );
    expect(mockStorage.has(EXPO_PUSH_TOKEN_KEY)).toBe(false);
    fetchMock.mockRestore();
  });

  it("keeps the Expo token available for retry when server removal fails", async () => {
    const token = "ExponentPushToken[retry-token]";
    mockStorage.set(EXPO_PUSH_TOKEN_KEY, token);
    const fetchMock = jest
      .spyOn(global, "fetch")
      .mockResolvedValue({ ok: false, status: 503 } as Response);

    await expect(unregisterExpoPushToken("clerk-session-token")).rejects.toThrow(
      "Expo push token removal failed with status 503.",
    );

    expect(mockStorage.get(EXPO_PUSH_TOKEN_KEY)).toBe(token);
    fetchMock.mockRestore();
  });

  it("uses the current device token when an existing install has no cached token", async () => {
    const fetchMock = jest
      .spyOn(global, "fetch")
      .mockResolvedValue({ ok: true, status: 200 } as Response);

    await unregisterExpoPushToken("clerk-session-token");

    expect(mockGetExpoPushTokenAsync).toHaveBeenCalledWith({
      projectId: "test-project",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.test/api/push/expo-token",
      expect.objectContaining({
        method: "DELETE",
        body: JSON.stringify({ token: "ExponentPushToken[current-device]" }),
      }),
    );
    fetchMock.mockRestore();
  });

  it("deletes an in-flight registration if the user opts out before it finishes", async () => {
    let finishRegistration!: (response: Response) => void;
    const registrationResponse = new Promise<Response>((resolve) => {
      finishRegistration = resolve;
    });
    const fetchMock = jest
      .spyOn(global, "fetch")
      .mockReturnValueOnce(registrationResponse)
      .mockResolvedValueOnce({ ok: true, status: 200 } as Response);

    const registration = registerExpoPushToken("clerk-session-token");
    for (let attempt = 0; attempt < 10 && fetchMock.mock.calls.length === 0; attempt += 1) {
      await Promise.resolve();
    }
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await disableMissionAlerts();
    finishRegistration({ ok: true, status: 200 } as Response);
    await registration;

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "https://api.example.test/api/push/expo-token",
      expect.objectContaining({ method: "POST" }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "https://api.example.test/api/push/expo-token",
      expect.objectContaining({
        method: "DELETE",
        body: JSON.stringify({ token: "ExponentPushToken[current-device]" }),
      }),
    );
    expect(mockStorage.has(EXPO_PUSH_TOKEN_KEY)).toBe(false);
    fetchMock.mockRestore();
  });
});