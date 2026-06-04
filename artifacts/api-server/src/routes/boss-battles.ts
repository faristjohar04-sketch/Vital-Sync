import { Router } from "express";
import { db } from "@workspace/db";
import { bossBattlesTable, profileTable, badgesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { getOrCreateProfile } from "./profile";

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

async function seedBossesIfEmpty() {
  const existing = await db.select().from(bossBattlesTable).limit(1);
  if (existing.length > 0) return;
  await db.insert(bossBattlesTable).values(BOSS_TEMPLATES);
}

router.get("/boss-battles", async (req, res) => {
  await seedBossesIfEmpty();
  const battles = await db.select().from(bossBattlesTable);
  res.json(battles);
});

router.post("/boss-battles/:bossId/start", async (req, res) => {
  const bossId = parseInt(req.params.bossId);
  const [boss] = await db.select().from(bossBattlesTable).where(eq(bossBattlesTable.id, bossId)).limit(1);
  if (!boss) { res.status(404).json({ error: "Boss not found" }); return; }

  const [updated] = await db.update(bossBattlesTable).set({
    enrolled: true, status: "active", completedDays: 0,
    startedAt: new Date(), lastCheckIn: null,
  }).where(eq(bossBattlesTable.id, bossId)).returning();

  res.json(updated);
});

router.post("/boss-battles/:bossId/check-in", async (req, res) => {
  const bossId = parseInt(req.params.bossId);
  const [boss] = await db.select().from(bossBattlesTable).where(eq(bossBattlesTable.id, bossId)).limit(1);
  if (!boss) { res.status(404).json({ error: "Boss not found" }); return; }

  const today = new Date().toISOString().split("T")[0];
  if (boss.lastCheckIn === today) {
    res.json(boss);
    return;
  }

  const newCompletedDays = boss.completedDays + 1;
  const isComplete = newCompletedDays >= boss.durationDays;

  const [updated] = await db.update(bossBattlesTable).set({
    completedDays: newCompletedDays,
    lastCheckIn: today,
    status: isComplete ? "completed" : "active",
  }).where(eq(bossBattlesTable.id, bossId)).returning();

  if (isComplete) {
    const profile = await getOrCreateProfile();
    await db.update(profileTable).set({ xp: profile.xp + boss.xpReward }).where(eq(profileTable.id, profile.id));

    const badgeRows = await db.select().from(badgesTable).where(eq(badgesTable.name, boss.badgeName)).limit(1);
    if (badgeRows.length > 0 && !badgeRows[0].unlocked) {
      await db.update(badgesTable).set({ unlocked: true, unlockedAt: new Date() }).where(eq(badgesTable.id, badgeRows[0].id));
    }
  }

  res.json(updated);
});

export default router;
