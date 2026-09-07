import { Router } from "express";
import { db } from "@workspace/db";
import { userGoalsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { type AuthedRequest } from "../middlewares/requireAuth";

const router = Router();

/**
 * Returns the goals row for the given user.
 * Creates one on first access with sensible defaults.
 * Never returns another user's goals.
 */
export async function getOrCreateGoals(userId: string) {
  const [goals] = await db
    .select()
    .from(userGoalsTable)
    .where(eq(userGoalsTable.userId, userId))
    .limit(1);
  if (goals) return goals;
  const [created] = await db
    .insert(userGoalsTable)
    .values({ userId })
    .returning();
  return created;
}

router.get("/goals", async (req, res) => {
  const { userId } = req as AuthedRequest;
  const goals = await getOrCreateGoals(userId);
  res.json({
    proteinTarget: goals.proteinTarget,
    waterTarget: goals.waterTarget,
    calorieTarget: goals.calorieTarget ?? null,
  });
});

router.patch("/goals", async (req, res) => {
  const { userId } = req as AuthedRequest;
  const { proteinTarget, waterTarget, calorieTarget } = req.body;
  const goals = await getOrCreateGoals(userId);
  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (proteinTarget !== undefined) {
    const v = parseInt(proteinTarget);
    if (!isNaN(v) && v >= 10) updates.proteinTarget = v;
  }
  if (waterTarget !== undefined) {
    const v = parseInt(waterTarget);
    if (!isNaN(v) && v >= 8) updates.waterTarget = v;
  }
  if (calorieTarget !== undefined) {
    if (calorieTarget === null || calorieTarget === "") {
      updates.calorieTarget = null;
    } else {
      const v = parseInt(calorieTarget);
      if (!isNaN(v) && v >= 500) updates.calorieTarget = v;
    }
  }
  const [updated] = await db
    .update(userGoalsTable)
    .set(updates)
    .where(eq(userGoalsTable.id, goals.id))
    .returning();
  res.json({
    proteinTarget: updated.proteinTarget,
    waterTarget: updated.waterTarget,
    calorieTarget: updated.calorieTarget ?? null,
  });
});

export default router;
