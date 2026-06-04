import { Router } from "express";
import { db } from "@workspace/db";
import { workoutsTable, profileTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { getOrCreateProfile } from "./profile";

const router = Router();

router.get("/workouts", async (req, res) => {
  const workouts = await db.select().from(workoutsTable).orderBy(desc(workoutsTable.loggedAt)).limit(50);
  res.json(workouts);
});

router.post("/workouts", async (req, res) => {
  const { name, duration, type, notes } = req.body;
  const [workout] = await db.insert(workoutsTable).values({
    name, duration: parseInt(duration), type, notes: notes || null,
  }).returning();

  const profile = await getOrCreateProfile();
  await db.update(profileTable).set({
    xp: profile.xp + 25,
    totalWorkoutsLogged: profile.totalWorkoutsLogged + 1,
  }).where(eq(profileTable.id, profile.id));

  res.status(201).json(workout);
});

router.delete("/workouts/:workoutId", async (req, res) => {
  await db.delete(workoutsTable).where(eq(workoutsTable.id, parseInt(req.params.workoutId)));
  res.status(204).send();
});

export default router;
