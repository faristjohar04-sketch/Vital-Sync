/**
 * A simulated OS notification queue survives a JS process restart. The real
 * Enable and root-startup schedulers must leave exactly one daily alert at
 * each time, rather than merely restoring the banner flag.
 */
const mockStorage = new Map<string, string>();
const mockScheduled = new Map<string, { trigger: { hour: number; minute: number } }>();
let mockNextId = 0;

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
  getPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
  scheduleNotificationAsync: jest.fn(async (request: { trigger: { hour: number; minute: number } }) => {
    const id = `scheduled-${++mockNextId}`;
    mockScheduled.set(id, request);
    return id;
  }),
  cancelScheduledNotificationAsync: jest.fn(async (id: string) => {
    mockScheduled.delete(id);
  }),
  SchedulableTriggerInputTypes: { DAILY: "daily", DATE: "date" },
}));

jest.mock("expo-constants", () => ({
  __esModule: true,
  default: { expoConfig: { extra: { eas: { projectId: "test-project" } } } },
}));

jest.mock("react-native", () => ({
  Platform: { OS: "ios" },
  Linking: { openSettings: jest.fn() },
}));

import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import {
  refreshScheduledMissionAlerts,
} from "@/hooks/useStreakNotifications";
import {
  REMINDER_BANNER_DISMISSED_KEY,
  restoreNotificationNudgeState,
  runNudgeEnable,
} from "@/lib/nudgeEnable";

beforeEach(() => {
  mockStorage.clear();
  mockScheduled.clear();
  mockNextId = 0;
  jest.clearAllMocks();
});

it("keeps one 7am briefing and one 9pm streak alert after Enable and app startup", async () => {
  await runNudgeEnable(
    { streak: 5, missionTitle: "IRON PROTOCOL", missionCategory: "STRENGTH" },
    {
      setReminderEnabling: jest.fn(),
      setReminderStatus: jest.fn(),
      setShowNotifNudge: jest.fn(),
      setReminderDismissed: jest.fn(),
    },
    { current: false },
  );

  expect(mockStorage.get(REMINDER_BANNER_DISMISSED_KEY)).toBe("1");
  expect([...mockScheduled.values()].map(({ trigger }) => trigger.hour).sort((a, b) => a - b)).toEqual([7, 21]);
  const previousIds = [...mockScheduled.keys()];

  // The JS process remounts; persisted storage and OS schedules remain.
  jest.clearAllMocks();
  let reminderDismissed = false;
  await restoreNotificationNudgeState(
    {
      setReminderStatus: jest.fn(),
      setReminderDismissed: (dismissed) => { reminderDismissed = dismissed; },
    },
    { nudgeShownRef: { current: false }, deniedNudgeShownRef: { current: false } },
  );
  expect(reminderDismissed).toBe(true);
  expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();

  // The root layout's granted-permission startup path refreshes both alerts.
  await refreshScheduledMissionAlerts();

  expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(2);
  for (const id of previousIds) {
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(id);
    expect(mockScheduled.has(id)).toBe(false);
  }
  expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
  expect([...mockScheduled.values()].map(({ trigger }) => [trigger.hour, trigger.minute]).sort(
    ([a], [b]) => a - b,
  )).toEqual([[7, 0], [21, 0]]);
  expect(mockScheduled.size).toBe(2);
  expect(AsyncStorage.getItem).toHaveBeenCalledWith(REMINDER_BANNER_DISMISSED_KEY);
});