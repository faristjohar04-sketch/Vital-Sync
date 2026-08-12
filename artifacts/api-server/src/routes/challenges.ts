import { Router } from "express";
import { db } from "@workspace/db";
import { challengesTable, challengeDaysTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { type AuthedRequest } from "../middlewares/requireAuth";

const router = Router();

const CHALLENGE_TEMPLATES = [
  {
    title: "Fat Loss",
    description: "30 days of caloric deficit, cardio, and discipline. Burn fat, not excuses.",
    category: "fat-loss",
    missions: [
      "Morning cardio 20 min", "Track all meals", "No processed sugar", "Drink 3L water",
      "Walk 10,000 steps", "HIIT workout 25 min", "Meal prep for tomorrow", "Skip dessert",
      "30 min fat-burning circuit", "Log all meals + deficit check", "Rest day: walk only",
      "Cardio + core 30 min", "Eat clean all day", "Intermittent fast 16 hours",
      "Strength training 40 min", "No alcohol today", "Morning run 3km", "Body measurement check",
      "Calorie audit + adjust", "Cardio 35 min", "Rest day + stretch", "Full body workout",
      "High protein day", "Walk 12,000 steps", "Evening cardio 20 min", "Meal tracking day",
      "Cardio + strength combo", "No cheat today", "Final week push: 40 min workout", "Mission complete"
    ]
  },
  {
    title: "Muscle Gain",
    description: "30 days of progressive overload, protein, and recovery. Build your body.",
    category: "muscle-gain",
    missions: [
      "Chest & triceps day", "Protein target: 180g", "Back & biceps day", "Rest + protein shake",
      "Legs day", "Shoulder & traps", "Active recovery walk", "Push day progressive overload",
      "Pull day max effort", "Leg day + deadlifts", "Rest day: meal prep", "Chest day + isolation",
      "Back width focus", "Arm specialization day", "Heavy leg day", "Shoulder press PR attempt",
      "Full body compound", "Rest day: foam roll", "Chest + core", "Back thickness day",
      "Leg press + squats", "Shoulder circuit", "Arm volume day", "Full body power",
      "Rest day: stretch 30 min", "Upper body max", "Lower body max", "Rest + nutrition audit",
      "Full body pump", "Final test: max set challenge"
    ]
  },
  {
    title: "Discipline",
    description: "30 days of mental toughness. Build the habits that build the person.",
    category: "discipline",
    missions: [
      "Wake up 5 AM", "Cold shower", "No social media before noon", "Write 3 goals for today",
      "Complete work block 2 hours", "Evening walk reflection", "No phone after 9 PM",
      "Read 20 pages", "Meditate 10 min", "Cold shower + journaling", "Wake 5 AM + no snooze",
      "Digital detox day", "Work block 3 hours", "Evening review of the day", "No TV today",
      "Morning routine full", "Inbox zero", "One hard task first", "No complaints day",
      "Wake 5 AM + workout", "Social media detox", "Read 30 pages", "Cold exposure 3 min",
      "Plan tomorrow fully", "Deep work 4 hours", "No excuses for one day", "Gratitude journaling",
      "Morning run + cold shower", "Review month progress", "Final discipline audit"
    ]
  },
  {
    title: "Fighter Conditioning",
    description: "30 days of combat conditioning. Train like a fighter, live like a champion.",
    category: "fighter",
    missions: [
      "Shadowboxing 15 min", "Jump rope 500 reps", "Bag work 3 rounds", "Sprints 8x100m",
      "Core circuit 20 min", "Shadowboxing + sprawls", "Run 5km", "Bag work 5 rounds",
      "Bodyweight circuit", "Jump rope 1000 reps", "Rest + stretch", "Pad work simulation",
      "Hill sprints 6 reps", "Core + footwork drill", "Full conditioning session", "Shadowboxing 20 min",
      "Bag work 6 rounds", "5km run + sprints", "Rest + ice bath", "Technical shadowboxing",
      "Circuit training 30 min", "Bag work 8 rounds", "Sprints + sprawls", "Jump rope 1500 reps",
      "Full contact simulation", "5km run + core", "Rest day: light stretch", "Conditioning max test",
      "Bag work + core circuit", "Final fighter test: full session"
    ]
  }
];

async function seedChallengesIfEmpty(userId: string) {
  const [existing] = await db
    .select()
    .from(challengesTable)
    .where(eq(challengesTable.userId, userId))
    .limit(1);
  if (existing) return;

  for (const template of CHALLENGE_TEMPLATES) {
    const [challenge] = await db
      .insert(challengesTable)
      .values({ title: template.title, description: template.description, category: template.category, userId })
      .returning();

    await db.insert(challengeDaysTable).values(
      template.missions.map((title, i) => ({
        userId,
        challengeId: challenge.id,
        day: i + 1,
        title,
        completed: false,
      }))
    );
  }
}

router.get("/challenges", async (req, res) => {
  const { userId } = req as AuthedRequest;
  await seedChallengesIfEmpty(userId);
  const challenges = await db
    .select()
    .from(challengesTable)
    .where(eq(challengesTable.userId, userId));
  res.json(challenges);
});

router.get("/challenges/:challengeId", async (req, res) => {
  const { userId } = req as AuthedRequest;
  const challengeId = parseInt(req.params.challengeId);

  const [challenge] = await db
    .select()
    .from(challengesTable)
    .where(and(eq(challengesTable.id, challengeId), eq(challengesTable.userId, userId)))
    .limit(1);
  if (!challenge) {
    res.status(404).json({ error: "Challenge not found" });
    return;
  }

  const days = await db
    .select()
    .from(challengeDaysTable)
    .where(and(eq(challengeDaysTable.challengeId, challengeId), eq(challengeDaysTable.userId, userId)));
  days.sort((a, b) => a.day - b.day);

  res.json({ ...challenge, days });
});

router.post("/challenges/:challengeId/enroll", async (req, res) => {
  const { userId } = req as AuthedRequest;
  const challengeId = parseInt(req.params.challengeId);

  const [updated] = await db
    .update(challengesTable)
    .set({ enrolled: true })
    .where(and(eq(challengesTable.id, challengeId), eq(challengesTable.userId, userId)))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Challenge not found" });
    return;
  }
  res.json(updated);
});

router.post("/challenges/:challengeId/days/:day/complete", async (req, res) => {
  const { userId } = req as AuthedRequest;
  const challengeId = parseInt(req.params.challengeId);
  const day = parseInt(req.params.day);

  // Verify the challenge belongs to this user
  const [challenge] = await db
    .select()
    .from(challengesTable)
    .where(and(eq(challengesTable.id, challengeId), eq(challengesTable.userId, userId)))
    .limit(1);
  if (!challenge) {
    res.status(404).json({ error: "Challenge not found" });
    return;
  }

  await db
    .update(challengeDaysTable)
    .set({ completed: true })
    .where(
      and(
        eq(challengeDaysTable.userId, userId),
        eq(challengeDaysTable.challengeId, challengeId),
        eq(challengeDaysTable.day, day)
      )
    );

  const days = await db
    .select()
    .from(challengeDaysTable)
    .where(and(eq(challengeDaysTable.challengeId, challengeId), eq(challengeDaysTable.userId, userId)));
  const completedCount = days.filter(d => d.completed).length;

  const [updatedChallenge] = await db
    .update(challengesTable)
    .set({ completedDays: completedCount })
    .where(eq(challengesTable.id, challengeId))
    .returning();

  days.sort((a, b) => a.day - b.day);
  res.json({ ...updatedChallenge, days });
});

export default router;
