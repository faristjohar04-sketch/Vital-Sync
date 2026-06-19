import { Router } from "express";
import OpenAI from "openai";
import { db } from "@workspace/db";
import { missionsTable } from "@workspace/db";
import { desc, eq } from "drizzle-orm";
import { getOrCreateProfile, getLevelInfo, calcDisciplineScore } from "./profile";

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
  const { message, conversationHistory = [] } = req.body;

  if (!message?.trim()) {
    res.status(400).json({ error: "Message required" });
    return;
  }

  const profile = await getOrCreateProfile();
  const levelInfo = getLevelInfo(profile.xp);
  const disciplineScore = calcDisciplineScore(profile);

  const recentMissions = await db
    .select({ title: missionsTable.title, completed: missionsTable.completed, date: missionsTable.date })
    .from(missionsTable)
    .orderBy(desc(missionsTable.createdAt))
    .limit(7);

  const completedRecently = recentMissions.filter(m => m.completed).length;
  const todayMission = recentMissions[0];

  const contextBlock = `
OPERATIVE DOSSIER:
- Level: ${levelInfo.level} (${levelInfo.levelName})
- Total XP: ${profile.xp} | XP to next level: ${levelInfo.xpToNextLevel}
- Current streak: ${profile.streak} days | Best streak: ${profile.longestStreak} days
- Missions completed (all time): ${profile.completedMissions}
- Missions completed (last 7 days): ${completedRecently}/7
- Discipline score: ${disciplineScore}
- Today's mission: "${todayMission?.title ?? "Not yet assigned"}" — ${todayMission?.completed ? "COMPLETED ✓" : "INCOMPLETE"}
`.trim();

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

export default router;
