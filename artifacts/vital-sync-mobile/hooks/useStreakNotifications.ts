import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

const NOTIF_ID_KEY = "streak_daily_notif_id";

const NOTIF_CONTENT = {
  title: "STREAK ENDANGERED",
  body: "Your streak resets at midnight — complete today's directive",
  sound: true,
};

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

async function cancelExisting(): Promise<void> {
  const existingId = await AsyncStorage.getItem(NOTIF_ID_KEY);
  if (existingId) {
    try {
      await Notifications.cancelScheduledNotificationAsync(existingId);
    } catch {}
    await AsyncStorage.removeItem(NOTIF_ID_KEY);
  }
}

export async function scheduleStreakNotification(): Promise<void> {
  if (Platform.OS === "web") return;

  const granted = await requestNotificationPermission();
  if (!granted) return;

  await cancelExisting();

  const id = await Notifications.scheduleNotificationAsync({
    content: NOTIF_CONTENT,
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: 21,
      minute: 0,
    },
  });

  await AsyncStorage.setItem(NOTIF_ID_KEY, id);
}

export async function cancelStreakNotification(): Promise<void> {
  if (Platform.OS === "web") return;

  await cancelExisting();

  const granted = (await Notifications.getPermissionsAsync()) as unknown as { granted: boolean };
  if (!granted.granted) return;

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(21, 0, 0, 0);

  const id = await Notifications.scheduleNotificationAsync({
    content: NOTIF_CONTENT,
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: tomorrow,
    },
  });

  await AsyncStorage.setItem(NOTIF_ID_KEY, id);
}
