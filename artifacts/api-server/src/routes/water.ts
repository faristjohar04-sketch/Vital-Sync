import { Router } from "express";
import { db } from "@workspace/db";
import { waterLogsTable, profileTable } from "@workspace/db";
import { gte, eq, and } from "drizzle-orm";
import { getOrCreateProfile } from "./profile";
import { getOrCreateGoals } from "./goals";
import { type AuthedRequest } from "../middlewares/requireAuth";

const router = Router();

function todayStart() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

async function buildWaterStatus(userId: string) {
  const logs = await db
    .select()
    .from(waterLogsTable)
    .where(
      and(
        eq(waterLogsTable.userId, userId),
        gte(waterLogsTable.loggedAt, todayStart())
      )
    )
    .orderBy(waterLogsTable.loggedAt);
  const goals = await getOrCreateGoals(userId);
  const goalOz = goals.waterTarget;
  const totalOz = logs.reduce((sum, l) => sum + l.amount, 0);
  const percentage = Math.min(100, Math.round((totalOz / goalOz) * 100));
  return { totalOz, goalOz, percentage, logs, xpAwarded: totalOz >= goalOz };
}

router.get("/water", async (req, res) => {
  const { userId } = req as AuthedRequest;
  res.json(await buildWaterStatus(userId));
});

router.post("/water", async (req, res) => {
  const { userId } = req as AuthedRequest;
  const amount = parseFloat(req.body.amount) || 8;
  const prevStatus = await buildWaterStatus(userId);
  await db.insert(waterLogsTable).values({ userId, amount });

  const newStatus = await buildWaterStatus(userId);

  if (!prevStatus.xpAwarded && newStatus.xpAwarded) {
    const profile = await getOrCreateProfile(userId);
    await db.update(profileTable)
      .set({ xp: profile.xp + 25 })
      .where(eq(profileTable.id, profile.id));
  }

  res.status(201).json(newStatus);
});

export default router;
