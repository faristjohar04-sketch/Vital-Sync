import { Router } from "express";
import { db } from "@workspace/db";
import { waterLogsTable, profileTable } from "@workspace/db";
import { gte, eq } from "drizzle-orm";
import { getOrCreateProfile } from "./profile";
import { getOrCreateGoals } from "./goals";

const router = Router();

function todayStart() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

async function buildWaterStatus() {
  const logs = await db.select().from(waterLogsTable)
    .where(gte(waterLogsTable.loggedAt, todayStart()))
    .orderBy(waterLogsTable.loggedAt);
  const goals = await getOrCreateGoals();
  const goalOz = goals.waterTarget;
  const totalOz = logs.reduce((sum, l) => sum + l.amount, 0);
  const percentage = Math.min(100, Math.round((totalOz / goalOz) * 100));
  return { totalOz, goalOz, percentage, logs, xpAwarded: totalOz >= goalOz };
}

router.get("/water", async (req, res) => {
  res.json(await buildWaterStatus());
});

router.post("/water", async (req, res) => {
  const amount = parseFloat(req.body.amount) || 8;
  const prevStatus = await buildWaterStatus();
  await db.insert(waterLogsTable).values({ amount });

  const newStatus = await buildWaterStatus();

  if (!prevStatus.xpAwarded && newStatus.xpAwarded) {
    const profile = await getOrCreateProfile();
    await db.update(profileTable)
      .set({ xp: profile.xp + 25 })
      .where(eq(profileTable.id, profile.id));
  }

  res.status(201).json(newStatus);
});

export default router;
