import { Router } from "express";
import { db } from "@workspace/db";
import { profileTable, missionsTable, mealsTable, workoutsTable } from "@workspace/db";
import { eq, gte, and } from "drizzle-orm";
import { getOrCreateProfile, getLevelInfo, getRank } from "./profile";

const router = Router();

router.get("/stats", async (req, res) => {
  const profile = await getOrCreateProfile();
  const today = new Date().toISOString().split("T")[0];
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const [todayMission] = await db
    .select()
    .from(missionsTable)
    .where(eq(missionsTable.date, today))
    .limit(1);

  const mealsToday = await db
    .select()
    .from(mealsTable)
    .where(gte(mealsTable.loggedAt, new Date(today)));

  const workoutsThisWeek = await db
    .select()
    .from(workoutsTable)
    .where(gte(workoutsTable.loggedAt, new Date(weekAgo)));

  const levelInfo = getLevelInfo(profile.xp);
  const rank = getRank(profile.xp, profile.streak, profile.completedMissions);

  res.json({
    xp: profile.xp,
    level: levelInfo.level,
    levelName: levelInfo.levelName,
    streak: profile.streak,
    rank,
    todayCompleted: todayMission?.completed ?? false,
    totalMissions: profile.completedMissions,
    mealsToday: mealsToday.length,
    workoutsThisWeek: workoutsThisWeek.length,
    xpToday: 0,
    xpToNextLevel: levelInfo.xpToNextLevel,
    xpProgress: levelInfo.xpProgress,
  });
});

export default router;
