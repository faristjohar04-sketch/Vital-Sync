import { Router } from "express";
import { db } from "@workspace/db";
import {
  mealsTable,
  workoutsTable,
  waterLogsTable,
  recoveryLogsTable,
  missionsTable,
  challengeDaysTable,
  mealCheckinsTable,
} from "@workspace/db";
import { gte, eq, and } from "drizzle-orm";
import { getOrCreateGoals } from "./goals";
import { getOrCreateProfile } from "./profile";
import { type AuthedRequest } from "../middlewares/requireAuth";

const router = Router();

function todayStart() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function todayDate() {
  return new Date().toISOString().split("T")[0];
}

router.get("/evidence", async (req, res) => {
  const { userId } = req as AuthedRequest;

  const [goals, meals, workouts, waterLogs, recoveryRows, completedMissions, allCompletedDays] =
    await Promise.all([
      getOrCreateGoals(userId),
      db.select().from(mealsTable).where(
        and(eq(mealsTable.userId, userId), gte(mealsTable.loggedAt, todayStart()))
      ),
      db.select().from(workoutsTable).where(
        and(eq(workoutsTable.userId, userId), gte(workoutsTable.loggedAt, todayStart()))
      ),
      db.select().from(waterLogsTable).where(
        and(eq(waterLogsTable.userId, userId), gte(waterLogsTable.loggedAt, todayStart()))
      ).orderBy(waterLogsTable.loggedAt),
      db.select().from(recoveryLogsTable).where(
        and(eq(recoveryLogsTable.userId, userId), eq(recoveryLogsTable.date, todayDate()))
      ).limit(1),
      db.select().from(missionsTable).where(
        and(
          eq(missionsTable.userId, userId),
          eq(missionsTable.date, todayDate()),
          eq(missionsTable.completed, true)
        )
      ),
      db.select().from(challengeDaysTable).where(
        and(eq(challengeDaysTable.userId, userId), eq(challengeDaysTable.completed, true))
      ),
    ]);

  const todayEvidence: Array<{ type: string; label: string; xp: number; time: string; icon: string }> = [];

  for (const meal of meals) {
    todayEvidence.push({ type: "meal", label: meal.name, xp: 10, time: meal.loggedAt.toISOString(), icon: "utensils" });
  }

  for (const workout of workouts) {
    todayEvidence.push({ type: "workout", label: workout.name, xp: 25, time: workout.loggedAt.toISOString(), icon: "dumbbell" });
  }

  const totalOz = waterLogs.reduce((sum, l) => sum + l.amount, 0);
  if (totalOz >= goals.waterTarget && waterLogs.length > 0) {
    const lastLog = waterLogs[waterLogs.length - 1];
    todayEvidence.push({ type: "water_goal", label: "Hydration Goal Hit", xp: 25, time: lastLog.loggedAt.toISOString(), icon: "droplets" });
  }

  const recovery = recoveryRows[0];
  if (recovery?.mobilityCompleted) {
    todayEvidence.push({
      type: "mobility",
      label: "Mobility Session",
      xp: 30,
      time: (recovery.updatedAt ?? recovery.createdAt).toISOString(),
      icon: "heart-pulse",
    });
  }

  for (const mission of completedMissions) {
    todayEvidence.push({ type: "mission", label: "Daily Mission Complete", xp: mission.xpReward, time: mission.createdAt.toISOString(), icon: "target" });
  }

  todayEvidence.sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());

  const checkins = await db
    .select()
    .from(mealCheckinsTable)
    .where(
      and(eq(mealCheckinsTable.userId, userId), gte(mealCheckinsTable.loggedAt, todayStart()))
    );

  const totalProtein = meals.reduce((sum, m) => sum + (m.protein || 0), 0);
  const proteinPct = Math.min(100, Math.round((totalProtein / goals.proteinTarget) * 100));
  const hydrationPct = Math.min(100, Math.round((totalOz / goals.waterTarget) * 100));

  let mealConsistencyPct = 0;
  if (meals.length > 0) {
    const alignedCount = checkins.filter(c => c.aligned).length;
    const expectedMeals = Math.max(meals.length, 3);
    mealConsistencyPct = Math.min(100, Math.round((alignedCount / expectedMeals) * 100));
  }

  const nutritionScore = Math.round(proteinPct * 0.4 + hydrationPct * 0.35 + mealConsistencyPct * 0.25);
  const sleepScore = recovery?.sleepHours != null ? Math.min(40, Math.round((recovery.sleepHours / 8) * 40)) : 0;
  const mobilityScore = recovery?.mobilityCompleted ? 30 : 0;
  const hydrationRecovery = Math.round(hydrationPct * 0.3);
  const recoveryScore = sleepScore + mobilityScore + hydrationRecovery;
  const futureAlignmentScore = Math.round((nutritionScore + recoveryScore) / 2);

  const profile = await getOrCreateProfile(userId);

  res.json({
    today: todayEvidence,
    todayXP: todayEvidence.reduce((sum, e) => sum + e.xp, 0),
    lifetime: {
      mealsLogged: profile.totalMealsLogged ?? 0,
      workoutsLogged: profile.totalWorkoutsLogged ?? 0,
      missionsCompleted: profile.completedMissions ?? 0,
      challengesCompleted: profile.completedChallenges ?? 0,
      challengeDaysCompleted: allCompletedDays.length,
    },
    streak: profile.streak ?? 0,
    futureAlignmentScore,
    nutritionScore,
    recoveryScore,
  });
});

export default router;
