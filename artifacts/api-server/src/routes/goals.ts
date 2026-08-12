import { Router } from "express";
import { db } from "@workspace/db";
import { userGoalsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

export async function getOrCreateGoals() {
  const goals = await db.select().from(userGoalsTable).limit(1);
  if (goals.length > 0) return goals[0];
  const [created] = await db.insert(userGoalsTable).values({}).returning();
  return created;
}

router.get("/goals", async (req, res) => {
  const goals = await getOrCreateGoals();
  res.json({
    proteinTarget: goals.proteinTarget,
    waterTarget: goals.waterTarget,
    calorieTarget: goals.calorieTarget ?? null,
  });
});

router.patch("/goals", async (req, res) => {
  const { proteinTarget, waterTarget, calorieTarget } = req.body;
  const goals = await getOrCreateGoals();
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
      updates.calorieTarget = null; // allow clearing
    } else {
      const v = parseInt(calorieTarget);
      if (!isNaN(v) && v >= 500) updates.calorieTarget = v;
    }
  }
  const [updated] = await db.update(userGoalsTable)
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
