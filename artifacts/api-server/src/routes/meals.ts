import { Router } from "express";
import { db } from "@workspace/db";
import { mealsTable, profileTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { getOrCreateProfile } from "./profile";

const router = Router();

router.get("/meals", async (req, res) => {
  const meals = await db.select().from(mealsTable).orderBy(desc(mealsTable.loggedAt)).limit(50);
  res.json(meals);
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

  res.status(201).json(meal);
});

router.delete("/meals/:mealId", async (req, res) => {
  await db.delete(mealsTable).where(eq(mealsTable.id, parseInt(req.params.mealId)));
  res.status(204).send();
});

export default router;
