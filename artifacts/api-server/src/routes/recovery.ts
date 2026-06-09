import { Router } from "express";
import { db } from "@workspace/db";
import { recoveryLogsTable, profileTable, waterLogsTable } from "@workspace/db";
import { eq, gte } from "drizzle-orm";
import { getOrCreateProfile } from "./profile";
import { getOrCreateGoals } from "./goals";

const router = Router();

function todayDate() {
  return new Date().toISOString().split("T")[0];
}

function todayStart() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export async function getOrCreateRecoveryLog() {
  const date = todayDate();
  const existing = await db.select().from(recoveryLogsTable)
    .where(eq(recoveryLogsTable.date, date)).limit(1);
  if (existing.length > 0) return existing[0];
  const [created] = await db.insert(recoveryLogsTable).values({ date }).returning();
  return created;
}

async function getWaterPct() {
  const waterLogs = await db.select().from(waterLogsTable)
    .where(gte(waterLogsTable.loggedAt, todayStart()));
  const goals = await getOrCreateGoals();
  const totalOz = waterLogs.reduce((sum, l) => sum + l.amount, 0);
  return Math.min(100, (totalOz / goals.waterTarget) * 100);
}

function computeRecoveryScore(
  sleepHours: number | null | undefined,
  mobilityCompleted: boolean,
  waterPct: number
): number {
  let score = 0;
  if (sleepHours != null) score += Math.min(40, Math.round((sleepHours / 8) * 40));
  score += Math.round((waterPct / 100) * 30);
  if (mobilityCompleted) score += 30;
  return score;
}

async function formatLog(log: Awaited<ReturnType<typeof getOrCreateRecoveryLog>>) {
  const waterPct = await getWaterPct();
  return {
    date: log.date,
    sleepHours: log.sleepHours ?? null,
    morningFeel: log.morningFeel ?? null,
    mobilityCompleted: log.mobilityCompleted,
    recoveryScore: computeRecoveryScore(log.sleepHours, log.mobilityCompleted, waterPct),
  };
}

router.get("/recovery", async (req, res) => {
  const log = await getOrCreateRecoveryLog();
  res.json(await formatLog(log));
});

router.post("/recovery", async (req, res) => {
  const { sleepHours, morningFeel } = req.body;
  const log = await getOrCreateRecoveryLog();
  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (sleepHours !== undefined) updates.sleepHours = parseFloat(sleepHours);
  if (morningFeel !== undefined) updates.morningFeel = morningFeel;
  const [updated] = await db.update(recoveryLogsTable)
    .set(updates)
    .where(eq(recoveryLogsTable.id, log.id))
    .returning();
  res.json(await formatLog(updated));
});

router.post("/recovery/mobility", async (req, res) => {
  const log = await getOrCreateRecoveryLog();
  if (log.mobilityCompleted) {
    return res.json(await formatLog(log));
  }
  const [updated] = await db.update(recoveryLogsTable)
    .set({ mobilityCompleted: true, mobilityXpAwarded: true, updatedAt: new Date() })
    .where(eq(recoveryLogsTable.id, log.id))
    .returning();
  const profile = await getOrCreateProfile();
  await db.update(profileTable)
    .set({ xp: profile.xp + 30 })
    .where(eq(profileTable.id, profile.id));
  res.json(await formatLog(updated));
});

export default router;
