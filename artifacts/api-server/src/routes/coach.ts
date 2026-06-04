import { Router } from "express";

const router = Router();

const COACH_RESPONSES = [
  "Do the first 5 minutes. Momentum comes after action.",
  "You don't need motivation. You need to complete today's mission.",
  "Small win first. Log your meal, drink water, then train.",
  "Missing once is a mistake. Missing twice is a habit.",
  "Discipline is doing the work when you don't feel like it. Especially then.",
  "Your future self is watching. Don't disappoint them.",
  "One completed mission today. That's all. Make it happen.",
  "Stop waiting for the perfect moment. The moment is now.",
  "Track it. Do it. Repeat. That's the system.",
  "Consistency beats intensity every single time.",
  "No excuses. Only results.",
  "The streak doesn't build itself. You do.",
  "Hard days are the ones that matter most.",
  "Action first. Feeling motivated comes after.",
  "Every elite athlete had a day one. This is yours.",
];

const KEYWORD_RESPONSES: Record<string, string> = {
  motivation: "You don't need motivation. You need to complete today's mission.",
  tired: "Tired is temporary. The streak is permanent. Do it anyway.",
  skip: "Missing once is a mistake. Missing twice is a habit. Don't skip.",
  miss: "Missing once is a mistake. Missing twice is a habit. Get back on track.",
  meal: "Log every meal. Awareness is the first step to discipline.",
  workout: "30 minutes. That's all it takes. Start now, think later.",
  streak: "The streak is your most valuable asset. Protect it today.",
  help: "Complete today's mission first. Log a meal, drink water, and train. That's your full mission.",
  diet: "Simple rule: if it doesn't serve your goal, don't eat it today.",
  water: "2.5L. Start now. Set a timer if you need to.",
};

router.post("/coach/message", async (req, res) => {
  const { message } = req.body;
  const lower = (message || "").toLowerCase();

  let reply = "";
  for (const [keyword, response] of Object.entries(KEYWORD_RESPONSES)) {
    if (lower.includes(keyword)) {
      reply = response;
      break;
    }
  }

  if (!reply) {
    reply = COACH_RESPONSES[Math.floor(Math.random() * COACH_RESPONSES.length)];
  }

  await new Promise((resolve) => setTimeout(resolve, 600));

  res.json({ reply });
});

export default router;
