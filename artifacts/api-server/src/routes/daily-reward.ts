import { Router } from "express";
import { db } from "@workspace/db";
import { dailyRewardTable, profileTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { getOrCreateProfile } from "./profile";
import { type AuthedRequest } from "../middlewares/requireAuth";

const router = Router();

const XP_BY_DAY: Record<number, number> = { 1: 50, 2: 75, 3: 100, 7: 150, 14: 200, 30: 300 };
const CRATE_BY_DAY: Record<number, string> = { 7: "Supply Crate", 14: "Tactical Crate", 30: "Legendary Crate" };

function getXpForDay(day: number): number {
  return XP_BY_DAY[day] ?? 50;
}

function getCrateForDay(day: number): string | null {
  return CRATE_BY_DAY[day] ?? null;
}

async function getOrCreateReward(userId: string) {
  const [row] = await db
    .select()
    .from(dailyRewardTable)
    .where(eq(dailyRewardTable.userId, userId))
    .limit(1);
  if (row) return row;
  const [created] = await db
    .insert(dailyRewardTable)
    .values({ userId, loginDay: 1, loginStreak: 1 })
    .returning();
  return created;
}

router.get("/daily-reward", async (req, res) => {
  const { userId } = req as AuthedRequest;
  const reward = await getOrCreateReward(userId);
  const today = new Date().toISOString().split("T")[0];
  const canClaim = reward.lastClaimDate !== today;

  res.json({
    loginDay: reward.loginDay,
    xpBonus: getXpForDay(reward.loginDay),
    crateType: getCrateForDay(reward.loginDay),
    claimed: !canClaim,
    canClaim,
    streak: reward.loginStreak,
  });
});

router.post("/daily-reward", async (req, res) => {
  const { userId } = req as AuthedRequest;
  const reward = await getOrCreateReward(userId);
  const today = new Date().toISOString().split("T")[0];

  if (reward.lastClaimDate === today) {
    res.json({
      loginDay: reward.loginDay,
      xpBonus: getXpForDay(reward.loginDay),
      crateType: getCrateForDay(reward.loginDay),
      claimed: true,
      canClaim: false,
      streak: reward.loginStreak,
    });
    return;
  }

  const yesterday = new Date(Date.now() - 86400000).toISOString().split("T")[0];
  const isConsecutive = reward.lastClaimDate === yesterday;
  const newStreak = isConsecutive ? reward.loginStreak + 1 : 1;
  const newDay = isConsecutive ? reward.loginDay + 1 : 1;

  const [updated] = await db
    .update(dailyRewardTable)
    .set({ loginDay: newDay, loginStreak: newStreak, lastClaimDate: today })
    .where(eq(dailyRewardTable.id, reward.id))
    .returning();

  const xpBonus = getXpForDay(newDay);
  const profile = await getOrCreateProfile(userId);
  await db
    .update(profileTable)
    .set({ xp: profile.xp + xpBonus })
    .where(eq(profileTable.id, profile.id));

  res.json({
    loginDay: updated.loginDay,
    xpBonus,
    crateType: getCrateForDay(updated.loginDay),
    claimed: true,
    canClaim: false,
    streak: updated.loginStreak,
  });
});

export default router;
