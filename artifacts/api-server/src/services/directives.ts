import { and, eq } from "drizzle-orm";
import { analyticsEventsTable, db, directivesTable, profileTable } from "@workspace/db";
import { getAlignmentV2, utcProductDay } from "../routes/alignment";
import { logger } from "../lib/logger";

export const DIRECTIVE_TYPES = ["TRAIN", "RECOVER", "FUEL", "MAINTAIN", "RESET", "CHECK_IN"] as const;
export type DirectiveType = typeof DIRECTIVE_TYPES[number];
export type DirectiveConfidence = "HIGH_CONFIDENCE" | "PARTIAL_DATA" | "LOW_DATA";

// Alignment uses 80/60/40 recovery bands. These product thresholds retain those
// semantics while making the daily recommendation independently testable.
export const DIRECTIVE_THRESHOLDS = {
  lowPillar: 40,
  readyPillar: 80,
  trainFloor: 60,
  resetMissedDays: 3,
} as const;

export type DirectiveEvidence = {
  alignmentScore: number | null;
  trainingScore: number | null;
  nutritionScore: number | null;
  recoveryScore: number | null;
  confidence: DirectiveConfidence;
  trainingAvailable: boolean;
  nutritionAvailable: boolean;
  recoveryAvailable: boolean;
  consecutiveMissedDays: number;
};

export type DirectiveDecision = {
  directive: DirectiveType;
  reason: string;
  primaryPillar: "training" | "nutrition" | "recovery" | "consistency" | "check_in";
};

export async function emitDirectiveLifecycleEvent(
  directive: { id: number; userId: string; directive: string; primaryPillar: string; confidence: string },
  eventName: "directive_generated" | "directive_primary_mission_assigned" | "directive_primary_mission_completed",
  missionType?: string,
) {
  try {
    await db.insert(analyticsEventsTable).values({
      eventId: `directive:${directive.id}:${eventName}`,
      userId: directive.userId,
      anonymousId: null,
      sessionId: "server",
      eventName,
      eventVersion: 1,
      platform: "server",
      occurredAt: new Date(),
      properties: {
        directiveType: directive.directive,
        ...(eventName === "directive_generated" ? { primaryPillar: directive.primaryPillar, confidence: directive.confidence } : {}),
        ...(missionType ? { missionType } : {}),
      },
    }).onConflictDoNothing({ target: analyticsEventsTable.eventId });
  } catch (error) {
    logger.warn({ error, directiveId: directive.id, eventName }, "Directive analytics event was not stored");
  }
}

export function decideDirective(evidence: DirectiveEvidence): DirectiveDecision {
  const { trainingScore, nutritionScore, recoveryScore } = evidence;
  if (evidence.confidence === "LOW_DATA" || evidence.alignmentScore == null) {
    return { directive: "CHECK_IN", primaryPillar: "check_in", reason: "More current check-ins are needed before Vital Sync can set a priority." };
  }
  // A recent lapse is only actionable when there is enough current evidence to
  // keep the re-entry recommendation from masking a recovery or fuel limiter.
  if (evidence.consecutiveMissedDays >= DIRECTIVE_THRESHOLDS.resetMissedDays) {
    return { directive: "RESET", primaryPillar: "consistency", reason: "A simple action today will help you get back into your rhythm." };
  }
  if (recoveryScore != null && recoveryScore < DIRECTIVE_THRESHOLDS.lowPillar &&
    (!evidence.nutritionAvailable || nutritionScore == null || recoveryScore <= nutritionScore)) {
    return { directive: "RECOVER", primaryPillar: "recovery", reason: "Recovery is the clearest limiter in today’s check-ins." };
  }
  if (nutritionScore != null && nutritionScore < DIRECTIVE_THRESHOLDS.lowPillar &&
    (!evidence.recoveryAvailable || recoveryScore == null || nutritionScore < recoveryScore)) {
    return { directive: "FUEL", primaryPillar: "nutrition", reason: "Nutrition is the clearest area to bring back in sync today." };
  }
  if (evidence.confidence === "HIGH_CONFIDENCE" &&
    (recoveryScore ?? 0) >= DIRECTIVE_THRESHOLDS.readyPillar &&
    (nutritionScore ?? 0) >= DIRECTIVE_THRESHOLDS.trainFloor &&
    (trainingScore ?? 0) >= DIRECTIVE_THRESHOLDS.trainFloor) {
    return { directive: "TRAIN", primaryPillar: "training", reason: "Your current signals support an appropriate training action today." };
  }
  return { directive: "MAINTAIN", primaryPillar: "training", reason: "Your current plan is broadly in sync; keep the momentum steady today." };
}

function missedDays(lastMissionDate: string | null, day: string) {
  if (!lastMissionDate) return 0;
  const last = Date.parse(`${lastMissionDate}T00:00:00.000Z`);
  const current = Date.parse(`${day}T00:00:00.000Z`);
  return Number.isFinite(last) && current > last ? Math.max(0, Math.floor((current - last) / 86_400_000) - 1) : 0;
}

export async function getOrCreateDailyDirective(userId: string, day = utcProductDay()) {
  const [existing] = await db.select().from(directivesTable)
    .where(and(eq(directivesTable.userId, userId), eq(directivesTable.date, day))).limit(1);
  if (existing) return existing;

  try {
    const [alignment, profile] = await Promise.all([
      getAlignmentV2(userId),
      db.select({ lastMissionDate: profileTable.lastMissionDate }).from(profileTable)
        .where(eq(profileTable.clerkId, userId)).limit(1),
    ]);
    const decision = decideDirective({
      alignmentScore: alignment.alignmentScore,
      trainingScore: alignment.trainingScore,
      nutritionScore: alignment.nutritionScore,
      recoveryScore: alignment.recoveryScore,
      confidence: alignment.confidence,
      trainingAvailable: alignment.trainingAvailable,
      nutritionAvailable: alignment.nutritionAvailable,
      recoveryAvailable: alignment.recoveryAvailable,
      consecutiveMissedDays: missedDays(profile[0]?.lastMissionDate ?? null, day),
    });
    const values = {
      userId, date: day, ...decision, confidence: alignment.confidence,
      snapshot: {
        alignmentScore: alignment.alignmentScore, trainingScore: alignment.trainingScore,
        nutritionScore: alignment.nutritionScore, recoveryScore: alignment.recoveryScore,
        confidence: alignment.confidence,
      },
    };
    const [created] = await db.insert(directivesTable).values(values)
      .onConflictDoNothing({ target: [directivesTable.userId, directivesTable.date] }).returning();
    if (created) {
      await emitDirectiveLifecycleEvent(created, "directive_generated");
      return created;
    }
  } catch (error) {
    logger.error({ error, userId, day }, "Daily directive calculation failed");
    const [fallback] = await db.insert(directivesTable).values({
      userId, date: day, directive: "CHECK_IN", primaryPillar: "check_in",
      reason: "More current check-ins are needed before Vital Sync can set a priority.",
      confidence: "LOW_DATA",
      snapshot: { alignmentScore: null, trainingScore: null, nutritionScore: null, recoveryScore: null, confidence: "LOW_DATA" },
    }).onConflictDoNothing({ target: [directivesTable.userId, directivesTable.date] }).returning();
    if (fallback) {
      await emitDirectiveLifecycleEvent(fallback, "directive_generated");
      return fallback;
    }
  }
  const [canonical] = await db.select().from(directivesTable)
    .where(and(eq(directivesTable.userId, userId), eq(directivesTable.date, day))).limit(1);
  if (!canonical) throw new Error("Unable to persist daily directive");
  return canonical;
}