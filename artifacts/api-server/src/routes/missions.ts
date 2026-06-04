import { Router } from "express";
import { db } from "@workspace/db";
import { missionsTable, profileTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { getOrCreateProfile, getLevelInfo, getRank } from "./profile";

const router = Router();

const DAILY_MISSIONS = [
  { title: "Walk 8,000 Steps", description: "Hit 8,000 steps today. No excuses — every step counts.", xpReward: 50, category: "movement" },
  { title: "Drink 2.5L Water", description: "Stay hydrated. Log your water throughout the day.", xpReward: 50, category: "nutrition" },
  { title: "100 Pushups", description: "Complete 100 pushups today. Break them into sets if needed.", xpReward: 50, category: "strength" },
  { title: "No Sugar Today", description: "Cut sugar for the day. Read labels, make it count.", xpReward: 50, category: "discipline" },
  { title: "Log All Meals", description: "Track every meal you eat today. Awareness is power.", xpReward: 50, category: "nutrition" },
  { title: "Train for 30 Minutes", description: "Complete a 30-minute workout — cardio, weights, or both.", xpReward: 50, category: "fitness" },
  { title: "Sleep Before 11 PM", description: "Prioritize recovery. Lights out before 11 PM tonight.", xpReward: 50, category: "recovery" },
];

async function ensureTodayMission() {
  const today = new Date().toISOString().split("T")[0];
  const existing = await db.select().from(missionsTable).where(eq(missionsTable.date, today)).limit(1);
  if (existing.length > 0) return existing[0];

  const dayOfWeek = new Date().getDay();
  const missionTemplate = DAILY_MISSIONS[dayOfWeek % DAILY_MISSIONS.length];
  const [created] = await db.insert(missionsTable).values({ ...missionTemplate, date: today }).returning();
  return created;
}

router.get("/missions", async (req, res) => {
  await ensureTodayMission();
  const missions = await db.select().from(missionsTable).orderBy(desc(missionsTable.createdAt)).limit(30);
  res.json(missions);
});

router.get("/missions/today", async (req, res) => {
  const mission = await ensureTodayMission();
  res.json(mission);
});

router.post("/missions/:missionId/complete", async (req, res) => {
  const missionId = parseInt(req.params.missionId);
  const [mission] = await db.select().from(missionsTable).where(eq(missionsTable.id, missionId)).limit(1);

  if (!mission) {
    res.status(404).json({ error: "Mission not found" });
    return;
  }

  if (mission.completed) {
    const profile = await getOrCreateProfile();
    const levelInfo = getLevelInfo(profile.xp);
    res.json({ mission, xpEarned: 0, newXp: profile.xp, newLevel: levelInfo.level, leveledUp: false });
    return;
  }

  const [updatedMission] = await db
    .update(missionsTable)
    .set({ completed: true })
    .where(eq(missionsTable.id, missionId))
    .returning();

  const profile = await getOrCreateProfile();
  const oldLevel = getLevelInfo(profile.xp).level;
  const xpEarned = mission.xpReward;

  const today = new Date().toISOString().split("T")[0];
  const lastDate = profile.lastMissionDate;
  const yesterday = new Date(Date.now() - 86400000).toISOString().split("T")[0];
  const newStreak = lastDate === yesterday ? profile.streak + 1 : lastDate === today ? profile.streak : 1;
  const bestStreak = Math.max(profile.bestStreak, newStreak);

  const [updatedProfile] = await db
    .update(profileTable)
    .set({
      xp: profile.xp + xpEarned,
      completedMissions: profile.completedMissions + 1,
      streak: newStreak,
      bestStreak,
      lastMissionDate: today,
    })
    .where(eq(profileTable.id, profile.id))
    .returning();

  const newLevelInfo = getLevelInfo(updatedProfile.xp);
  res.json({
    mission: updatedMission,
    xpEarned,
    newXp: updatedProfile.xp,
    newLevel: newLevelInfo.level,
    leveledUp: newLevelInfo.level > oldLevel,
  });
});

export default router;
