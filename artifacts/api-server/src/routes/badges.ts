import { Router } from "express";
import { db } from "@workspace/db";
import { badgesTable, profileTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { type AuthedRequest } from "../middlewares/requireAuth";

const router = Router();

const ALL_BADGES = [
  { name: "First Mission", description: "Complete your very first daily mission.", icon: "target" },
  { name: "7-Day Streak", description: "Maintain a 7-day consecutive mission streak.", icon: "flame" },
  { name: "30-Day Streak", description: "30 consecutive days of completed missions.", icon: "zap" },
  { name: "100 Missions", description: "Complete 100 total daily missions.", icon: "shield" },
  { name: "Protein Master", description: "Log 30 high-protein meals.", icon: "dumbbell" },
  { name: "Hydration King", description: "Complete the water mission 10 times.", icon: "droplets" },
  { name: "Sugar Slayer", description: "Defeat the Sugar Demon boss battle.", icon: "skull" },
  { name: "Iron Will", description: "Complete the Iron Will boss battle.", icon: "award" },
  { name: "Night Owl Slayer", description: "Complete the Sleep Protocol boss battle.", icon: "moon" },
  { name: "Warrior Born", description: "Reach Warrior identity rank.", icon: "swords" },
  { name: "Spartan", description: "Reach Spartan identity rank.", icon: "shield" },
  { name: "Champion", description: "Reach the Champion identity rank.", icon: "trophy" },
  { name: "Iron Body", description: "Log 50 workouts.", icon: "activity" },
  { name: "First Challenge", description: "Complete your first 30-day challenge.", icon: "flag" },
  { name: "Discipline Score 500", description: "Achieve a Discipline Score of 500.", icon: "trending-up" },
];

export async function seedBadgesIfEmpty(userId: string) {
  const [existing] = await db
    .select()
    .from(badgesTable)
    .where(eq(badgesTable.userId, userId))
    .limit(1);
  if (existing) return;
  await db
    .insert(badgesTable)
    .values(ALL_BADGES.map(b => ({ ...b, unlocked: false, userId })));
}

export async function syncBadges(profileId: number, userId: string) {
  const [profile] = await db
    .select()
    .from(profileTable)
    .where(eq(profileTable.id, profileId))
    .limit(1);
  if (!profile) return [];

  const badges = await db
    .select()
    .from(badgesTable)
    .where(eq(badgesTable.userId, userId));

  const updates: { id: number }[] = [];
  const check = (name: string, condition: boolean) => {
    const badge = badges.find(b => b.name === name);
    if (badge && !badge.unlocked && condition) updates.push({ id: badge.id });
  };

  check("First Mission", profile.completedMissions >= 1);
  check("7-Day Streak", profile.streak >= 7 || profile.longestStreak >= 7);
  check("30-Day Streak", profile.streak >= 30 || profile.longestStreak >= 30);
  check("100 Missions", profile.completedMissions >= 100);
  check("Iron Body", profile.totalWorkoutsLogged >= 50);
  check("First Challenge", profile.completedChallenges >= 1);
  check("Discipline Score 500", profile.disciplineScore >= 500);

  const unlocked = [];
  for (const { id } of updates) {
    const [badge] = await db
      .update(badgesTable)
      .set({ unlocked: true, unlockedAt: new Date() })
      .where(and(eq(badgesTable.id, id), eq(badgesTable.userId, userId)))
      .returning();
    if (badge) unlocked.push(badge);
  }
  return unlocked;
}

router.get("/badges", async (req, res) => {
  const { userId } = req as AuthedRequest;
  await seedBadgesIfEmpty(userId);
  const [profile] = await db
    .select()
    .from(profileTable)
    .where(eq(profileTable.clerkId, userId))
    .limit(1);
  if (profile) await syncBadges(profile.id, userId);
  const badges = await db
    .select()
    .from(badgesTable)
    .where(eq(badgesTable.userId, userId));
  res.json(badges);
});

export default router;
