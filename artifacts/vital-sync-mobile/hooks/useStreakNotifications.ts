import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

const NOTIF_ID_KEY = "streak_daily_notif_id";
const MISSION_ALERTS_ENABLED_KEY = "mission_alerts_enabled";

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
