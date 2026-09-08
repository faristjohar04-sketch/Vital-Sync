import { Router } from "express";
import OpenAI from "openai";
import { db } from "@workspace/db";
import { directivesTable, missionsTable } from "@workspace/db";
import { utcProductDay } from "./alignment";
import { desc, eq, and } from "drizzle-orm";
import { getOrCreateProfile, getLevelInfo, getIdentityInfo, calcDisciplineScore } from "./profile";
import { getOrCreateOnboarding } from "./onboarding";
import { type AuthedRequest } from "../middlewares/requireAuth";

const IDENTITY_XP_MIN: Record<string, number> = {
  Cadet: 5000, Operative: 30000, Warrior: 50000, Champion: 100000,
};

const router = Router();

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const SYSTEM_PROMPT = `You are VIPER — an elite AI performance commander inside a military-themed fitness app called Vital Sync.

Your personality:
- Direct, no-nonsense, high-intensity military commander
- Brutally honest but constructive — you push operatives to their best
- Short, punchy responses (2–4 sentences max unless asked for a plan)
- Use military language naturally: "operative", "execute", "mission", "protocol", "objective", "stand down", "report"
- ALL CAPS for emphasis on KEY WORDS — but not every word
- Never use emojis. Never be motivational-poster soft
- You analyze data and give SPECIFIC, actionable guidance — not generic advice

You have access to the operative's current stats. Use them to give personalized responses.
When they ask "what's holding me back?" — analyze their actual stats and identify the real bottleneck.
When they ask for a plan — make it specific to their level, streak, and recent missions.
When they're struggling — acknowledge it briefly, then redirect to the next concrete action.

Keep responses under 100 words unless they ask for a detailed plan. Be precise. Be useful.`;

router.post("/coach/message", async (req, res) => {
  const { userId } = req as AuthedRequest;
  const { message, conversationHistory = [] } = req.body;

  if (!message?.trim()) {
    res.status(400).json({ error: "Message required" });
    return;
  }

  const [profile, onb] = await Promise.all([
    getOrCreateProfile(userId),
    getOrCreateOnboarding(userId),
  ]);
  const levelInfo = getLevelInfo(profile.xp);
  const disciplineScore = calcDisciplineScore(profile);

  const today = utcProductDay();
  const [recentMissions, directive] = await Promise.all([db
    .select({ title: missionsTable.title, completed: missionsTable.completed, date: missionsTable.date })
    .from(missionsTable)
    .where(eq(missionsTable.userId, userId))
    .orderBy(desc(missionsTable.createdAt))
    .limit(7),
    db.select().from(directivesTable)
      .where(and(eq(directivesTable.userId, userId), eq(directivesTable.date, today))).limit(1),
  ]);

  const completedRecently = recentMissions.filter(m => m.completed).length;
  const todayMission = recentMissions.find(m => m.date === today) ?? recentMissions[0];

  const identityInfo = getIdentityInfo(levelInfo.level);
  const xpToNextIdentity = identityInfo.nextIdentityName
    ? Math.max(0, (IDENTITY_XP_MIN[identityInfo.nextIdentityName] ?? 0) - profile.xp)
    : 0;

  // Build onboarding profile block (only when the operative has completed setup)
  const goalLabels: Record<string, string> = {
    lose_weight: "Lose Weight", build_muscle: "Build Muscle",
    improve_endurance: "Improve Endurance", improve_flexibility: "Improve Flexibility",
    general_fitness: "General Fitness", athletic_performance: "Athletic Performance",
  };
  const styleLabels: Record<string, string> = {
    weights: "Weights/Gym", bodyweight: "Bodyweight", cardio: "Cardio",
    mixed: "Mixed", yoga_mobility: "Yoga/Mobility",
  };
  const equipLabels: Record<string, string> = {
    none: "No equipment", minimal: "Minimal (bands/dumbbells)",
    home_gym: "Home gym", full_gym: "Full gym",
  };
  const freqLabels: Record<string, string> = {
    "1_2x": "1–2x/week", "3_4x": "3–4x/week", "5_6x": "5–6x/week", daily: "Daily",
  };
  const activityLabels: Record<string, string> = {
    sedentary: "Sedentary", lightly_active: "Lightly active",
    moderately_active: "Moderately active", very_active: "Very active",
  };
  const recoveryLabels: Record<string, string> = {
    sleep: "Better sleep", stress: "Stress management",
    active_recovery: "Active recovery", flexibility: "Flexibility/mobility",
  };

  const onbBlock = onb.completed ? `
OPERATIVE FITNESS PROFILE:
- Primary goal: ${goalLabels[onb.primaryGoal ?? ""] ?? onb.primaryGoal ?? "Not set"}
- Experience: ${onb.experienceLevel ?? "Not set"}
- Trains: ${freqLabels[onb.trainingFrequency ?? ""] ?? "Not set"} | Style: ${styleLabels[onb.trainingStyle ?? ""] ?? "Not set"} | Equipment: ${equipLabels[onb.equipment ?? ""] ?? "Not set"}
- Nutrition focus: ${goalLabels[onb.nutritionGoal ?? ""] ?? onb.nutritionGoal ?? "Not set"}
- Activity level: ${activityLabels[onb.activityLevel ?? ""] ?? "Not set"}
- Recovery priority: ${recoveryLabels[onb.recoveryPriority ?? ""] ?? "Not set"}${onb.preferredWorkoutTime ? `\n- Preferred training time: ${onb.preferredWorkoutTime}` : ""}${onb.injuryNotes ? `\n- Injury/limitation notes: ${onb.injuryNotes}` : ""}
`.trim() : "";

  const contextBlock = `
OPERATIVE DOSSIER:
- Level: ${levelInfo.level} (${levelInfo.levelName}) | Total XP: ${profile.xp} | XP to next level: ${levelInfo.xpToNextLevel}
- Identity rank: ${identityInfo.identityName}${identityInfo.nextIdentityName ? ` → ${identityInfo.nextIdentityName} (${xpToNextIdentity.toLocaleString()} XP away)` : " — MAX RANK"}
- Current streak: ${profile.streak} days | Personal best: ${profile.longestStreak} days
- Missions completed (all time): ${profile.completedMissions}
- Missions completed (last 7 days): ${completedRecently}/7
- Discipline score: ${disciplineScore}
- Today's mission: "${todayMission?.title ?? "Not yet assigned"}" — ${todayMission?.completed ? "COMPLETED ✓" : "INCOMPLETE"}
- Today's deterministic directive: ${directive[0]?.directive ?? "Not yet generated"}${directive[0] ? ` — ${directive[0].reason}` : ""}
- Alignment summary: ${directive[0]?.snapshot.alignmentScore ?? "Not available"} (${directive[0]?.confidence ?? "LOW_DATA"}). Explain this directive when useful; do not choose or override it.
${onbBlock ? `\n${onbBlock}` : ""}`.trim();

  const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    { role: "system", content: `${SYSTEM_PROMPT}\n\n${contextBlock}` },
    ...conversationHistory.slice(-10).map((m: { role: string; content: string }) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
    { role: "user", content: message },
  ];

  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages,
    max_tokens: 200,
    temperature: 0.85,
  });

  const reply = completion.choices[0]?.message?.content ?? "Signal lost. Retry.";
  res.json({ reply });
});

router.get("/coach/brief", async (req, res) => {
  const { userId } = req as AuthedRequest;
  const profile = await getOrCreateProfile(userId);
  const levelInfo = getLevelInfo(profile.xp);
  const identityInfo = getIdentityInfo(levelInfo.level);
  const xpToNextIdentity = identityInfo.nextIdentityName
    ? Math.max(0, (IDENTITY_XP_MIN[identityInfo.nextIdentityName] ?? 0) - profile.xp)
    : 0;

  const today = new Date().toISOString().split("T")[0];
  const [todayRow] = await db
    .select({ title: missionsTable.title, completed: missionsTable.completed })
    .from(missionsTable)
    .where(and(eq(missionsTable.userId, userId), eq(missionsTable.date, today)))
    .limit(1);

  const mission = todayRow;
  const missionDone = mission?.completed ?? false;
  const streak = profile.streak;
  const pb = profile.longestStreak;
  const daysFromPB = pb - streak;

  let brief: string;

  if (!missionDone) {
    if (streak === 0) {
      brief = "OPERATIVE STATUS: UNPROVEN. Your first directive is loaded. Every day you execute builds the evidence. Begin.";
    } else if (streak >= 30) {
      brief = `${streak} DAYS of consecutive operations. Do not let it end here. Mission "${mission?.title ?? "today's directive"}" is unsecured. Execute.`;
    } else if (streak >= 7) {
      brief = `${streak}-DAY STREAK ACTIVE. Mission "${mission?.title ?? "today's directive"}" is unsecured. You have until midnight. Report in.`;
    } else {
      brief = `Day ${streak + 1} window is OPEN. Mission: "${mission?.title ?? "today's directive"}". ${streak} day${streak !== 1 ? "s" : ""} of momentum on the line. Execute.`;
    }
  } else {
    const nextId = identityInfo.nextIdentityName;
    if (streak >= pb && streak > 1) {
      brief = `NEW PERSONAL BEST: ${streak} DAYS.${nextId ? ` ${xpToNextIdentity.toLocaleString()} XP from ${nextId} rank.` : " Elite operative."} Return tomorrow.`;
    } else if (daysFromPB <= 2 && daysFromPB > 0 && pb > 1) {
      brief = `Day ${streak} secured. ${daysFromPB} day${daysFromPB !== 1 ? "s" : ""} from your personal best of ${pb}. Return tomorrow — don't stop here.`;
    } else if (nextId && xpToNextIdentity > 0) {
      brief = `Day ${streak} secured. ${xpToNextIdentity.toLocaleString()} XP remaining to reach ${nextId} rank. Return tomorrow to close the gap.`;
    } else {
      brief = `Day ${streak} secured. ${identityInfo.identityName} operative — maintain your standard.${levelInfo.xpToNextLevel > 0 ? ` ${levelInfo.xpToNextLevel} XP to next level.` : ""}`;
    }
  }

  res.json({ brief });
});

export default router;
