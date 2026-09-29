/**
 * nudgeEnable.ts
 *
 * Pure logic for the "ENABLE NOTIFICATIONS" button on the nudge modal.
 * Extracted so tests can import and exercise the real production code path
 * rather than duplicating it.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  scheduleStreakNotification,
  scheduleMorningBriefing,
  getNotificationPermissionStatus,
  type NotificationPermissionStatus,
} from "@/hooks/useStreakNotifications";

export const REMINDER_BANNER_DISMISSED_KEY = "reminder_banner_dismissed";

export type NudgeCtx = {
  streak: number;
  missionTitle?: string;
  missionCategory?: string;
};

export type NudgeEnableSetters = {
  setReminderEnabling: (v: boolean) => void;
  setReminderStatus: (v: NotificationPermissionStatus) => void;
  setShowNotifNudge: (v: boolean) => void;
  setReminderDismissed: (v: boolean) => void;
};

/**
 * Schedules both the streak alert and the 7am morning briefing,
 * refreshes the OS permission status, hides the nudge modal, and
 * permanently dismisses the top reminder banner.
 *
 * This is the shared implementation used by handleNudgeEnable in
 * app/(tabs)/index.tsx and exercised directly in tests.
 */
export async function runNudgeEnable(
  ctx: NudgeCtx,
  setters: NudgeEnableSetters,
  inFlight: { current: boolean },
): Promise<NotificationPermissionStatus | undefined> {
  if (inFlight.current) return;
  inFlight.current = true;
  setters.setReminderEnabling(true);
  try {
    await Promise.all([
      scheduleStreakNotification(ctx),
      scheduleMorningBriefing(ctx),
    ]);
    const status = await getNotificationPermissionStatus();
    setters.setReminderStatus(status);
    setters.setShowNotifNudge(false);
    // Also mark the persistent banner as dismissed since the user already acted
    setters.setReminderDismissed(true);
    AsyncStorage.setItem(REMINDER_BANNER_DISMISSED_KEY, "1"); // fire-and-forget
    return status;
  } finally {
    inFlight.current = false;
    setters.setReminderEnabling(false);
  }
}
