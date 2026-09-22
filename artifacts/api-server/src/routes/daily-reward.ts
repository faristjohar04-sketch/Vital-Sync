import { Router } from "express";
import { db } from "@workspace/db";
import { dailyRewardTable, profileTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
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
  return db.transaction(async (tx) => {
    // Keep GET's first-access path serialized with POST claims. Without this
    // lock, a concurrent GET and POST could both observe no reward row.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId}, 0))`);
    const [row] = await tx
      .select()
      .from(dailyRewardTable)
      .where(eq(dailyRewardTable.userId, userId))
      .limit(1)
      .for("update");
    if (row) return row;
    const [created] = await tx
      .insert(dailyRewardTable)
      .values({ userId, loginDay: 1, loginStreak: 1 })
      .returning();
    return created;
  });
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
  const today = new Date().toISOString().split("T")[0];
  const result = await db.transaction(async (tx) => {
    // There is intentionally no unique index on daily_reward.user_id. Serialize
    // the select/create sequence per user so retries cannot create two rows.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId}, 0))`);

    let [reward] = await tx
      .select()
      .from(dailyRewardTable)
      .where(eq(dailyRewardTable.userId, userId))
      .limit(1)
      .for("update");
    if (!reward) {
      [reward] = await tx
        .insert(dailyRewardTable)
        .values({ userId, loginDay: 1, loginStreak: 1 })
        .returning();
    }

    if (reward.lastClaimDate === today) {
      return {
        loginDay: reward.loginDay,
        xpBonus: getXpForDay(reward.loginDay),
        crateType: getCrateForDay(reward.loginDay),
        claimed: true,
        canClaim: false,
        streak: reward.loginStreak,
      };
    }

    const yesterday = new Date(Date.now() - 86400000).toISOString().split("T")[0];
    const isConsecutive = reward.lastClaimDate === yesterday;
    const newStreak = isConsecutive ? reward.loginStreak + 1 : 1;
    const newDay = isConsecutive ? reward.loginDay + 1 : 1;
    const xpBonus = getXpForDay(newDay);

    const [updated] = await tx
      .update(dailyRewardTable)
      .set({ loginDay: newDay, loginStreak: newStreak, lastClaimDate: today })
      .where(eq(dailyRewardTable.id, reward.id))
      .returning();

    // This deliberately does not use the db-bound profile helper: both profile
    // creation and the XP increment must be part of this transaction.
    let [profile] = await tx
      .select()
      .from(profileTable)
      .where(eq(profileTable.clerkId, userId))
      .limit(1)
      .for("update");
    if (!profile) {
      [profile] = await tx
        .insert(profileTable)
        .values({ clerkId: userId })
        .returning();
    }

    const [updatedProfile] = await tx
      .update(profileTable)
      .set({ xp: sql`${profileTable.xp} + ${xpBonus}` })
      .where(eq(profileTable.id, profile.id))
      .returning();
    if (!updatedProfile) throw new Error("Profile disappeared during daily reward claim");

    return {
      loginDay: updated.loginDay,
      xpBonus,
      crateType: getCrateForDay(updated.loginDay),
      claimed: true,
      canClaim: false,
      streak: updated.loginStreak,
    };
  });

  res.json(result);
});

export default router;
