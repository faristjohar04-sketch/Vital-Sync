import { Router } from "express";
import { db } from "@workspace/db";
import { profileTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

function getLevelInfo(xp: number): { level: number; levelName: string; xpToNextLevel: number; xpProgress: number } {
  const levels = [
    { min: 0, max: 499, level: 1, name: "Rookie" },
    { min: 500, max: 1499, level: 2, name: "Rookie II" },
    { min: 1500, max: 2999, level: 3, name: "Rookie III" },
    { min: 3000, max: 4999, level: 4, name: "Disciplined" },
    { min: 5000, max: 7499, level: 5, name: "Disciplined" },
    { min: 7500, max: 9999, level: 6, name: "Disciplined II" },
    { min: 10000, max: 14999, level: 7, name: "Disciplined III" },
    { min: 15000, max: 19999, level: 8, name: "Warrior" },
    { min: 20000, max: 29999, level: 9, name: "Warrior II" },
    { min: 30000, max: 49999, level: 10, name: "Warrior III" },
    { min: 50000, max: 99999, level: 20, name: "Elite" },
    { min: 100000, max: Infinity, level: 50, name: "Champion" },
  ];

  const current = levels.find((l) => xp >= l.min && xp <= l.max) ?? levels[levels.length - 1];
  const nextLevel = levels[levels.indexOf(current) + 1];
  const xpToNextLevel = nextLevel ? nextLevel.min - xp : 0;
  const xpProgress = nextLevel ? xp - current.min : 100;

  return { level: current.level, levelName: current.name, xpToNextLevel, xpProgress };
}

function getRank(xp: number, streak: number, completedMissions: number): string {
  if (xp >= 50000 && streak >= 30) return "Champion";
  if (xp >= 20000 && streak >= 14) return "Spartan";
  if (xp >= 10000 && streak >= 7) return "Warrior";
  if (xp >= 5000 && streak >= 3) return "Fighter";
  if (xp >= 1000) return "Cadet";
  return "Civilian";
}

async function getOrCreateProfile() {
  const profiles = await db.select().from(profileTable).limit(1);
  if (profiles.length > 0) return profiles[0];
  const [created] = await db.insert(profileTable).values({ name: "Warrior", email: "warrior@vitalsync.app" }).returning();
  return created;
}

router.get("/profile", async (req, res) => {
  const profile = await getOrCreateProfile();
  const levelInfo = getLevelInfo(profile.xp);
  const rank = getRank(profile.xp, profile.streak, profile.completedMissions);
  res.json({ ...profile, ...levelInfo, rank });
});

router.patch("/profile", async (req, res) => {
  const { name, email } = req.body;
  const profile = await getOrCreateProfile();
  const [updated] = await db
    .update(profileTable)
    .set({ ...(name && { name }), ...(email && { email }) })
    .where(eq(profileTable.id, profile.id))
    .returning();
  const levelInfo = getLevelInfo(updated.xp);
  const rank = getRank(updated.xp, updated.streak, updated.completedMissions);
  res.json({ ...updated, ...levelInfo, rank });
});

export { getOrCreateProfile, getLevelInfo, getRank };
export default router;
