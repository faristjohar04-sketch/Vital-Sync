import { db, missionsTable, profileTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { pushEnabled, sendPushToAll } from "../routes/push";
import { getOrCreateProfile } from "../routes/profile";
import { logger } from "./logger";

const REMINDER_HOUR = 21; // 9 PM server time — evening nudge before the midnight streak cutoff
const FIRST_BREAK_HOUR = 20; // 8 PM server time — first-break personalised warning
let lastSentDate: string | null = null;
let lastFirstBreakDate: string | null = null;
// In-flight lock: prevents two overlapping async invocations from both sending
// the same push (e.g. if a slow DB/push call overlaps the next scheduler tick).
let firstBreakInFlight = false;

/** Exported for unit tests only — do not call directly in production code. */
export function _resetFirstBreakStateForTest() {
  lastFirstBreakDate = null;
  firstBreakInFlight = false;
}

export async function checkAndSendFirstBreakWarning(today: string) {
  if (!pushEnabled) return;
  if (lastFirstBreakDate === today) return;
  // Drop concurrent invocations before any await so the check-then-act is safe
  // within a single Node.js process.
  if (firstBreakInFlight) return;
  firstBreakInFlight = true;
  try {
    await _checkAndSendFirstBreakWarningInner(today);
  } finally {
    firstBreakInFlight = false;
  }
}

async function _checkAndSendFirstBreakWarningInner(today: string) {

  const profile = await getOrCreateProfile();
  const streak = profile.streak ?? 0;

  // Only fire for meaningful streaks (> 3 days)
  if (streak <= 3) return;

  // Only fire once per streak — if we already warned at this streak length, skip
  if (profile.firstBreakWarnSentStreak != null && profile.firstBreakWarnSentStreak >= streak) return;

  // Only fire if today's mission is not yet completed
  const [todayMission] = await db
    .select()
    .from(missionsTable)
    .where(eq(missionsTable.date, today))
    .limit(1);

  if (todayMission?.completed) {
    lastFirstBreakDate = today;
    return;
  }

  // Mark as sent before sending (prevents double-send on retry)
  lastFirstBreakDate = today;

  await db
    .update(profileTable)
    .set({ firstBreakWarnSentStreak: streak })
    .where(eq(profileTable.id, profile.id));

  await sendPushToAll({
    title: `${streak}-day streak at risk`,
    body: `You've never broken your ${streak}-day streak — don't let tonight be the first.`,
    tag: "first-break-warning",
  });

  logger.info({ date: today, streak }, "Sent first-break streak warning push notification");
}

async function checkAndSendReminder() {
  if (!pushEnabled) return;

  const now = new Date();
  const today = now.toISOString().split("T")[0];
  const hour = now.getHours();

  if (hour === FIRST_BREAK_HOUR) {
    await checkAndSendFirstBreakWarning(today);
  }

  if (hour !== REMINDER_HOUR) return;
  if (lastSentDate === today) return;

  const [todayMission] = await db.select().from(missionsTable).where(eq(missionsTable.date, today)).limit(1);
  if (todayMission?.completed) {
    lastSentDate = today;
    return;
  }

  lastSentDate = today;

  const profile = await getOrCreateProfile();
  const streak = profile.streak ?? 0;
  const title = streak > 0 ? `${streak}-Day Streak Endangered` : "Streak Endangered";
  const body = todayMission?.title
    ? `Complete "${todayMission.title}" before midnight or lose your ${streak > 0 ? `${streak}-day ` : ""}streak.`
    : "Your streak resets at midnight — complete today's directive now.";

  await sendPushToAll({
    title,
    body,
    tag: "streak-reminder",
  });
  logger.info({ date: today, streak }, "Sent streak reminder push notification");
}

export function startReminderScheduler() {
  if (!pushEnabled) {
    logger.info("Push notifications not configured (missing VAPID keys) — reminder scheduler disabled.");
    return;
  }
  setInterval(() => {
    checkAndSendReminder().catch((err) => logger.error({ err }, "Reminder scheduler error"));
  }, 60_000);
  logger.info({ reminderHour: REMINDER_HOUR, firstBreakHour: FIRST_BREAK_HOUR }, "Streak reminder scheduler started");
}
