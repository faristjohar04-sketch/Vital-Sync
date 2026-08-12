import { Router } from "express";
import { db } from "@workspace/db";
import {
  mealsTable, mealCheckinsTable, waterLogsTable,
  recoveryLogsTable, workoutsTable,
} from "@workspace/db";
import { gte, eq, count } from "drizzle-orm";
import { getOrCreateGoals } from "./goals";

const router = Router();

// ─────────────────────────────────────────────
// FEATURE FLAG
// Set to false to revert to the legacy v1 formula.
// ─────────────────────────────────────────────
const ALIGNMENT_V2 = true;

// ─────────────────────────────────────────────
// PILLAR WEIGHTS (must sum to 1.0)
// ─────────────────────────────────────────────
const WEIGHTS = {
  training:  0.30,
  nutrition: 0.35,
  recovery:  0.35,
} as const;

// ─────────────────────────────────────────────
// RECOVERY sub-weights (must sum to 1.0)
// ─────────────────────────────────────────────
const RECOVERY_WEIGHTS = {
  sleep:       0.30,
  energy:      0.20,
  soreness:    0.15,
  stress:      0.15,
  morningFeel: 0.10,
  mobility:    0.10,
} as const;

// ─────────────────────────────────────────────
// RECOVERY STATE THRESHOLDS
// ─────────────────────────────────────────────
const RECOVERY_THRESHOLDS = {
  READY:         80,
  NORMAL:        60,
  RECOVER:       40,
  LOW_READINESS:  0,
} as const;

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────
function todayStart() {
  const d = new Date(); d.setHours(0, 0, 0, 0); return d;
}
function daysAgoStart(n: number) {
  const d = new Date(); d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - n); return d;
}
function todayDate() {
  return new Date().toISOString().split("T")[0];
}

/** Normalise a set of weights to sum to 1.0, excluding null entries. */
function redistributeWeights(
  available: Record<string, number | null>,
  weights: Record<string, number>
): Record<string, number> {
  const totalAvailable = Object.entries(weights)
    .filter(([k]) => available[k] != null)
    .reduce((s, [, w]) => s + w, 0);
  if (totalAvailable === 0) return weights;
  return Object.fromEntries(
    Object.entries(weights).map(([k, w]) => [
      k,
      available[k] != null ? w / totalAvailable : 0,
    ])
  );
}

/** Weighted average of non-null values; returns null if nothing is available. */
function weightedAvg(
  values: Record<string, number | null>,
  weights: Record<string, number>
): number | null {
  const adjusted = redistributeWeights(values, weights);
  let score = 0;
  let usedWeight = 0;
  for (const [k, v] of Object.entries(values)) {
    if (v != null && adjusted[k]) {
      score += v * adjusted[k];
      usedWeight += adjusted[k];
    }
  }
  return usedWeight > 0 ? Math.round(score) : null;
}

// ─────────────────────────────────────────────
// TRAINING SCORE
// Uses only data that already exists in the workouts table.
// ─────────────────────────────────────────────
async function computeTrainingScore(): Promise<{
  score: number | null;
  available: boolean;
  workoutsThisWeek: number;
  avgDurationMin: number | null;
}> {
  // Check if user has ANY workout history
  const allTime = await db.select({ count: count() }).from(workoutsTable);
  if (!allTime[0] || allTime[0].count === 0) {
    return { score: null, available: false, workoutsThisWeek: 0, avgDurationMin: null };
  }

  const weekAgo = daysAgoStart(7);
  const recent = await db.select().from(workoutsTable).where(gte(workoutsTable.loggedAt, weekAgo));

  const weekCount = recent.length;

  // Frequency score — sweet spot is 3-5 sessions/week; don't reward excessive volume
  let freqScore: number;
  if (weekCount === 0) freqScore = 15;       // has history but inactive this week
  else if (weekCount === 1) freqScore = 50;
  else if (weekCount === 2) freqScore = 68;
  else if (weekCount === 3) freqScore = 82;
  else if (weekCount === 4) freqScore = 90;
  else freqScore = 88; // 5+ — slight cap, recovery risk

  // Duration bonus (up to 10 extra points)
  let avgDuration: number | null = null;
  if (recent.length > 0) {
    avgDuration = recent.reduce((s, w) => s + (w.duration || 0), 0) / recent.length;
  }
  let durationBonus = 0;
  if (avgDuration != null) {
    if (avgDuration >= 45) durationBonus = 10;
    else if (avgDuration >= 30) durationBonus = 5;
  }

  const score = Math.min(100, Math.round(freqScore + durationBonus));
  return { score, available: true, workoutsThisWeek: weekCount, avgDurationMin: avgDuration };
}

// ─────────────────────────────────────────────
// NUTRITION SCORE
// Preserves existing protein/hydration/meal-consistency logic.
// Adds calorie adherence only when the user has set a calorie target.
// ─────────────────────────────────────────────
async function computeNutritionScore(goals: Awaited<ReturnType<typeof getOrCreateGoals>>): Promise<{
  score: number | null;
  available: boolean;
  proteinPct: number;
  hydrationPct: number;
  mealConsistencyPct: number;
  calorieAdherencePct: number | null;
}> {
  const meals = await db.select().from(mealsTable).where(gte(mealsTable.loggedAt, todayStart()));
  const checkins = await db.select().from(mealCheckinsTable).where(gte(mealCheckinsTable.loggedAt, todayStart()));
  const waterLogs = await db.select().from(waterLogsTable).where(gte(waterLogsTable.loggedAt, todayStart()));

  const hasAnyNutritionData = meals.length > 0 || waterLogs.length > 0;
  if (!hasAnyNutritionData) {
    return { score: null, available: false, proteinPct: 0, hydrationPct: 0, mealConsistencyPct: 0, calorieAdherencePct: null };
  }

  const totalProtein = meals.reduce((s, m) => s + (m.protein || 0), 0);
  const proteinPct = Math.min(100, Math.round((totalProtein / goals.proteinTarget) * 100));

  const totalOz = waterLogs.reduce((s, l) => s + l.amount, 0);
  const hydrationPct = Math.min(100, Math.round((totalOz / goals.waterTarget) * 100));

  let mealConsistencyPct = 0;
  if (meals.length > 0) {
    const aligned = checkins.filter(c => c.aligned).length;
    const expected = Math.max(meals.length, 3);
    mealConsistencyPct = Math.min(100, Math.round((aligned / expected) * 100));
  }

  // Calorie adherence — only when target is configured
  let calorieAdherencePct: number | null = null;
  if (goals.calorieTarget && goals.calorieTarget > 0 && meals.length > 0) {
    const totalCals = meals.reduce((s, m) => s + (m.calories || 0), 0);
    const ratio = totalCals / goals.calorieTarget;
    // Closeness curve: 100 at target, degrades symmetrically
    // Within 10%: full marks; degrades linearly beyond
    const deviation = Math.abs(ratio - 1);
    calorieAdherencePct = Math.max(0, Math.min(100, Math.round((1 - Math.max(0, deviation - 0.10) * 2) * 100)));
  }

  // Weights: redistribute if calorie target absent
  const values: Record<string, number | null> = {
    protein: proteinPct,
    hydration: hydrationPct,
    mealConsistency: mealConsistencyPct,
    calories: calorieAdherencePct,
  };
  const baseWeights = calorieAdherencePct != null
    ? { protein: 0.30, hydration: 0.25, mealConsistency: 0.20, calories: 0.25 }
    : { protein: 0.40, hydration: 0.35, mealConsistency: 0.25, calories: 0 };

  const score = weightedAvg(values, baseWeights);
  return { score, available: score != null, proteinPct, hydrationPct, mealConsistencyPct, calorieAdherencePct };
}

// ─────────────────────────────────────────────
// RECOVERY SCORE
// Expanded to use energy, soreness, stress in addition to existing fields.
// Historical rows with null energy/soreness/stress are handled gracefully.
// ─────────────────────────────────────────────
export function computeRecoveryScoreV2(log: {
  sleepHours?: number | null;
  morningFeel?: string | null;
  mobilityCompleted?: boolean;
  energy?: string | null;
  soreness?: string | null;
  stress?: string | null;
}): {
  score: number | null;
  available: boolean;
  state: "READY" | "NORMAL" | "RECOVER" | "LOW_READINESS" | null;
} {
  // Convert qualitative fields to 0–100 numbers
  const sleepVal = log.sleepHours != null
    ? Math.min(100, Math.round((log.sleepHours / 8) * 100))
    : null;

  const energyMap: Record<string, number> = { low: 25, normal: 65, high: 100 };
  const energyVal = log.energy ? (energyMap[log.energy] ?? null) : null;

  // Soreness and stress are inverse: high = bad
  const sorenessMap: Record<string, number> = { low: 100, moderate: 55, high: 15 };
  const sorenessVal = log.soreness ? (sorenessMap[log.soreness] ?? null) : null;

  const stressMap: Record<string, number> = { low: 100, moderate: 55, high: 15 };
  const stressVal = log.stress ? (stressMap[log.stress] ?? null) : null;

  const feelMap: Record<string, number> = { fresh: 100, good: 75, average: 45, exhausted: 15 };
  const feelVal = log.morningFeel ? (feelMap[log.morningFeel] ?? null) : null;

  const mobilityVal = log.mobilityCompleted != null
    ? (log.mobilityCompleted ? 100 : null) // null = not yet attempted (don't penalise)
    : null;

  const values: Record<string, number | null> = {
    sleep: sleepVal,
    energy: energyVal,
    soreness: sorenessVal,
    stress: stressVal,
    morningFeel: feelVal,
    mobility: mobilityVal,
  };

  const score = weightedAvg(values, RECOVERY_WEIGHTS);
  if (score == null) {
    return { score: null, available: false, state: null };
  }

  let state: "READY" | "NORMAL" | "RECOVER" | "LOW_READINESS";
  if (score >= RECOVERY_THRESHOLDS.READY) state = "READY";
  else if (score >= RECOVERY_THRESHOLDS.NORMAL) state = "NORMAL";
  else if (score >= RECOVERY_THRESHOLDS.RECOVER) state = "RECOVER";
  else state = "LOW_READINESS";

  return { score, available: true, state };
}

// ─────────────────────────────────────────────
// CONFIDENCE
// ─────────────────────────────────────────────
function computeConfidence(
  trainingAvailable: boolean,
  nutritionAvailable: boolean,
  recoveryAvailable: boolean
): "HIGH_CONFIDENCE" | "PARTIAL_DATA" | "LOW_DATA" {
  const count = [trainingAvailable, nutritionAvailable, recoveryAvailable].filter(Boolean).length;
  if (count === 3) return "HIGH_CONFIDENCE";
  if (count === 2) return "PARTIAL_DATA";
  return "LOW_DATA";
}

// ─────────────────────────────────────────────
// LEGACY V1 (kept for fallback)
// ─────────────────────────────────────────────
async function alignmentV1(goals: Awaited<ReturnType<typeof getOrCreateGoals>>) {
  const meals = await db.select().from(mealsTable).where(gte(mealsTable.loggedAt, todayStart()));
  const totalProtein = meals.reduce((s, m) => s + (m.protein || 0), 0);
  const proteinPct = Math.min(100, Math.round((totalProtein / goals.proteinTarget) * 100));
  const waterLogs = await db.select().from(waterLogsTable).where(gte(waterLogsTable.loggedAt, todayStart()));
  const totalOz = waterLogs.reduce((s, l) => s + l.amount, 0);
  const hydrationPct = Math.min(100, Math.round((totalOz / goals.waterTarget) * 100));
  const checkins = await db.select().from(mealCheckinsTable).where(gte(mealCheckinsTable.loggedAt, todayStart()));
  let mealConsistencyPct = 0;
  if (meals.length > 0) {
    const aligned = checkins.filter(c => c.aligned).length;
    mealConsistencyPct = Math.min(100, Math.round((aligned / Math.max(meals.length, 3)) * 100));
  }
  const nutritionScore = Math.round(proteinPct * 0.40 + hydrationPct * 0.35 + mealConsistencyPct * 0.25);
  const recoveryRows = await db.select().from(recoveryLogsTable).where(eq(recoveryLogsTable.date, todayDate())).limit(1);
  const log = recoveryRows[0];
  const sleepScore = log?.sleepHours != null ? Math.min(40, Math.round((log.sleepHours / 8) * 40)) : 0;
  const mobilityScore = log?.mobilityCompleted ? 30 : 0;
  const hydrationRecovery = Math.round(hydrationPct * 0.30);
  const recoveryScore = sleepScore + mobilityScore + hydrationRecovery;
  const futureAlignmentScore = Math.round((nutritionScore + recoveryScore) / 2);
  return { nutritionScore, recoveryScore, futureAlignmentScore, proteinPct, hydrationPct, mealConsistencyPct, sleepScore, mobilityScore };
}

// ─────────────────────────────────────────────
// ROUTE
// ─────────────────────────────────────────────
router.get("/alignment", async (req, res) => {
  const goals = await getOrCreateGoals();

  if (!ALIGNMENT_V2) {
    return res.json(await alignmentV1(goals));
  }

  // Compute all three pillars
  const [training, nutrition] = await Promise.all([
    computeTrainingScore(),
    computeNutritionScore(goals),
  ]);

  const recoveryRows = await db.select().from(recoveryLogsTable)
    .where(eq(recoveryLogsTable.date, todayDate())).limit(1);
  const log = recoveryRows[0];
  const recoveryResult = log
    ? computeRecoveryScoreV2(log)
    : { score: null, available: false, state: null };

  // Overall alignment — redistribute weights for missing pillars
  const pillarValues: Record<string, number | null> = {
    training: training.score,
    nutrition: nutrition.score,
    recovery: recoveryResult.score,
  };
  const alignmentScore = weightedAvg(pillarValues, WEIGHTS);

  const confidence = computeConfidence(
    training.available,
    nutrition.available,
    recoveryResult.available
  );

  // Supporting metrics for UI explainability
  const supportingMetrics: Record<string, string | number | null> = {
    proteinPct: nutrition.proteinPct,
    hydrationPct: nutrition.hydrationPct,
    mealConsistencyPct: nutrition.mealConsistencyPct,
    calorieAdherencePct: nutrition.calorieAdherencePct,
    workoutsThisWeek: training.workoutsThisWeek,
    sleepHours: log?.sleepHours ?? null,
    energy: log?.energy ?? null,
    soreness: log?.soreness ?? null,
    stress: log?.stress ?? null,
    morningFeel: log?.morningFeel ?? null,
    mobilityCompleted: log?.mobilityCompleted ?? false,
    recoveryState: recoveryResult.state,
  };

  // Also return legacy fields so existing UI still works without a codegen cycle
  const proteinPct = nutrition.proteinPct;
  const hydrationPct = nutrition.hydrationPct;
  const mealConsistencyPct = nutrition.mealConsistencyPct;
  const sleepScore = log?.sleepHours != null ? Math.min(40, Math.round((log.sleepHours / 8) * 40)) : 0;
  const mobilityScore = log?.mobilityCompleted ? 30 : 0;

  res.json({
    // v2 fields
    alignmentScore,
    confidence,
    trainingScore: training.score,
    nutritionScore: nutrition.score,
    recoveryScore: recoveryResult.score,
    trainingAvailable: training.available,
    nutritionAvailable: nutrition.available,
    recoveryAvailable: recoveryResult.available,
    supportingMetrics,
    // legacy fields (kept for backwards compat)
    futureAlignmentScore: alignmentScore,
    proteinPct,
    hydrationPct,
    mealConsistencyPct,
    sleepScore,
    mobilityScore,
  });
});

export default router;
