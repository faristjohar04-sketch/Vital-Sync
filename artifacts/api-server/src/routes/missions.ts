import { Router } from "express";
import { db } from "@workspace/db";
import { missionsTable, profileTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { getOrCreateProfile, getLevelInfo, getIdentityInfo, getRank, calcDisciplineScore } from "./profile";

const router = Router();

const MISSION_TEMPLATES = [
  { title: "Walk 8,000 Steps", description: "Hit 8,000 steps today. No excuses — every step counts.", briefing: "Operative, your mobility is your weapon. Reach 8,000 steps before 2300 hours. Movement is non-negotiable.", xpReward: 50, category: "movement" },
  { title: "Drink 2.5L Water", description: "Stay hydrated. Log your water throughout the day.", briefing: "Operative, hydration is mission-critical. Consume 2.5 litres of water by end of day. No exceptions.", xpReward: 50, category: "nutrition" },
  { title: "100 Pushups", description: "Complete 100 pushups today. Break them into sets if needed.", briefing: "Operative, today you prove upper body strength. 100 pushups. Any sets, any time. Complete before lights out.", xpReward: 50, category: "strength" },
  { title: "No Sugar Today", description: "Cut sugar for the day. Read labels, make it count.", briefing: "Operative, today you face the Sugar Demon. Zero processed sugar. Read every label. Discipline is the weapon.", xpReward: 50, category: "discipline" },
  { title: "Log All Meals", description: "Track every meal you eat today. Awareness is power.", briefing: "Operative, intelligence requires full data. Log every meal consumed today before 2300 hours. No gaps in the record.", xpReward: 50, category: "nutrition" },
  { title: "Train for 30 Minutes", description: "Complete a 30-minute workout — cardio, weights, or both.", briefing: "Operative, your body is your weapon. A minimum 30-minute training session is required today. Execute immediately.", xpReward: 50, category: "fitness" },
  { title: "Sleep Before 11 PM", description: "Prioritize recovery. Lights out before 11 PM tonight.", briefing: "Operative, recovery is part of the mission. Lights out before 2300 hours. Tomorrow's performance depends on tonight's rest.", xpReward: 50, category: "recovery" },
];

async function ensureTodayMission() {
  const today = new Date().toISOString().split("T")[0];
  const [existing] = await db.select().from(missionsTable).where(eq(missionsTable.date, today)).limit(1);
  if (existing) return existing;
  const template = MISSION_TEMPLATES[new Date().getDay() % MISSION_TEMPLATES.length];
  const [created] = await db.insert(missionsTable).values({ ...template, date: today }).returning();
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
  if (!mission) { res.status(404).json({ error: "Mission not found" }); return; }

  const profile = await getOrCreateProfile();
  const oldIdentityInfo = getIdentityInfo(getLevelInfo(profile.xp).level);

  if (mission.completed) {
    const levelInfo = getLevelInfo(profile.xp);
    const identityInfo = getIdentityInfo(levelInfo.level);
    res.json({ mission, xpEarned: 0, newXp: profile.xp, newLevel: levelInfo.level, leveledUp: false, newDisciplineScore: calcDisciplineScore(profile), promoted: false, newIdentity: null });
    return;
  }

  const [updatedMission] = await db.update(missionsTable).set({ completed: true }).where(eq(missionsTable.id, missionId)).returning();

  const today = new Date().toISOString().split("T")[0];
  const yesterday = new Date(Date.now() - 86400000).toISOString().split("T")[0];
  const lastDate = profile.lastMissionDate;
  const newStreak = lastDate === yesterday ? profile.streak + 1 : lastDate === today ? profile.streak : 1;
  const newLongestStreak = Math.max(profile.longestStreak, newStreak);
  const newBestStreak = Math.max(profile.bestStreak, newStreak);
  const newCompletedMissions = profile.completedMissions + 1;
  const newXp = profile.xp + mission.xpReward;

  const updatedProfileData = {
    xp: newXp,
    completedMissions: newCompletedMissions,
    streak: newStreak,
    bestStreak: newBestStreak,
    longestStreak: newLongestStreak,
    lastMissionDate: today,
  };

  const [updatedProfile] = await db.update(profileTable).set(updatedProfileData).where(eq(profileTable.id, profile.id)).returning();

  const newLevelInfo = getLevelInfo(updatedProfile.xp);
  const newIdentityInfo = getIdentityInfo(newLevelInfo.level);
  const newDisciplineScore = calcDisciplineScore({ ...updatedProfile, disciplineScore: 0 });
  const promoted = newIdentityInfo.identityName !== oldIdentityInfo.identityName;

  res.json({
    mission: updatedMission,
    xpEarned: mission.xpReward,
    newXp: updatedProfile.xp,
    newLevel: newLevelInfo.level,
    leveledUp: newLevelInfo.level > getLevelInfo(profile.xp).level,
    newDisciplineScore,
    promoted,
    newIdentity: promoted ? newIdentityInfo.identityName : null,
  });
});

export default router;
