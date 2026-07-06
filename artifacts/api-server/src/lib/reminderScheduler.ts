import { db, missionsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { pushEnabled, sendPushToAll } from "../routes/push";
import { getOrCreateProfile } from "../routes/profile";
import { logger } from "./logger";

const REMINDER_HOUR = 20; // 8 PM server time — evening nudge before the midnight streak cutoff
let lastSentDate: string | null = null;

async function checkAndSendReminder() {
  if (!pushEnabled) return;

  const now = new Date();
  if (now.getHours() !== REMINDER_HOUR) return;

  const today = now.toISOString().split("T")[0];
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
  logger.info({ reminderHour: REMINDER_HOUR }, "Streak reminder scheduler started");
}
