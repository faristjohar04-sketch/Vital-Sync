import { Router } from "express";
import { db, profileTable } from "@workspace/db";
import { getOrCreateProfile, getLevelInfo, getIdentityInfo, getRank, calcDisciplineScore } from "./profile";
import { missionsTable, mealsTable, workoutsTable } from "@workspace/db";
import { eq, gte, and } from "drizzle-orm";
import { type AuthedRequest } from "../middlewares/requireAuth";

const router = Router();

router.post("/streak-freeze", async (req, res) => {
  const { userId } = req as AuthedRequest;
  const profile = await getOrCreateProfile(userId);
  const today = new Date().toISOString().split("T")[0];

  const [todayMission] = await db
    .select()
    .from(missionsTable)
    .where(and(eq(missionsTable.userId, userId), eq(missionsTable.date, today)))
    .limit(1);
  if (todayMission?.completed) {
    res.status(400).json({ error: "Mission already completed today — no freeze needed." });
    return;
  }

  if (profile.streak === 0) {
    res.status(400).json({ error: "You have no active streak to protect." });
    return;
  }

  if (profile.streakFreezeUsedAt === today) {
    res.status(400).json({ error: "Streak Shield already active for today." });
    return;
  }

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
  if (profile.streakFreezeUsedAt && profile.streakFreezeUsedAt > sevenDaysAgo) {
    res.status(400).json({ error: "Streak Shield is on a 7-day cooldown." });
    return;
  }

  await db
    .update(profileTable)
    .set({ streakFreezeUsedAt: today, lastMissionDate: today })
    .where(eq(profileTable.id, profile.id));

  const updatedProfile = await getOrCreateProfile(userId);
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const mealsToday = await db
    .select()
    .from(mealsTable)
    .where(and(eq(mealsTable.userId, userId), gte(mealsTable.loggedAt, new Date(today))));

  const workoutsThisWeek = await db
    .select()
    .from(workoutsTable)
    .where(and(eq(workoutsTable.userId, userId), gte(workoutsTable.loggedAt, new Date(weekAgo))));

  const levelInfo = getLevelInfo(updatedProfile.xp);
  const identityInfo = getIdentityInfo(levelInfo.level);
  const rank = getRank(updatedProfile.xp, updatedProfile.streak);
  const disciplineScore = calcDisciplineScore(updatedProfile);

  res.json({
    xp: updatedProfile.xp,
    level: levelInfo.level,
    levelName: levelInfo.levelName,
    streak: updatedProfile.streak,
    rank,
    ...identityInfo,
    todayCompleted: true,
    totalMissions: updatedProfile.completedMissions,
    mealsToday: mealsToday.length,
    workoutsThisWeek: workoutsThisWeek.length,
    xpToday: 0,
    xpToNextLevel: levelInfo.xpToNextLevel,
    xpProgress: levelInfo.xpProgress,
    disciplineScore,
    streakFreezeAvailable: false,
    streakFrozenToday: true,
  });
});

export default router;
