import { Router } from "express";
import { db } from "@workspace/db";
import { workoutsTable, profileTable } from "@workspace/db";
import { eq, desc, and } from "drizzle-orm";
import { getOrCreateProfile } from "./profile";
import { type AuthedRequest } from "../middlewares/requireAuth";

const router = Router();

router.get("/workouts", async (req, res) => {
  const { userId } = req as AuthedRequest;
  const workouts = await db
    .select()
    .from(workoutsTable)
    .where(eq(workoutsTable.userId, userId))
    .orderBy(desc(workoutsTable.loggedAt))
    .limit(50);
  res.json(workouts);
});

router.post("/workouts", async (req, res) => {
  const { userId } = req as AuthedRequest;
  const { name, duration, type, notes } = req.body;
  const [workout] = await db.insert(workoutsTable).values({
    userId,
    name,
    duration: parseInt(duration),
    type,
    notes: notes || null,
  }).returning();

  const profile = await getOrCreateProfile(userId);
  await db.update(profileTable).set({
    xp: profile.xp + 50,
    totalWorkoutsLogged: profile.totalWorkoutsLogged + 1,
  }).where(eq(profileTable.id, profile.id));

  res.status(201).json(workout);
});

router.delete("/workouts/:workoutId", async (req, res) => {
  const { userId } = req as AuthedRequest;
  // Only delete if the workout belongs to this user
  await db
    .delete(workoutsTable)
    .where(
      and(
        eq(workoutsTable.id, parseInt(req.params.workoutId)),
        eq(workoutsTable.userId, userId)
      )
    );
  res.status(204).send();
});

export default router;
