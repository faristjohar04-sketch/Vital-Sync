import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

const NOTIF_ID_KEY = "streak_daily_notif_id";
const MISSION_ALERTS_ENABLED_KEY = "mission_alerts_enabled";
export const EXPO_PUSH_TOKEN_KEY = "expo_push_token";

let expoPushSyncQueue: Promise<void> = Promise.resolve();

export type StreakNotifContext = {
  streak?: number;
  missionTitle?: string;
  missionCategory?: string;
};

function buildNotifContent(ctx?: StreakNotifContext) {
  const streak = ctx?.streak ?? 0;
  const title = streak > 0 ? `${streak}-DAY STREAK ENDANGERED` : "STREAK ENDANGERED";
  const body = ctx?.missionTitle
    ? `Complete "${ctx.missionTitle}" before midnight or lose your ${streak > 0 ? `${streak}-day ` : ""}streak.`
    : "Your streak resets at midnight — complete today's directive";
  return { title, body, sound: true };
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  const existing = (await Notifications.getPermissionsAsync()) as unknown as { granted: boolean };
  if (existing.granted) return true;
  const result = (await Notifications.requestPermissionsAsync()) as unknown as { granted: boolean };
  return result.granted;
}

export type NotificationPermissionStatus = "granted" | "undetermined" | "denied" | "unsupported";

export async function getNotificationPermissionStatus(): Promise<NotificationPermissionStatus> {
  if (Platform.OS === "web") return "unsupported";
  const result = (await Notifications.getPermissionsAsync()) as unknown as {
    granted: boolean;
    canAskAgain: boolean;
  };
  if (result.granted) return "granted";
  return result.canAskAgain ? "undetermined" : "denied";
}

/**
 * Removes the device's server-registered Expo token when the user opts out.
 * Keep the local token until the server confirms deletion so a transient
 * network failure can be retried rather than losing the identifier.
 */
function runExpoPushSync(operation: () => Promise<void>): Promise<void> {
  const result = expoPushSyncQueue.then(operation, operation);
  expoPushSyncQueue = result.catch(() => {});
  return result;
}

async function getCurrentExpoPushToken(): Promise<string> {
  const projectId =
    (Constants.expoConfig?.extra?.eas?.projectId as string | undefined) ??
    (Constants.easConfig?.projectId as string | undefined);
  const tokenData = await Notifications.getExpoPushTokenAsync(
    projectId ? { projectId } : {},
  );
  return tokenData.data;
}

function getExpoPushEndpoint(): string {
  const domain = process.env.EXPO_PUBLIC_DOMAIN;
  if (!domain) {
    throw new Error("EXPO_PUBLIC_DOMAIN is required to sync the Expo push token.");
  }
  return `https://${domain}/api/push/expo-token`;
}

async function deleteExpoPushToken(token: string, authToken: string): Promise<void> {
  const response = await fetch(getExpoPushEndpoint(), {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${authToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ token }),
  });

  if (!response.ok) {
    throw new Error(`Expo push token removal failed with status ${response.status}.`);
  }

  await AsyncStorage.removeItem(EXPO_PUSH_TOKEN_KEY);
}

export async function registerExpoPushToken(authToken: string): Promise<void> {
  if (Platform.OS === "web") return;

  return runExpoPushSync(async () => {
    if (!(await getMissionAlertsEnabled())) return;

    const token = await getCurrentExpoPushToken();
    if (!(await getMissionAlertsEnabled())) return;

    const response = await fetch(getExpoPushEndpoint(), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${authToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ token }),
    });

    if (!response.ok) {
      throw new Error(`Expo push token registration failed with status ${response.status}.`);
    }

    if (!(await getMissionAlertsEnabled())) {
      await deleteExpoPushToken(token, authToken);
      return;
    }

    await AsyncStorage.setItem(EXPO_PUSH_TOKEN_KEY, token);
  });
}

export async function unregisterExpoPushToken(authToken: string): Promise<void> {
  if (Platform.OS === "web") return;

  return runExpoPushSync(async () => {
    const token =
      (await AsyncStorage.getItem(EXPO_PUSH_TOKEN_KEY)) ??
      (await getCurrentExpoPushToken());
    await deleteExpoPushToken(token, authToken);
  });
}

/**
 * The OS permission and the user's in-app alert preference are independent.
 * Existing users default to enabled; only an explicit "off" choice is stored.
 */
export async function getMissionAlertsEnabled(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  return (await AsyncStorage.getItem(MISSION_ALERTS_ENABLED_KEY)) !== "0";
}

async function cancelExisting(): Promise<void> {
  const existingId = await AsyncStorage.getItem(NOTIF_ID_KEY);
  if (existingId) {
    try {
      await Notifications.cancelScheduledNotificationAsync(existingId);
    } catch {}
    await AsyncStorage.removeItem(NOTIF_ID_KEY);
  }
}

export async function scheduleStreakNotification(ctx?: StreakNotifContext): Promise<void> {
  if (Platform.OS === "web") return;
  if (!(await getMissionAlertsEnabled())) return;

  const granted = await requestNotificationPermission();
  if (!granted) return;

  await cancelExisting();

  const id = await Notifications.scheduleNotificationAsync({
    content: buildNotifContent(ctx),
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: 21,
      minute: 0,
    },
  });

  await AsyncStorage.setItem(NOTIF_ID_KEY, id);
}

export async function disableStreakNotifications(): Promise<void> {
  if (Platform.OS === "web") return;
  await cancelExisting();
}

export async function cancelStreakNotification(ctx?: StreakNotifContext): Promise<void> {
  if (Platform.OS === "web") return;
  if (!(await getMissionAlertsEnabled())) return;

  await cancelExisting();

  const granted = (await Notifications.getPermissionsAsync()) as unknown as { granted: boolean };
  if (!granted.granted) return;

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(21, 0, 0, 0);

  const id = await Notifications.scheduleNotificationAsync({
    content: buildNotifContent(ctx),
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: tomorrow,
    },
  });

  await AsyncStorage.setItem(NOTIF_ID_KEY, id);
}

// ── Morning Mission Briefing ────────────────────────────────────────────────

const MORNING_NOTIF_ID_KEY = "morning_briefing_notif_id";

function buildMorningContent(ctx?: StreakNotifContext) {
  const streak = ctx?.streak ?? 0;
  const streakLine = streak > 1 ? ` — ${streak}-day streak on the line` : "";
  const title = `MISSION BRIEFING${streakLine}`;
  const body = ctx?.missionTitle
    ? `Today's directive: "${ctx.missionTitle}". Execute it before midnight.`
    : "Your daily directive is ready. Report for duty, Operative.";
  return { title, body, sound: true };
}

async function cancelExistingMorning(): Promise<void> {
  const existingId = await AsyncStorage.getItem(MORNING_NOTIF_ID_KEY);
  if (existingId) {
    try {
      await Notifications.cancelScheduledNotificationAsync(existingId);
    } catch {}
    await AsyncStorage.removeItem(MORNING_NOTIF_ID_KEY);
  }
}

export async function scheduleMorningBriefing(ctx?: StreakNotifContext): Promise<void> {
  if (Platform.OS === "web") return;
  if (!(await getMissionAlertsEnabled())) return;

  const granted = await requestNotificationPermission();
  if (!granted) return;

  await cancelExistingMorning();

  const id = await Notifications.scheduleNotificationAsync({
    content: buildMorningContent(ctx),
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: 7,
      minute: 0,
    },
  });

  await AsyncStorage.setItem(MORNING_NOTIF_ID_KEY, id);
}

/** Refresh the two OS schedules when the app launches with permission granted. */
export async function refreshScheduledMissionAlerts(): Promise<void> {
  await Promise.all([
    scheduleStreakNotification(),
    scheduleMorningBriefing(),
  ]);
}

export async function cancelMorningBriefing(ctx?: StreakNotifContext): Promise<void> {
  if (Platform.OS === "web") return;
  if (!(await getMissionAlertsEnabled())) return;

  await cancelExistingMorning();

  const granted = (await Notifications.getPermissionsAsync()) as unknown as { granted: boolean };
  if (!granted.granted) return;

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(7, 0, 0, 0);

  const id = await Notifications.scheduleNotificationAsync({
    content: buildMorningContent(ctx),
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: tomorrow,
    },
  });

  await AsyncStorage.setItem(MORNING_NOTIF_ID_KEY, id);
}

/**
 * Records the user's opt-in before scheduling so every scheduler, including
 * the root-layout reschedule on app launch, respects the same preference.
 */
export async function enableMissionAlerts(ctx?: StreakNotifContext): Promise<void> {
  if (Platform.OS === "web") return;
  await AsyncStorage.setItem(MISSION_ALERTS_ENABLED_KEY, "1");
  await Promise.all([
    scheduleStreakNotification(ctx),
    scheduleMorningBriefing(ctx),
  ]);
}

/**
 * Cancels both local mission-alert schedules and persists the user's opt-out.
 */
export async function disableMissionAlerts(): Promise<void> {
  if (Platform.OS === "web") return;
  await AsyncStorage.setItem(MISSION_ALERTS_ENABLED_KEY, "0");
  await Promise.all([
    cancelExisting(),
    cancelExistingMorning(),
  ]);
}
