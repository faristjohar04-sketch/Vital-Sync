import { db, missionsTable, profileTable } from "@workspace/db";
import { and, eq, isNotNull, isNull, lt, or } from "drizzle-orm";
import { pushEnabled, sendPushToUser, sendExpoPushToUser } from "../routes/push";
import { logger } from "./logger";

const REMINDER_HOUR = 21; // 9 PM server time — evening nudge before the midnight streak cutoff
const FIRST_BREAK_HOUR = 20; // 8 PM server time — first-break personalised warning
let lastSentDate: string | null = null;
// In-flight lock: prevents two overlapping async invocations from both sending
// the same push (e.g. if a slow DB/push call overlaps the next scheduler tick).
let firstBreakInFlight = false;

/** Exported for unit tests only — do not call directly in production code. */
export function _resetFirstBreakStateForTest() {
  firstBreakInFlight = false;
}

export async function checkAndSendFirstBreakWarning(today: string) {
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
  // The scheduler has no request context. Enumerate known, user-owned
  // profiles instead of trying to create/read one without a Clerk user ID.
  const profiles = await db
    .select()
    .from(profileTable)
    .where(isNotNull(profileTable.clerkId));

  for (const profile of profiles) {
    const userId = profile.clerkId;
    const streak = profile.streak ?? 0;

    // Only fire for meaningful streaks (> 3 days), and only for a profile
    // that belongs to an authenticated user.
    if (!userId || streak <= 3) continue;
    if (
      profile.firstBreakWarnSentStreak != null &&
      profile.firstBreakWarnSentStreak >= streak
    ) {
      continue;
    }

    // Only fire if today's mission is not yet completed for this user.
    const [todayMission] = await db
      .select()
      .from(missionsTable)
      .where(and(eq(missionsTable.userId, userId), eq(missionsTable.date, today)))
      .limit(1);
    if (todayMission?.completed) continue;

    // Claim the warning atomically. The conditional update makes the
    // once-per-streak guarantee hold across multiple API instances.
    const claimed = await db
      .update(profileTable)
      .set({ firstBreakWarnSentStreak: streak })
      .where(
        and(
          eq(profileTable.id, profile.id),
          or(
            isNull(profileTable.firstBreakWarnSentStreak),
            lt(profileTable.firstBreakWarnSentStreak, streak),
          ),
        ),
      )
      .returning({ id: profileTable.id });
    if (claimed.length === 0) continue;

    const payload = {
      title: `${streak}-day streak at risk`,
      body: `You've never broken your ${streak}-day streak — don't let tonight be the first.`,
    };

    // Send only to this user's web and mobile subscribers.
    await Promise.all([
      sendPushToUser(userId, { ...payload, tag: "first-break-warning" }),
      sendExpoPushToUser(userId, payload),
    ]);

    logger.info({ date: today, streak }, "Sent first-break streak warning push notification");
  }
}

async function checkAndSendReminder(now = new Date()) {
  const today = now.toISOString().split("T")[0];
  const hour = now.getHours();

  if (hour === FIRST_BREAK_HOUR) {
    await checkAndSendFirstBreakWarning(today);
  }

  if (hour !== REMINDER_HOUR) return;
  if (lastSentDate === today) return;
  if (!pushEnabled) return; // 9 PM reminder is web-push only (mobile has its own local scheduled notif)

  lastSentDate = today;

  const profiles = await db
    .select()
    .from(profileTable)
    .where(isNotNull(profileTable.clerkId));

  for (const profile of profiles) {
    const userId = profile.clerkId;
    if (!userId) continue;

    const [todayMission] = await db
      .select()
      .from(missionsTable)
      .where(and(eq(missionsTable.userId, userId), eq(missionsTable.date, today)))
      .limit(1);
    if (todayMission?.completed) continue;

    const streak = profile.streak ?? 0;
    const title = streak > 0 ? `${streak}-Day Streak Endangered` : "Streak Endangered";
    const body = todayMission?.title
      ? `Complete "${todayMission.title}" before midnight or lose your ${streak > 0 ? `${streak}-day ` : ""}streak.`
      : "Your streak resets at midnight — complete today's directive now.";

    await sendPushToUser(userId, {
      title,
      body,
      tag: "streak-reminder",
    });
    logger.info({ date: today, streak }, "Sent streak reminder push notification");
  }
}

/** Exported for deterministic scheduler clock tests only. */
export async function _runReminderSchedulerTickForTest(now: Date) {
  await checkAndSendReminder(now);
}

export function startReminderScheduler() {
  // Start the scheduler unconditionally — the 8 PM first-break warning uses
  // Expo push (no VAPID keys required). The 9 PM web-push reminder guards
  // itself inside checkAndSendReminder.
  setInterval(() => {
    checkAndSendReminder().catch((err) => logger.error({ err }, "Reminder scheduler error"));
  }, 60_000);
  logger.info(
    { reminderHour: REMINDER_HOUR, firstBreakHour: FIRST_BREAK_HOUR, webPushEnabled: pushEnabled },
    "Streak reminder scheduler started"
  );
}
