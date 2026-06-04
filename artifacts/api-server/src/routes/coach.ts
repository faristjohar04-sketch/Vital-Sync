import { Router } from "express";

const router = Router();

const VIPER_RESPONSES = [
  "Mission incomplete. What obstacle prevented execution?",
  "Excuses detected. Identify the real problem.",
  "Small actions win wars. Complete one task immediately.",
  "Report status, operative.",
  "Consistency is not optional. It is the mission.",
  "You called for help. That means you haven't quit. Good. Now execute.",
  "Results are earned. Not wished for. What have you completed today?",
  "Identify the weak point in your routine. Eliminate it.",
  "Discipline is choosing the mission over comfort. Every single time.",
  "You are either progressing or declining. There is no standing still.",
  "Your future self is watching. Do not let them down.",
  "Warriors do not wait for motivation. They execute first.",
  "The streak does not build itself. You do. Protect it.",
  "One completed mission. That is all I require from you today.",
  "Stop analyzing. Start moving. Now.",
];

const KEYWORD_RESPONSES: Record<string, string> = {
  status: "Report filed. Current assessment: you reached out — that means forward progress. Now complete today's mission. That is all.",
  mission: "Your mission is clear. You already know what needs to be done. Stop delaying. Execute within the next ten minutes.",
  motivation: "Motivation is unreliable. Discipline is a system. Systems do not fail. Build the system. Run the system. Report back.",
  tired: "Fatigue is temporary. A broken streak is permanent. You have fifteen minutes of energy somewhere. Find them.",
  skip: "Skipping is the enemy. Missing once is a mistake. Missing twice is a decision. Do not make that decision today.",
  miss: "You missed a day. Acknowledged. The mission does not end. Return to protocol immediately. No further excuses permitted.",
  help: "To move forward: complete today's mission first. Log one meal. Drink water. Then train. Three actions. Execute in order.",
  diet: "Nutritional discipline is 70% of the mission. If your nutrition fails, your performance fails. Log every meal. No exceptions.",
  water: "Hydration is a direct order. Two and a half litres. Non-negotiable. Begin now.",
  sleep: "Recovery is part of the mission. Lights out before 2300 hours. Your performance tomorrow depends on this.",
  weak: "Weakness is not the enemy. Weakness accepted as permanent is. Identify one weakness. Attack it today.",
  fail: "Failure is data. Analyze it. Adjust. Execute. Warriors learn from failure. They do not stop because of it.",
  holding: "What is holding you back is the same thing that always holds operatives back: the choice to stop before the mission is complete. Make a different choice.",
  improve: "Target one variable. Sleep, nutrition, training, or consistency. Improve that single variable this week. One at a time.",
  tomorrow: "Tomorrow does not exist in the mission. Only today. What can you complete in the next sixty minutes?",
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
    reply = VIPER_RESPONSES[Math.floor(Math.random() * VIPER_RESPONSES.length)];
  }

  await new Promise((resolve) => setTimeout(resolve, 600));
  res.json({ reply });
});

export default router;
