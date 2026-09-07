import { Router } from "express";
import { db } from "@workspace/db";
import { recoveryLogsTable, profileTable, waterLogsTable } from "@workspace/db";
import { eq, gte, and } from "drizzle-orm";
import { getOrCreateProfile } from "./profile";
import { getOrCreateGoals } from "./goals";
import { computeRecoveryScoreV2 } from "./alignment";
import { type AuthedRequest } from "../middlewares/requireAuth";

const router = Router();

function todayDate() {
  return new Date().toISOString().split("T")[0];
}
function todayStart() {
  const d = new Date(); d.setHours(0, 0, 0, 0); return d;
}

export async function getOrCreateRecoveryLog(userId: string) {
  const date = todayDate();
  const [existing] = await db
    .select()
    .from(recoveryLogsTable)
    .where(and(eq(recoveryLogsTable.userId, userId), eq(recoveryLogsTable.date, date)))
    .limit(1);
  if (existing) return existing;
  const [created] = await db
    .insert(recoveryLogsTable)
    .values({ userId, date })
    .returning();
  return created;
}

async function getWaterPct(userId: string) {
  const waterLogs = await db
    .select()
    .from(waterLogsTable)
    .where(and(eq(waterLogsTable.userId, userId), gte(waterLogsTable.loggedAt, todayStart())));
  const goals = await getOrCreateGoals(userId);
  const totalOz = waterLogs.reduce((s, l) => s + l.amount, 0);
  return Math.min(100, (totalOz / goals.waterTarget) * 100);
}

function formatLog(log: Awaited<ReturnType<typeof getOrCreateRecoveryLog>>, waterPct: number) {
  const { score, state } = computeRecoveryScoreV2(log);

  let legacyScore = score ?? 0;
  if (score == null) {
    const sleepScore = log.sleepHours != null ? Math.min(40, Math.round((log.sleepHours / 8) * 40)) : 0;
    const mobilityScore = log.mobilityCompleted ? 30 : 0;
    const hydrationScore = Math.round(waterPct * 0.30);
    legacyScore = sleepScore + mobilityScore + hydrationScore;
  }

  return {
    date: log.date,
    sleepHours: log.sleepHours ?? null,
    morningFeel: log.morningFeel ?? null,
    mobilityCompleted: log.mobilityCompleted,
    energy: log.energy ?? null,
    soreness: log.soreness ?? null,
    stress: log.stress ?? null,
    recoveryScore: legacyScore,
    recoveryScoreV2: score,
    recoveryState: state,
  };
}

router.get("/recovery", async (req, res) => {
  const { userId } = req as AuthedRequest;
  const log = await getOrCreateRecoveryLog(userId);
  const waterPct = await getWaterPct(userId);
  res.json(formatLog(log, waterPct));
});

router.post("/recovery", async (req, res) => {
  const { userId } = req as AuthedRequest;
  const { sleepHours, morningFeel, energy, soreness, stress } = req.body;
  const log = await getOrCreateRecoveryLog(userId);
  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (sleepHours !== undefined) updates.sleepHours = parseFloat(sleepHours);
  if (morningFeel !== undefined) updates.morningFeel = morningFeel;
  if (energy !== undefined) updates.energy = energy;
  if (soreness !== undefined) updates.soreness = soreness;
  if (stress !== undefined) updates.stress = stress;

  const [updated] = await db
    .update(recoveryLogsTable)
    .set(updates)
    .where(eq(recoveryLogsTable.id, log.id))
    .returning();
  const waterPct = await getWaterPct(userId);
  res.json(formatLog(updated, waterPct));
});

router.post("/recovery/mobility", async (req, res) => {
  const { userId } = req as AuthedRequest;
  const log = await getOrCreateRecoveryLog(userId);
  if (log.mobilityCompleted) {
    const waterPct = await getWaterPct(userId);
    return res.json(formatLog(log, waterPct));
  }
  const [updated] = await db
    .update(recoveryLogsTable)
    .set({ mobilityCompleted: true, mobilityXpAwarded: true, updatedAt: new Date() })
    .where(eq(recoveryLogsTable.id, log.id))
    .returning();
  const profile = await getOrCreateProfile(userId);
  await db
    .update(profileTable)
    .set({ xp: profile.xp + 30 })
    .where(eq(profileTable.id, profile.id));
  const waterPct = await getWaterPct(userId);
  res.json(formatLog(updated, waterPct));
});

export default router;
