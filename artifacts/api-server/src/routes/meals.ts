import { Router } from "express";
import { db } from "@workspace/db";
import { mealsTable, profileTable, mealCheckinsTable } from "@workspace/db";
import { eq, desc, gte, and } from "drizzle-orm";
import { getOrCreateProfile } from "./profile";
import { type AuthedRequest } from "../middlewares/requireAuth";

const router = Router();

function todayStart() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

router.get("/meals", async (req, res) => {
  const { userId } = req as AuthedRequest;
  const meals = await db
    .select()
    .from(mealsTable)
    .where(eq(mealsTable.userId, userId))
    .orderBy(desc(mealsTable.loggedAt))
    .limit(50);

  const checkins = await db
    .select()
    .from(mealCheckinsTable)
    .where(
      and(
        eq(mealCheckinsTable.userId, userId),
        gte(mealCheckinsTable.loggedAt, todayStart())
      )
    );

  const checkinMap = new Map(checkins.map(c => [c.mealId, c.aligned]));
  const result = meals.map(m => ({
    ...m,
    aligned: checkinMap.has(m.id) ? checkinMap.get(m.id) : null,
  }));
  res.json(result);
});

router.post("/meals", async (req, res) => {
  const { userId } = req as AuthedRequest;
  const { name, calories, protein, carbs, fat, notes } = req.body;
  const [meal] = await db.insert(mealsTable).values({
    userId,
    name,
    calories: parseInt(calories),
    protein: parseFloat(protein),
    carbs: parseFloat(carbs),
    fat: parseFloat(fat),
    notes: notes || null,
  }).returning();

  const profile = await getOrCreateProfile(userId);
  await db.update(profileTable).set({
    xp: profile.xp + 10,
    totalMealsLogged: profile.totalMealsLogged + 1,
  }).where(eq(profileTable.id, profile.id));

  res.status(201).json({ ...meal, aligned: null });
});

router.delete("/meals/:mealId", async (req, res) => {
  const { userId } = req as AuthedRequest;
  // Only delete if the meal belongs to this user
  await db
    .delete(mealsTable)
    .where(
      and(
        eq(mealsTable.id, parseInt(req.params.mealId)),
        eq(mealsTable.userId, userId)
      )
    );
  res.status(204).send();
});

router.post("/meals/:mealId/checkin", async (req, res) => {
  const { userId } = req as AuthedRequest;
  const mealId = parseInt(req.params.mealId);
  const { aligned } = req.body;

  // Verify the meal belongs to this user before allowing a checkin
  const [meal] = await db
    .select()
    .from(mealsTable)
    .where(and(eq(mealsTable.id, mealId), eq(mealsTable.userId, userId)))
    .limit(1);
  if (!meal) {
    res.status(404).json({ error: "Meal not found" });
    return;
  }

  const [existing] = await db
    .select()
    .from(mealCheckinsTable)
    .where(
      and(
        eq(mealCheckinsTable.userId, userId),
        eq(mealCheckinsTable.mealId, mealId)
      )
    )
    .limit(1);

  let checkin;
  if (existing) {
    [checkin] = await db
      .update(mealCheckinsTable)
      .set({ aligned })
      .where(eq(mealCheckinsTable.id, existing.id))
      .returning();
  } else {
    [checkin] = await db
      .insert(mealCheckinsTable)
      .values({ userId, mealId, aligned })
      .returning();
  }

  res.json({ mealId: checkin.mealId, aligned: checkin.aligned });
});

export default router;
