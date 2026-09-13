import { Router } from "express";
import { db } from "@workspace/db";
import { missionsTable, profileTable, directivesTable } from "@workspace/db";
import { eq, desc, and } from "drizzle-orm";
import { getOrCreateProfile, getLevelInfo, getIdentityInfo, calcDisciplineScore } from "./profile";
import { getOrCreateOnboarding } from "./onboarding";
import { type AuthedRequest } from "../middlewares/requireAuth";
import { emitDirectiveLifecycleEvent, getOrCreateDailyDirective, type DirectiveType } from "../services/directives";
import { utcProductDay } from "./alignment";
import { seedBadgesIfEmpty, syncBadges } from "./badges";
import { logger } from "../lib/logger";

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
  const today = utcProductDay();
  const directive = await getOrCreateDailyDirective(userId, today);
  return ensureTodayMissionForDirective(userId, directive);
}

export function compatibleMissionPool(
  templates: typeof MISSION_TEMPLATES,
  directive: DirectiveType,
  onb: OnboardingRow,
) {
  const categories: Record<DirectiveType, string[]> = {
    TRAIN: ["movement", "fitness", "strength"],
    RECOVER: ["recovery"],
    FUEL: ["nutrition"],
    MAINTAIN: ["movement", "nutrition", "recovery"],
    RESET: ["movement", "nutrition", "recovery"],
    CHECK_IN: ["nutrition", "recovery"],
  };
  let pool = templates.filter((template) => categories[directive].includes(template.category));
  const beginner = !onb.completed || onb.experienceLevel === "beginner";
  if (beginner) {
    const unsafe = new Set(["100 Pushups", "200 Bodyweight Squats", "5-Minute Plank", "50 Burpees", "Pull-Up Max Day", "HIIT — 20 Minutes", "Full Body Workout"]);
    pool = pool.filter((template) => !unsafe.has(template.title));
  }
  if (onb.equipment === "none") pool = pool.filter((template) => template.title !== "Pull-Up Max Day");
  return pool.length ? pool : templates.filter((template) => template.category === "movement" || template.category === "nutrition");
}

async function ensureTodayMissionForDirective(userId: string, directive: Awaited<ReturnType<typeof getOrCreateDailyDirective>>) {
  const today = utcProductDay();
  const [existing] = await db
    .select()
    .from(missionsTable)
    .where(and(eq(missionsTable.userId, userId), eq(missionsTable.date, today)))
    .orderBy(desc(missionsTable.isPrimary), desc(missionsTable.createdAt))
    .limit(1);
  if (existing) {
    const linkedMission = existing.directiveId === directive.id && existing.isPrimary
      ? existing
      : (await db.update(missionsTable)
          .set({ directiveId: directive.id, isPrimary: true })
          .where(and(eq(missionsTable.id, existing.id), eq(missionsTable.userId, userId)))
          .returning())[0];
    if (!linkedMission) throw new Error("Today's mission disappeared while linking its directive");
    await db.update(directivesTable).set({ primaryMissionId: linkedMission.id })
      .where(and(eq(directivesTable.id, directive.id), eq(directivesTable.userId, userId)));
    await emitDirectiveLifecycleEvent(directive, "directive_primary_mission_assigned", linkedMission.category);
    return linkedMission;
  }

  // Avoid repeating titles until the full pool has cycled (per user)
  const recentMissions = await db
    .select({ title: missionsTable.title })
    .from(missionsTable)
    .where(eq(missionsTable.userId, userId))
    .orderBy(desc(missionsTable.createdAt))
    .limit(MISSION_TEMPLATES.length - 1);

  const usedTitles = new Set(recentMissions.map(m => m.title));
  const available = MISSION_TEMPLATES.filter(t => !usedTitles.has(t.title));
  // Personalise selection for users who completed onboarding
  const onb = await getOrCreateOnboarding(userId);
  const compatible = compatibleMissionPool(available.length > 0 ? available : MISSION_TEMPLATES, directive.directive as DirectiveType, onb);
  const template = onb.completed
    ? pickWeighted(compatible, getCategoryWeights(onb))
    : compatible[Math.floor(Math.random() * compatible.length)];

  const [created] = await db
    .insert(missionsTable)
    .values({ ...template, date: today, userId, directiveId: directive.id, isPrimary: true })
    .onConflictDoNothing()
    .returning();
  const mission = created ?? (await db.select().from(missionsTable)
    .where(and(eq(missionsTable.userId, userId), eq(missionsTable.date, today))).limit(1))[0];
  if (!mission) throw new Error("Unable to persist today's mission");
  await db.update(directivesTable).set({ primaryMissionId: mission.id })
    .where(and(eq(directivesTable.id, directive.id), eq(directivesTable.userId, userId)));
  if (created) await emitDirectiveLifecycleEvent(directive, "directive_primary_mission_assigned", mission.category);
  return mission;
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
  const { userId } = req as unknown as AuthedRequest;
  const missionId = parseInt(req.params.missionId);
  const ensuredProfile = await getOrCreateProfile(userId);

  const completion = await db.transaction(async (tx) => {
    const [mission] = await tx
      .select()
      .from(missionsTable)
      .where(and(eq(missionsTable.id, missionId), eq(missionsTable.userId, userId)))
      .limit(1);
    if (!mission) return { status: "not_found" as const };

    // Serialize profile rewards for this user. The conditional mission update
    // below is the one-time claim; only its winner may update XP and streak.
    const [profile] = await tx
      .select()
      .from(profileTable)
      .where(eq(profileTable.id, ensuredProfile.id))
      .limit(1)
      .for("update");
    if (!profile) throw new Error("Profile disappeared during mission completion");

    if (mission.completed) {
      return { status: "already_completed" as const, mission, profile };
    }

    const [updatedMission] = await tx
      .update(missionsTable)
      .set({ completed: true })
      .where(and(
        eq(missionsTable.id, missionId),
        eq(missionsTable.userId, userId),
        eq(missionsTable.completed, false),
      ))
      .returning();

    if (!updatedMission) {
      const [currentMission] = await tx
        .select()
        .from(missionsTable)
        .where(and(eq(missionsTable.id, missionId), eq(missionsTable.userId, userId)))
        .limit(1);
      return {
        status: "already_completed" as const,
        mission: currentMission ?? mission,
        profile,
      };
    }

    const today = utcProductDay();
    const yesterday = utcProductDay(new Date(Date.now() - 86400000));
    const twoDaysAgo = utcProductDay(new Date(Date.now() - 2 * 86400000));
    const lastDate = profile.lastMissionDate;
    const sevenDaysAgo = utcProductDay(new Date(Date.now() - 7 * 86400000));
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

    const [updatedProfile] = await tx
      .update(profileTable)
      .set({
        xp: profile.xp + mission.xpReward,
        completedMissions: profile.completedMissions + 1,
        streak: newStreak,
        bestStreak: Math.max(profile.bestStreak, newStreak),
        longestStreak: Math.max(profile.longestStreak, newStreak),
        lastMissionDate: today,
        ...(streakRecovered ? { streakFreezeUsedAt: yesterday } : {}),
      })
      .where(eq(profileTable.id, profile.id))
      .returning();

    return {
      status: "completed" as const,
      mission,
      updatedMission,
      previousProfile: profile,
      updatedProfile,
      newStreak,
      streakRecovered,
    };
  });

  if (completion.status === "not_found") {
    res.status(404).json({ error: "Mission not found" });
    return;
  }

  if (completion.status === "already_completed") {
    const levelInfo = getLevelInfo(completion.profile.xp);
    res.json({
      mission: completion.mission,
      xpEarned: 0,
      newXp: completion.profile.xp,
      newLevel: levelInfo.level,
      newStreak: completion.profile.streak,
      leveledUp: false,
      newDisciplineScore: calcDisciplineScore(completion.profile),
      promoted: false,
      newIdentity: null,
      streakRecovered: false,
      earnedBadges: [],
    });
    return;
  }

  if (completion.mission.directiveId) {
    const [directive] = await db.select().from(directivesTable)
      .where(and(eq(directivesTable.id, completion.mission.directiveId), eq(directivesTable.userId, userId))).limit(1);
    if (directive) await emitDirectiveLifecycleEvent(directive, "directive_primary_mission_completed", completion.mission.category);
  }

  const oldIdentityInfo = getIdentityInfo(getLevelInfo(completion.previousProfile.xp).level);
  const newLevelInfo = getLevelInfo(completion.updatedProfile.xp);
  const newIdentityInfo = getIdentityInfo(newLevelInfo.level);
  const newDisciplineScore = calcDisciplineScore(completion.updatedProfile);
  const promoted = newIdentityInfo.identityName !== oldIdentityInfo.identityName;
  let earnedBadges: Awaited<ReturnType<typeof syncBadges>> = [];
  try {
    await seedBadgesIfEmpty(userId);
    earnedBadges = await syncBadges(completion.updatedProfile.id, userId);
  } catch (error) {
    logger.error({ error, userId, missionId }, "Badge synchronization failed after mission completion");
  }

  res.json({
    mission: completion.updatedMission,
    xpEarned: completion.mission.xpReward,
    newXp: completion.updatedProfile.xp,
    newLevel: newLevelInfo.level,
    newStreak: completion.newStreak,
    leveledUp: newLevelInfo.level > getLevelInfo(completion.previousProfile.xp).level,
    newDisciplineScore,
    promoted,
    newIdentity: promoted ? newIdentityInfo.identityName : null,
    streakRecovered: completion.streakRecovered,
    earnedBadges,
  });
});

export default router;
