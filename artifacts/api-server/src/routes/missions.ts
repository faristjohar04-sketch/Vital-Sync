import { Router } from "express";
import { db } from "@workspace/db";
import { missionsTable, profileTable, onboardingTable } from "@workspace/db";
import { eq, desc, and } from "drizzle-orm";
import { getOrCreateProfile, getLevelInfo, getIdentityInfo, calcDisciplineScore } from "./profile";
import { getOrCreateOnboarding } from "./onboarding";
import { type AuthedRequest } from "../middlewares/requireAuth";

const router = Router();

const MISSION_TEMPLATES = [
  // MOVEMENT
  { title: "Walk 8,000 Steps",        category: "movement",   xpReward: 50,  description: "Hit 8,000 steps today. No excuses — every step counts.", briefing: "Operative, your mobility is your weapon. Reach 8,000 steps before 2300 hours. Movement is non-negotiable." },
  { title: "Walk 10,000 Steps",       category: "movement",   xpReward: 75,  description: "Push past 10,000 steps. Sustained movement builds elite endurance.", briefing: "Operative, 10,000 steps today. Not a suggestion — a directive. Every step sharpens your edge. Execute." },
  { title: "Take the Stairs All Day", category: "movement",   xpReward: 50,  description: "Eliminate elevators. Stairs only, all day.", briefing: "Operative, the elevator is for civilians. Every staircase is a checkpoint. Climb every one today." },
  { title: "30-Minute Walk Outside",  category: "movement",   xpReward: 50,  description: "Step outside for a continuous 30-minute walk. Sunlight and movement.", briefing: "Operative, leave the compound. 30 minutes of continuous movement in open terrain. Sunlight is tactical recovery." },
  { title: "Move Every Hour",         category: "movement",   xpReward: 75,  description: "Stand, stretch, or walk for at least 2 minutes every hour throughout the day.", briefing: "Operative, sedentary is the enemy. Every 60 minutes, you move. No exceptions from 0700 to 2200." },
  // STRENGTH
  { title: "100 Pushups",             category: "strength",   xpReward: 75,  description: "Complete 100 pushups today. Break them into sets if needed.", briefing: "Operative, today you prove upper body strength. 100 pushups. Any sets, any time. Complete before lights out." },
  { title: "200 Bodyweight Squats",   category: "strength",   xpReward: 75,  description: "Hit 200 squats today. Sets of 20, 25, or 50 — your call.", briefing: "Operative, 200 squats. Legs are the engine. Split them how you need — just complete the mission." },
  { title: "5-Minute Plank",          category: "strength",   xpReward: 100, description: "Accumulate 5 minutes of plank hold today. Any position counts.", briefing: "Operative, core stability determines battlefield performance. 5 minutes of plank today. Accumulate the time." },
  { title: "50 Burpees",              category: "strength",   xpReward: 100, description: "Complete 50 burpees today. The most complete bodyweight movement.", briefing: "Operative, burpees are the full-spectrum test. 50 reps. Every one counts. Ground to standing, zero compromise." },
  { title: "Pull-Up Max Day",         category: "strength",   xpReward: 75,  description: "Complete 10 sets of max-rep pull-ups throughout the day.", briefing: "Operative, pulling strength is survival strength. 10 sets of maximum pull-ups today. Log every rep." },
  // NUTRITION
  { title: "Drink 2.5L Water",        category: "nutrition",  xpReward: 50,  description: "Stay hydrated. Log your water throughout the day.", briefing: "Operative, hydration is mission-critical. Consume 2.5 litres of water by end of day. No exceptions." },
  { title: "Log All Meals",           category: "nutrition",  xpReward: 50,  description: "Track every meal you eat today. Awareness is power.", briefing: "Operative, intelligence requires full data. Log every meal consumed today before 2300 hours. No gaps in the record." },
  { title: "40g Protein Breakfast",   category: "nutrition",  xpReward: 75,  description: "Start the day with a high-protein breakfast — at least 40 grams.", briefing: "Operative, mission readiness begins at 0600. 40 grams of protein at first meal. Fuel the machine correctly." },
  { title: "5 Vegetable Servings",    category: "nutrition",  xpReward: 75,  description: "Eat at least 5 servings of vegetables today. Variety counts.", briefing: "Operative, vegetables are your performance ammunition. 5 servings before 2100 hours. Colour and variety required." },
  { title: "Zero Processed Food",     category: "discipline", xpReward: 100, description: "Eat only whole, unprocessed food today. Every meal.", briefing: "Operative, today you eliminate all synthetic fuel. Whole foods only. If it has more than 5 ingredients, stand down." },
  { title: "No Sugar Today",          category: "discipline", xpReward: 75,  description: "Cut sugar for the day. Read labels, make it count.", briefing: "Operative, today you face the Sugar Demon. Zero processed sugar. Read every label. Discipline is the weapon." },
  // FITNESS
  { title: "Train for 30 Minutes",    category: "fitness",    xpReward: 75,  description: "Complete a 30-minute workout — cardio, weights, or both.", briefing: "Operative, your body is your weapon. A minimum 30-minute training session is required today. Execute immediately." },
  { title: "HIIT — 20 Minutes",       category: "fitness",    xpReward: 100, description: "Complete a 20-minute high-intensity interval training session.", briefing: "Operative, high-intensity is the accelerant. 20 minutes of HIIT. Maximum effort intervals. No coasting." },
  { title: "Run or Cycle 20 Minutes", category: "fitness",    xpReward: 75,  description: "Sustained cardio — 20 minutes of running or cycling at moderate intensity.", briefing: "Operative, cardiovascular endurance is your survival margin. 20 minutes sustained cardio. Maintain pace throughout." },
  { title: "Full Body Workout",       category: "fitness",    xpReward: 100, description: "Complete a full-body training session hitting every major muscle group.", briefing: "Operative, total system activation required. Upper, lower, core — all engaged. No muscle group goes untested today." },
  { title: "Mobility Circuit",        category: "recovery",   xpReward: 50,  description: "20 minutes of stretching, mobility work, or yoga. Recovery is training.", briefing: "Operative, mobility is the foundation of performance. 20-minute mobility circuit. Hips, shoulders, spine — cover all zones." },
  // RECOVERY
  { title: "Sleep Before 11 PM",      category: "recovery",   xpReward: 50,  description: "Prioritize recovery. Lights out before 11 PM tonight.", briefing: "Operative, recovery is part of the mission. Lights out before 2300 hours. Tomorrow's performance depends on tonight's rest." },
  { title: "10-Minute Meditation",    category: "recovery",   xpReward: 50,  description: "Sit in silence for 10 minutes. Breathwork or guided meditation both count.", briefing: "Operative, mental clarity is a tactical advantage. 10 minutes of focused silence. Clear the signal, eliminate the noise." },
  { title: "Cold Shower Today",       category: "discipline", xpReward: 75,  description: "End your shower with at least 60 seconds of cold water. No skipping.", briefing: "Operative, cold exposure builds mental fortitude. Minimum 60 seconds cold water. Discomfort is the training." },
  { title: "Tech-Free Hour Before Bed", category: "recovery", xpReward: 50,  description: "No phone, no screens for 60 minutes before sleeping.", briefing: "Operative, screen radiation disrupts recovery cycles. One hour before sleep — all devices down. Protect your recovery window." },
  // DISCIPLINE
  { title: "No Social Media Before Noon", category: "discipline", xpReward: 75, description: "Keep social media off until after 12 PM. Protect your morning focus.", briefing: "Operative, the morning is sacred ground. Social media is banned until 1200 hours. Guard your peak cognitive window." },
  { title: "Write 3 Wins + 1 Target", category: "discipline", xpReward: 50,  description: "Write down 3 things you accomplished and your #1 goal for tomorrow.", briefing: "Operative, debrief is mandatory. Log 3 completed objectives and designate tomorrow's primary target. Clarity is ammunition." },
  { title: "Hardest Task First",      category: "discipline", xpReward: 75,  description: "Identify your most difficult task and complete it before anything else today.", briefing: "Operative, eat the hardest objective at dawn. Your most demanding task gets done first. No warm-up rounds." },
  { title: "Read for 20 Minutes",     category: "discipline", xpReward: 50,  description: "Read a physical book or long-form article for at least 20 minutes.", briefing: "Operative, intelligence is continuous. 20 minutes of deep reading today. No scrolling counts. Pages or long-form only." },
];

// ── Personalization helpers ───────────────────────────────────────────────────

type OnboardingRow = Awaited<ReturnType<typeof getOrCreateOnboarding>>;

/**
 * Returns per-category weights based on the user's onboarding profile.
 * Unboarded users get uniform weights (all 1) so selection is pure random.
 */
function getCategoryWeights(onb: OnboardingRow): Record<string, number> {
  const w: Record<string, number> = {
    movement: 1, strength: 1, nutrition: 1,
    fitness: 1, recovery: 1, discipline: 1,
  };

  // Primary goal drives the largest weight shift
  switch (onb.primaryGoal) {
    case "lose_weight":
      w.movement += 2; w.nutrition += 2; w.fitness += 2; break;
    case "build_muscle":
      w.strength += 3; w.nutrition += 2; w.fitness += 1; break;
    case "improve_endurance":
      w.fitness += 3; w.movement += 2; break;
    case "improve_flexibility":
      w.recovery += 3; w.movement += 2; break;
    case "athletic_performance":
      w.fitness += 2; w.strength += 2; w.nutrition += 2; break;
    // general_fitness: no adjustment
  }

  // Training style refines within the goal direction
  switch (onb.trainingStyle) {
    case "weights":      w.strength  += 2; break;
    case "bodyweight":   w.strength  += 1; w.movement += 1; break;
    case "cardio":       w.fitness   += 2; w.movement += 1; break;
    case "yoga_mobility": w.recovery += 2; break;
    // mixed: no adjustment
  }

  // No equipment → pull-up missions are less appropriate; reduce strength slightly
  if (onb.equipment === "none") {
    w.strength = Math.max(0.5, w.strength - 1);
  }

  // Nutrition goal
  if (onb.nutritionGoal === "lose_fat" || onb.nutritionGoal === "build_muscle") {
    w.nutrition += 1;
  }

  // Recovery priority
  if (onb.recoveryPriority === "sleep" || onb.recoveryPriority === "stress") {
    w.recovery += 1;
  }

  return w;
}

/** Weighted random draw from the available mission pool. */
function pickWeighted(
  pool: typeof MISSION_TEMPLATES,
  weights: Record<string, number>,
): (typeof MISSION_TEMPLATES)[number] {
  const total = pool.reduce((s, t) => s + (weights[t.category] ?? 1), 0);
  let r = Math.random() * total;
  for (const t of pool) {
    r -= weights[t.category] ?? 1;
    if (r <= 0) return t;
  }
  return pool[pool.length - 1];
}

// ── Mission management ────────────────────────────────────────────────────────

export async function ensureTodayMission(userId: string) {
  const today = new Date().toISOString().split("T")[0];
  const [existing] = await db
    .select()
    .from(missionsTable)
    .where(and(eq(missionsTable.userId, userId), eq(missionsTable.date, today)))
    .limit(1);
  if (existing) return existing;

  // Avoid repeating titles until the full pool has cycled (per user)
  const recentMissions = await db
    .select({ title: missionsTable.title })
    .from(missionsTable)
    .where(eq(missionsTable.userId, userId))
    .orderBy(desc(missionsTable.createdAt))
    .limit(MISSION_TEMPLATES.length - 1);

  const usedTitles = new Set(recentMissions.map(m => m.title));
  const available = MISSION_TEMPLATES.filter(t => !usedTitles.has(t.title));
  const pool = available.length > 0 ? available : MISSION_TEMPLATES;

  // Personalise selection for users who completed onboarding
  const onb = await getOrCreateOnboarding(userId);
  const template = onb.completed
    ? pickWeighted(pool, getCategoryWeights(onb))
    : pool[Math.floor(Math.random() * pool.length)];

  const [created] = await db
    .insert(missionsTable)
    .values({ ...template, date: today, userId })
    .returning();
  return created;
}

router.get("/missions", async (req, res) => {
  const { userId } = req as AuthedRequest;
  await ensureTodayMission(userId);
  const missions = await db
    .select()
    .from(missionsTable)
    .where(eq(missionsTable.userId, userId))
    .orderBy(desc(missionsTable.createdAt))
    .limit(30);
  res.json(missions);
});

router.get("/missions/today", async (req, res) => {
  const { userId } = req as AuthedRequest;
  const mission = await ensureTodayMission(userId);
  res.json(mission);
});

router.post("/missions/:missionId/complete", async (req, res) => {
  const { userId } = req as AuthedRequest;
  const missionId = parseInt(req.params.missionId);

  const [mission] = await db
    .select()
    .from(missionsTable)
    .where(and(eq(missionsTable.id, missionId), eq(missionsTable.userId, userId)))
    .limit(1);
  if (!mission) { res.status(404).json({ error: "Mission not found" }); return; }

  const profile = await getOrCreateProfile(userId);
  const oldIdentityInfo = getIdentityInfo(getLevelInfo(profile.xp).level);

  if (mission.completed) {
    const levelInfo = getLevelInfo(profile.xp);
    const identityInfo = getIdentityInfo(levelInfo.level);
    res.json({ mission, xpEarned: 0, newXp: profile.xp, newLevel: levelInfo.level, newStreak: profile.streak, leveledUp: false, newDisciplineScore: calcDisciplineScore(profile), promoted: false, newIdentity: null, streakRecovered: false });
    return;
  }

  const [updatedMission] = await db
    .update(missionsTable)
    .set({ completed: true })
    .where(eq(missionsTable.id, missionId))
    .returning();

  const today = new Date().toISOString().split("T")[0];
  const yesterday = new Date(Date.now() - 86400000).toISOString().split("T")[0];
  const twoDaysAgo = new Date(Date.now() - 2 * 86400000).toISOString().split("T")[0];
  const lastDate = profile.lastMissionDate;
  const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString().split("T")[0];
  const shieldOnCooldown = Boolean(
    profile.streakFreezeUsedAt && profile.streakFreezeUsedAt > sevenDaysAgo,
  );

  // A single missed day is the highest-risk dropout moment. Recover it once per
  // seven days by consuming the same Streak Shield allowance used for manual
  // protection. Longer lapses still restart at day one.
  const streakRecovered = Boolean(
    profile.streak > 0
    && lastDate === twoDaysAgo
    && !shieldOnCooldown,
  );
  const newStreak = lastDate === yesterday
    ? profile.streak + 1
    : lastDate === today
      ? profile.streak
      : streakRecovered
        ? profile.streak + 1
        : 1;
  const newLongestStreak = Math.max(profile.longestStreak, newStreak);
  const newBestStreak = Math.max(profile.bestStreak, newStreak);
  const newCompletedMissions = profile.completedMissions + 1;
  const newXp = profile.xp + mission.xpReward;

  const [updatedProfile] = await db
    .update(profileTable)
    .set({
      xp: newXp,
      completedMissions: newCompletedMissions,
      streak: newStreak,
      bestStreak: newBestStreak,
      longestStreak: newLongestStreak,
      lastMissionDate: today,
      ...(streakRecovered ? { streakFreezeUsedAt: yesterday } : {}),
    })
    .where(eq(profileTable.id, profile.id))
    .returning();

  const newLevelInfo = getLevelInfo(updatedProfile.xp);
  const newIdentityInfo = getIdentityInfo(newLevelInfo.level);
  const newDisciplineScore = calcDisciplineScore({ ...updatedProfile, disciplineScore: 0 });
  const promoted = newIdentityInfo.identityName !== oldIdentityInfo.identityName;

  res.json({
    mission: updatedMission,
    xpEarned: mission.xpReward,
    newXp: updatedProfile.xp,
    newLevel: newLevelInfo.level,
    newStreak,
    leveledUp: newLevelInfo.level > getLevelInfo(profile.xp).level,
    newDisciplineScore,
    promoted,
    newIdentity: promoted ? newIdentityInfo.identityName : null,
    streakRecovered,
  });
});

export default router;
