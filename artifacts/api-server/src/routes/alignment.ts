import { Router } from "express";
import { db } from "@workspace/db";
import { mealsTable, mealCheckinsTable, waterLogsTable, recoveryLogsTable } from "@workspace/db";
import { gte, eq } from "drizzle-orm";
import { getOrCreateGoals } from "./goals";

const router = Router();

function todayStart() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function todayDate() {
  return new Date().toISOString().split("T")[0];
}

router.get("/alignment", async (req, res) => {
  const goals = await getOrCreateGoals();

  const meals = await db.select().from(mealsTable)
    .where(gte(mealsTable.loggedAt, todayStart()));
  const totalProtein = meals.reduce((sum, m) => sum + (m.protein || 0), 0);
  const proteinPct = Math.min(100, Math.round((totalProtein / goals.proteinTarget) * 100));

  const waterLogs = await db.select().from(waterLogsTable)
    .where(gte(waterLogsTable.loggedAt, todayStart()));
  const totalOz = waterLogs.reduce((sum, l) => sum + l.amount, 0);
  const hydrationPct = Math.min(100, Math.round((totalOz / goals.waterTarget) * 100));

  const checkins = await db.select().from(mealCheckinsTable)
    .where(gte(mealCheckinsTable.loggedAt, todayStart()));
  let mealConsistencyPct = 0;
  if (meals.length > 0) {
    const alignedCount = checkins.filter(c => c.aligned).length;
    const expectedMeals = Math.max(meals.length, 3);
    mealConsistencyPct = Math.min(100, Math.round((alignedCount / expectedMeals) * 100));
  }

  const nutritionScore = Math.round(
    proteinPct * 0.40 + hydrationPct * 0.35 + mealConsistencyPct * 0.25
  );

  const recoveryRows = await db.select().from(recoveryLogsTable)
    .where(eq(recoveryLogsTable.date, todayDate())).limit(1);
  const log = recoveryRows[0];
  const sleepScore = log?.sleepHours != null
    ? Math.min(40, Math.round((log.sleepHours / 8) * 40))
    : 0;
  const mobilityScore = log?.mobilityCompleted ? 30 : 0;
  const hydrationRecovery = Math.round(hydrationPct * 0.30);
  const recoveryScore = sleepScore + mobilityScore + hydrationRecovery;

  const futureAlignmentScore = Math.round((nutritionScore + recoveryScore) / 2);

  res.json({
    nutritionScore,
    recoveryScore,
    futureAlignmentScore,
    proteinPct,
    hydrationPct,
    mealConsistencyPct,
    sleepScore,
    mobilityScore,
  });
});

export default router;
