import { Router } from "express";
import { db } from "@workspace/db";
import { onboardingTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { type AuthedRequest } from "../middlewares/requireAuth";

const router = Router();

// ── Shared helper (imported by missions.ts and coach.ts) ─────────────────────
export async function getOrCreateOnboarding(userId: string) {
  const [existing] = await db
    .select()
    .from(onboardingTable)
    .where(eq(onboardingTable.userId, userId))
    .limit(1);
  if (existing) return existing;
  const [created] = await db
    .insert(onboardingTable)
    .values({ userId })
    .returning();
  return created;
}

const ALLOWED_FIELDS = [
  "primaryGoal",
  "experienceLevel",
  "trainingFrequency",
  "trainingStyle",
  "equipment",
  "nutritionGoal",
  "activityLevel",
  "recoveryPriority",
  "preferredWorkoutTime",
  "injuryNotes",
  "completed",
] as const;

// GET /onboarding — returns or creates the user's onboarding record
router.get("/onboarding", async (req, res) => {
  const { userId } = req as AuthedRequest;
  try {
    const onboarding = await getOrCreateOnboarding(userId);
    res.json(onboarding);
  } catch (err) {
    console.error("GET /onboarding error:", err);
    res.status(500).json({ error: "Failed to load onboarding" });
  }
});

// PATCH /onboarding — update one or many fields; marking completed sets completedAt
router.patch("/onboarding", async (req, res) => {
  const { userId } = req as AuthedRequest;
  try {
    await getOrCreateOnboarding(userId); // ensure row exists

    const updates: Record<string, unknown> = {};
    for (const key of ALLOWED_FIELDS) {
      if (key in req.body) updates[key] = req.body[key];
    }
    if (updates.completed === true) {
      updates.completedAt = new Date();
    }
    updates.updatedAt = new Date();

    const [updated] = await db
      .update(onboardingTable)
      .set(updates)
      .where(eq(onboardingTable.userId, userId))
      .returning();

    res.json(updated);
  } catch (err) {
    console.error("PATCH /onboarding error:", err);
    res.status(500).json({ error: "Failed to update onboarding" });
  }
});

export default router;
