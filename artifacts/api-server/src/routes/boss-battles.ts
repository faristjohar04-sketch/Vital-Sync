import { Router } from "express";
import { db } from "@workspace/db";
import { bossBattlesTable, profileTable, badgesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { getOrCreateProfile } from "./profile";
import { type AuthedRequest } from "../middlewares/requireAuth";

const router = Router();

const BOSS_TEMPLATES = [
  {
    title: "SUGAR DEMON",
    description: "Face your worst nutritional enemy head-on. No processed sugar for 7 consecutive days.",
    objective: "7 days without processed sugar",
    xpReward: 500,
    badgeName: "Sugar Slayer",
    durationDays: 7,
  },
  {
    title: "IRON WILL",
    description: "Prove your discipline is iron. Wake before 0600 hours for 7 consecutive days.",
    objective: "Wake before 6 AM for 7 days",
    xpReward: 750,
    badgeName: "Iron Will",
    durationDays: 7,
  },
  {
    title: "THE GRIND",
    description: "Complete a workout every single day for 14 days. No rest. No excuses.",
    objective: "14 consecutive days of training",
    xpReward: 1000,
    badgeName: "Iron Body",
    durationDays: 14,
  },
  {
    title: "SLEEP PROTOCOL",
    description: "Sleep before 2300 hours for 7 consecutive days. Recovery is a weapon.",
    objective: "Lights out before 11 PM for 7 days",
    xpReward: 500,
    badgeName: "Night Owl Slayer",
    durationDays: 7,
  },
];

async function seedBossesIfEmpty(userId: string) {
  const [existing] = await db
    .select()
    .from(bossBattlesTable)
    .where(eq(bossBattlesTable.userId, userId))
    .limit(1);
  if (existing) return;
  await db
    .insert(bossBattlesTable)
    .values(BOSS_TEMPLATES.map(t => ({ ...t, userId })));
}

router.get("/boss-battles", async (req, res) => {
  const { userId } = req as AuthedRequest;
  await seedBossesIfEmpty(userId);
  const battles = await db
    .select()
    .from(bossBattlesTable)
    .where(eq(bossBattlesTable.userId, userId));
  res.json(battles);
});

router.post("/boss-battles/:bossId/start", async (req, res) => {
  const { userId } = req as AuthedRequest;
  const bossId = parseInt(req.params.bossId);

  // Ownership check
  const [boss] = await db
    .select()
    .from(bossBattlesTable)
    .where(and(eq(bossBattlesTable.id, bossId), eq(bossBattlesTable.userId, userId)))
    .limit(1);
  if (!boss) { res.status(404).json({ error: "Boss not found" }); return; }

  const [updated] = await db
    .update(bossBattlesTable)
    .set({ enrolled: true, status: "active", completedDays: 0, startedAt: new Date(), lastCheckIn: null })
    .where(eq(bossBattlesTable.id, bossId))
    .returning();

  res.json(updated);
});

router.post("/boss-battles/:bossId/check-in", async (req, res) => {
  const { userId } = req as AuthedRequest;
  const bossId = parseInt(req.params.bossId);

  // Ownership check
  const [boss] = await db
    .select()
    .from(bossBattlesTable)
    .where(and(eq(bossBattlesTable.id, bossId), eq(bossBattlesTable.userId, userId)))
    .limit(1);
  if (!boss) { res.status(404).json({ error: "Boss not found" }); return; }

  const today = new Date().toISOString().split("T")[0];
  if (boss.lastCheckIn === today) {
    res.json(boss);
    return;
  }

  const newCompletedDays = boss.completedDays + 1;
  const isComplete = newCompletedDays >= boss.durationDays;

  const [updated] = await db
    .update(bossBattlesTable)
    .set({ completedDays: newCompletedDays, lastCheckIn: today, status: isComplete ? "completed" : "active" })
    .where(eq(bossBattlesTable.id, bossId))
    .returning();

  if (isComplete) {
    const profile = await getOrCreateProfile(userId);
    await db
      .update(profileTable)
      .set({ xp: profile.xp + boss.xpReward })
      .where(eq(profileTable.id, profile.id));

    const [badge] = await db
      .select()
      .from(badgesTable)
      .where(and(eq(badgesTable.userId, userId), eq(badgesTable.name, boss.badgeName)))
      .limit(1);
    if (badge && !badge.unlocked) {
      await db
        .update(badgesTable)
        .set({ unlocked: true, unlockedAt: new Date() })
        .where(eq(badgesTable.id, badge.id));
    }
  }

  res.json(updated);
});

export default router;
