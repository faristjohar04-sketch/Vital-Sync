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
  res.json({ proteinTarget: goals.proteinTarget, waterTarget: goals.waterTarget });
});

router.patch("/goals", async (req, res) => {
  const { proteinTarget, waterTarget } = req.body;
  const goals = await getOrCreateGoals();
  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (proteinTarget !== undefined) updates.proteinTarget = parseInt(proteinTarget);
  if (waterTarget !== undefined) updates.waterTarget = parseInt(waterTarget);
  const [updated] = await db.update(userGoalsTable)
    .set(updates)
    .where(eq(userGoalsTable.id, goals.id))
    .returning();
  res.json({ proteinTarget: updated.proteinTarget, waterTarget: updated.waterTarget });
});

export default router;
