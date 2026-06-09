import { Router } from "express";
import { db } from "@workspace/db";
import { mealsTable, profileTable, mealCheckinsTable } from "@workspace/db";
import { eq, desc, gte } from "drizzle-orm";
import { getOrCreateProfile } from "./profile";

const router = Router();

function todayStart() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

router.get("/meals", async (req, res) => {
  const meals = await db.select().from(mealsTable).orderBy(desc(mealsTable.loggedAt)).limit(50);
  const checkins = await db.select().from(mealCheckinsTable)
    .where(gte(mealCheckinsTable.loggedAt, todayStart()));
  const checkinMap = new Map(checkins.map(c => [c.mealId, c.aligned]));
  const result = meals.map(m => ({
    ...m,
    aligned: checkinMap.has(m.id) ? checkinMap.get(m.id) : null,
  }));
  res.json(result);
});

router.post("/meals", async (req, res) => {
  const { name, calories, protein, carbs, fat, notes } = req.body;
  const [meal] = await db.insert(mealsTable).values({
    name, calories: parseInt(calories), protein: parseFloat(protein),
    carbs: parseFloat(carbs), fat: parseFloat(fat), notes: notes || null,
  }).returning();

  const profile = await getOrCreateProfile();
  await db.update(profileTable).set({
    xp: profile.xp + 10,
    totalMealsLogged: profile.totalMealsLogged + 1,
  }).where(eq(profileTable.id, profile.id));

  res.status(201).json({ ...meal, aligned: null });
});

router.delete("/meals/:mealId", async (req, res) => {
  await db.delete(mealsTable).where(eq(mealsTable.id, parseInt(req.params.mealId)));
  res.status(204).send();
});

router.post("/meals/:mealId/checkin", async (req, res) => {
  const mealId = parseInt(req.params.mealId);
  const { aligned } = req.body;

  const existing = await db.select().from(mealCheckinsTable)
    .where(eq(mealCheckinsTable.mealId, mealId)).limit(1);

  let checkin;
  if (existing.length > 0) {
    [checkin] = await db.update(mealCheckinsTable)
      .set({ aligned })
      .where(eq(mealCheckinsTable.id, existing[0].id))
      .returning();
  } else {
    [checkin] = await db.insert(mealCheckinsTable)
      .values({ mealId, aligned })
      .returning();
  }

  res.json({ mealId: checkin.mealId, aligned: checkin.aligned });
});

export default router;
