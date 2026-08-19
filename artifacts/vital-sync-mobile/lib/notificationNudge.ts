import AsyncStorage from "@react-native-async-storage/async-storage";
import { Linking } from "react-native";

import type { NotificationPermissionStatus } from "@/hooks/useStreakNotifications";

export const NOTIF_NUDGE_SHOWN_KEY = "notif_nudge_shown";
export const NOTIF_NUDGE_DENIED_SHOWN_KEY = "notif_nudge_denied_shown";

export type NotificationNudgeVariant = "undetermined" | "denied";

export type NudgeRefs = {
  nudgeShownRef: { current: boolean };
  deniedNudgeShownRef: { current: boolean };
};

export type MissionCompleteNudgeOptions = NudgeRefs & {
  status: NotificationPermissionStatus;
  setNudgeVariant: (variant: NotificationNudgeVariant) => void;
  requestNudge: () => void;
};

export function getNotificationNudgeContent(variant: NotificationNudgeVariant) {
  return variant === "denied"
    ? {
        title: "UPDATE NOTIFICATION SETTINGS",
        cta: "OPEN NOTIFICATION SETTINGS",
      }
    : {
        title: "RECEIVE TOMORROW'S DIRECTIVE",
        cta: "ENABLE NOTIFICATIONS",
      };
}

/**
 * Records and schedules the appropriate one-time notification nudge after a
 * mission completes. The denied variant keeps a separate flag so it remains
 * available to users who saw the earlier permission-request variant.
 */
export function requestMissionCompleteNudge({
  status,
  nudgeShownRef,
  deniedNudgeShownRef,
  setNudgeVariant,
  requestNudge,
}: MissionCompleteNudgeOptions): NotificationNudgeVariant | null {
  if (status === "undetermined" && !nudgeShownRef.current) {
    nudgeShownRef.current = true;
    AsyncStorage.setItem(NOTIF_NUDGE_SHOWN_KEY, "1");
    setNudgeVariant("undetermined");
    requestNudge();
    return "undetermined";
  }

  if (status === "denied" && !deniedNudgeShownRef.current) {
    deniedNudgeShownRef.current = true;
    AsyncStorage.setItem(NOTIF_NUDGE_DENIED_SHOWN_KEY, "1");
    setNudgeVariant("denied");
    requestNudge();
    return "denied";
  }

  return null;
}

/**
 * Records a user's explicit dismissal immediately. The shared flag prevents an
 * undetermined prompt from resurfacing, while the denied flag preserves the
 * Settings variant's own one-time guarantee across app restarts.
 */
export function dismissNotificationNudge(
  { nudgeShownRef, deniedNudgeShownRef }: NudgeRefs,
  variant: NotificationNudgeVariant,
) {
  nudgeShownRef.current = true;
  const writes = [AsyncStorage.setItem(NOTIF_NUDGE_SHOWN_KEY, "1")];

  if (variant === "denied") {
    deniedNudgeShownRef.current = true;
    writes.push(AsyncStorage.setItem(NOTIF_NUDGE_DENIED_SHOWN_KEY, "1"));
  }

  return Promise.all(writes);
}

export function openNotificationNudgeSettings(
  setShowNotifNudge: (visible: boolean) => void,
) {
  setShowNotifNudge(false);
  return Linking.openSettings();
}