import { Router } from "express";
import { db } from "@workspace/db";
import { profileTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { type AuthedRequest } from "../middlewares/requireAuth";

const router = Router();

export function getLevelInfo(xp: number): { level: number; levelName: string; xpToNextLevel: number; xpProgress: number } {
  const thresholds = [
    { min: 0, max: 499, level: 1, name: "Rookie" },
    { min: 500, max: 1499, level: 2, name: "Rookie II" },
    { min: 1500, max: 2999, level: 3, name: "Rookie III" },
    { min: 3000, max: 4999, level: 4, name: "Disciplined" },
    { min: 5000, max: 7499, level: 5, name: "Disciplined II" },
    { min: 7500, max: 9999, level: 6, name: "Disciplined III" },
    { min: 10000, max: 14999, level: 7, name: "Warrior" },
    { min: 15000, max: 19999, level: 8, name: "Warrior II" },
    { min: 20000, max: 29999, level: 9, name: "Warrior III" },
    { min: 30000, max: 49999, level: 10, name: "Elite" },
    { min: 50000, max: 99999, level: 20, name: "Elite II" },
    { min: 100000, max: Infinity, level: 50, name: "Champion" },
  ];
  const current = thresholds.find((t) => xp >= t.min && xp <= t.max) ?? thresholds[thresholds.length - 1];
  const idx = thresholds.indexOf(current);
  const next = thresholds[idx + 1];
  return {
    level: current.level,
    levelName: current.name,
    xpToNextLevel: next ? next.min - xp : 0,
    xpProgress: next ? Math.round(((xp - current.min) / (next.min - current.min)) * 100) : 100,
  };
}

export function getIdentityInfo(level: number): { identityName: string; nextIdentityName: string | null; identityProgress: number } {
  const identities = [
    { minLevel: 1,  maxLevel: 4,  name: "Civilian" },
    { minLevel: 5,  maxLevel: 9,  name: "Cadet" },
    { minLevel: 10, maxLevel: 19, name: "Operative" },
    { minLevel: 20, maxLevel: 34, name: "Warrior" },
    { minLevel: 35, maxLevel: 49, name: "Spartan" },
    { minLevel: 50, maxLevel: Infinity, name: "Champion" },
  ];
  const current = identities.find((i) => level >= i.minLevel && level <= i.maxLevel) ?? identities[identities.length - 1];
  const idx = identities.indexOf(current);
  const next = identities[idx + 1] ?? null;
  const progress = next
    ? Math.round(((level - current.minLevel) / (next.minLevel - current.minLevel)) * 100)
    : 100;
  return {
    identityName: current.name,
    nextIdentityName: next ? next.name : null,
    identityProgress: Math.min(progress, 99),
  };
}

export function getRank(xp: number, streak: number): string {
  if (xp >= 50000 && streak >= 30) return "Champion";
  if (xp >= 20000 && streak >= 14) return "Spartan";
  if (xp >= 10000 && streak >= 7) return "Warrior";
  if (xp >= 5000 && streak >= 3) return "Fighter";
  if (xp >= 1000) return "Cadet";
  return "Civilian";
}

export function calcDisciplineScore(p: {
  streak: number; completedMissions: number; totalWorkoutsLogged: number;
  totalMealsLogged: number; completedChallenges: number;
}): number {
  return (
    p.streak * 10 +
    p.completedMissions * 5 +
    p.totalWorkoutsLogged * 8 +
    p.totalMealsLogged * 3 +
    p.completedChallenges * 50
  );
}

/**
 * Returns the profile for the given Clerk user ID.
 * Creates one on first access — every user always gets their own row.
 * Never returns another user's profile.
 */
export async function getOrCreateProfile(userId: string) {
  const [profile] = await db
    .select()
    .from(profileTable)
    .where(eq(profileTable.clerkId, userId))
    .limit(1);
  if (profile) return profile;
  const [created] = await db
    .insert(profileTable)
    .values({ clerkId: userId })
    .returning();
  return created;
}

function buildProfileResponse(profile: Awaited<ReturnType<typeof getOrCreateProfile>>) {
  const levelInfo = getLevelInfo(profile.xp);
  const identityInfo = getIdentityInfo(levelInfo.level);
  const rank = getRank(profile.xp, profile.streak);
  const disciplineScore = calcDisciplineScore(profile);
  return { ...profile, ...levelInfo, ...identityInfo, rank, disciplineScore };
}

router.get("/profile", async (req, res) => {
  const { userId } = req as AuthedRequest;
  const profile = await getOrCreateProfile(userId);
  res.json(buildProfileResponse(profile));
});

router.patch("/profile", async (req, res) => {
  const { userId } = req as AuthedRequest;
  const { name, email } = req.body;
  const profile = await getOrCreateProfile(userId);
  const [updated] = await db
    .update(profileTable)
    .set({ ...(name && { name }), ...(email && { email }) })
    .where(eq(profileTable.id, profile.id))
    .returning();
  res.json(buildProfileResponse(updated));
});

export default router;
