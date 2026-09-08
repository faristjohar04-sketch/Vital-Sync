import { getAuth } from "@clerk/express";
import { analyticsEventsTable } from "@workspace/db";
import { CollectAnalyticsEventBody } from "@workspace/api-zod";
import { and, asc, desc, eq, gte, lte, sql } from "drizzle-orm";
import { Router, type Request } from "express";
import { timingSafeEqual } from "node:crypto";
import { db } from "@workspace/db";
import { type AuthedRequest } from "../middlewares/requireAuth";

const router = Router();

const PUBLIC_EVENT_NAMES = new Set(["landing_viewed", "signup_started"]);
const MAX_EVENT_AGE_MS = 90 * 24 * 60 * 60 * 1000;
const MAX_FUTURE_SKEW_MS = 5 * 60 * 1000;
const DEFAULT_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_EVENTS_PER_MINUTE = 60;
const MAX_PUBLIC_EVENTS_PER_MINUTE = 300;
const MAX_RATE_BUCKETS = 10_000;
const rateBuckets = new Map<string, number[]>();

const EVENT_PROPERTY_ALLOWLIST: Record<string, Set<string>> = {
  landing_viewed: new Set(["path", "source"]),
  signup_started: new Set(["path"]),
  signup_completed: new Set([]),
  onboarding_started: new Set(["step"]),
  onboarding_completed: new Set(["goal", "trainingStyle"]),
  activation_completed: new Set(["milestone"]),
  session_started: new Set(["isReturning"]),
  page_viewed: new Set(["path"]),
  mission_viewed: new Set(["category"]),
  mission_started: new Set(["category"]),
  mission_completed: new Set(["xpEarned", "streak"]),
  training_logged: new Set(["type", "durationBucket"]),
  nutrition_logged: new Set(["mealType"]),
  recovery_checkin_completed: new Set(["completedFields"]),
  alignment_viewed: new Set([]),
  directive_generated: new Set(["directiveType", "primaryPillar", "confidence"]),
  directive_viewed: new Set(["directiveType", "primaryPillar", "confidence"]),
  directive_primary_mission_assigned: new Set(["directiveType", "missionType"]),
  directive_primary_mission_completed: new Set(["directiveType", "missionType"]),
  coach_viewed: new Set(["isPro"]),
  coach_message_sent: new Set(["isPro"]),
  squad_viewed: new Set(["hasSquad"]),
  squad_joined: new Set([]),
  paywall_viewed: new Set(["surface"]),
  checkout_started: new Set(["planInterval"]),
  checkout_completed: new Set(["planInterval"]),
  subscription_active: new Set(["planInterval"]),
  subscription_cancelled: new Set(["reasonCategory"]),
};

const EVENT_NAMES = new Set(Object.keys(EVENT_PROPERTY_ALLOWLIST));
const SAFE_NAMED_SCREENS = new Set([
  "signup",
  "onboarding",
  "mission",
  "train",
  "nutrition",
  "coach",
  "recovery",
  "squad",
  "tabs",
]);

export function isSafeAnalyticsScreen(screen: string) {
  return SAFE_NAMED_SCREENS.has(screen) || /^\/[A-Za-z0-9/_-]{0,79}$/.test(screen);
}

export function validateAnalyticsProperties(
  eventName: string,
  properties: unknown,
): { valid: true; properties: Record<string, string | number | boolean | null> } | {
  valid: false;
  error: string;
} {
  if (!properties || typeof properties !== "object" || Array.isArray(properties)) {
    return { valid: false, error: "properties must be an object" };
  }

  const entries = Object.entries(properties);
  if (entries.length > 12) {
    return { valid: false, error: "properties may contain at most 12 fields" };
  }

  const allowedKeys = EVENT_PROPERTY_ALLOWLIST[eventName];
  if (!allowedKeys) return { valid: false, error: "unsupported event name" };

  const safeProperties: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of entries) {
    if (!/^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(key) || !allowedKeys.has(key)) {
      return { valid: false, error: `property ${key} is not allowed for this event` };
    }
    if (typeof value === "string") {
      if (value.length > 120) return { valid: false, error: `property ${key} is too long` };
      if (key === "path" && !/^\/[A-Za-z0-9/_-]{0,79}$/.test(value)) {
        return { valid: false, error: "path must be a route without query parameters" };
      }
      if (key !== "path" && !/^[a-z][a-z0-9_]{0,39}$/.test(value)) {
        return { valid: false, error: `property ${key} must be a safe analytics category` };
      }
      safeProperties[key] = value;
    } else if (typeof value === "number") {
      if (!Number.isFinite(value)) return { valid: false, error: `property ${key} must be finite` };
      safeProperties[key] = value;
    } else if (typeof value === "boolean" || value === null) {
      safeProperties[key] = value;
    } else {
      return { valid: false, error: `property ${key} must be a scalar value` };
    }
  }

  return { valid: true, properties: safeProperties };
}

export function deduplicateAnalyticsEvents<T extends { eventId: string }>(events: T[]) {
  const seen = new Set<string>();
  const unique: T[] = [];
  let duplicateCount = 0;

  for (const event of events) {
    if (seen.has(event.eventId)) {
      duplicateCount += 1;
    } else {
      seen.add(event.eventId);
      unique.push(event);
    }
  }

  return { unique, duplicateCount };
}

function parseDate(value: unknown, fallback: Date) {
  if (typeof value !== "string" || value.length > 40) return fallback;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed;
}

function parseLimit(value: unknown, fallback: number, max: number) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, max);
}

function reserveAnalyticsRateLimit(subject: string, count: number, maxEvents = MAX_EVENTS_PER_MINUTE) {
  const now = Date.now();
  const active = (rateBuckets.get(subject) ?? []).filter((timestamp) => timestamp > now - RATE_LIMIT_WINDOW_MS);
  if (active.length + count > maxEvents) return false;
  if (rateBuckets.size >= MAX_RATE_BUCKETS && !rateBuckets.has(subject)) {
    for (const [key, timestamps] of rateBuckets) {
      if (timestamps.every((timestamp) => timestamp <= now - RATE_LIMIT_WINDOW_MS)) {
        rateBuckets.delete(key);
      }
    }
    if (rateBuckets.size >= MAX_RATE_BUCKETS) return false;
  }
  rateBuckets.set(subject, [...active, ...Array.from({ length: count }, () => now)]);
  return true;
}

function getClientAddress(req: Request) {
  // Express does not trust forwarded headers by default, so this cannot be
  // forged through X-Forwarded-For by a browser.
  return req.ip || req.socket.remoteAddress || "unknown";
}

function getRange(query: Request["query"]) {
  const now = new Date();
  const to = parseDate(query.to, now);
  const from = parseDate(query.from, new Date(now.getTime() - DEFAULT_WINDOW_MS));
  return from < to ? { from, to } : { from: new Date(to.getTime() - DEFAULT_WINDOW_MS), to };
}

function getFilters(query: Request["query"], scopeUserId?: string) {
  const { from, to } = getRange(query);
  const conditions = [gte(analyticsEventsTable.occurredAt, from), lte(analyticsEventsTable.occurredAt, to)];

  if (scopeUserId) conditions.push(eq(analyticsEventsTable.userId, scopeUserId));
  if (typeof query.eventName === "string" && EVENT_NAMES.has(query.eventName)) {
    conditions.push(eq(analyticsEventsTable.eventName, query.eventName));
  }
  if (query.platform === "web" || query.platform === "mobile") {
    conditions.push(eq(analyticsEventsTable.platform, query.platform));
  }

  return { from, to, where: and(...conditions) };
}

function hasExportAccess(req: Request) {
  const expected = process.env.ANALYTICS_EXPORT_TOKEN;
  const supplied = req.header("x-analytics-export-token");
  if (!expected || !supplied) return false;

  const expectedBuffer = Buffer.from(expected);
  const suppliedBuffer = Buffer.from(supplied);
  return expectedBuffer.length === suppliedBuffer.length &&
    timingSafeEqual(expectedBuffer, suppliedBuffer);
}

function requireExportAccess(req: Request, res: { status: (code: number) => { json: (body: unknown) => void } }) {
  if (!process.env.ANALYTICS_EXPORT_TOKEN) {
    res.status(503).json({ error: "Analytics export is not configured" });
    return false;
  }
  if (!hasExportAccess(req)) {
    res.status(403).json({ error: "Analytics export access denied" });
    return false;
  }
  return true;
}

router.post("/analytics/events", async (req, res) => {
  const parsed = CollectAnalyticsEventBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid analytics event", issues: parsed.error.issues });
    return;
  }

  const authUserId = getAuth(req).userId ?? null;
  const events = "events" in parsed.data ? parsed.data.events : [parsed.data];
  const now = Date.now();
  const validatedEvents: Array<{
    eventId: string;
    eventName: string;
    eventVersion: number;
    anonymousId: string;
    sessionId: string;
    platform: string;
    screen?: string;
    occurredAt: Date;
    properties: Record<string, string | number | boolean | null>;
  }> = [];

  for (const [index, event] of events.entries()) {
    if (event.screen && !isSafeAnalyticsScreen(event.screen)) {
      res.status(400).json({ error: `Event ${index} screen is not allowed` });
      return;
    }
    const properties = validateAnalyticsProperties(event.eventName, event.properties);
    if (!properties.valid) {
      res.status(400).json({ error: `Event ${index}: ${properties.error}` });
      return;
    }
    if (!authUserId && !PUBLIC_EVENT_NAMES.has(event.eventName)) {
      res.status(401).json({ error: `Authentication required for event ${index}` });
      return;
    }

    const occurredAt = event.occurredAt.getTime();
    if (occurredAt > now + MAX_FUTURE_SKEW_MS) {
      res.status(400).json({ error: `Event ${index} timestamp is too far in the future` });
      return;
    }
    if (occurredAt < now - MAX_EVENT_AGE_MS) {
      res.status(400).json({ error: `Event ${index} timestamp is too old` });
      return;
    }

    validatedEvents.push({ ...event, properties: properties.properties });
  }

  const { unique: uniqueEvents, duplicateCount: batchDuplicateCount } =
    deduplicateAnalyticsEvents(validatedEvents);

  const rateAllowed = authUserId
    ? reserveAnalyticsRateLimit(`user:${authUserId}`, uniqueEvents.length)
    : reserveAnalyticsRateLimit("public:all", uniqueEvents.length, MAX_PUBLIC_EVENTS_PER_MINUTE) &&
      reserveAnalyticsRateLimit(`public:${getClientAddress(req)}`, uniqueEvents.length);
  if (!rateAllowed) {
    res.status(429).json({ error: "Analytics event rate limit exceeded" });
    return;
  }

  try {
    const inserted = await Promise.all(
      uniqueEvents.map((event) =>
        db
          .insert(analyticsEventsTable)
          .values({
            eventId: event.eventId,
            userId: authUserId,
            anonymousId: event.anonymousId,
            sessionId: event.sessionId,
            eventName: event.eventName,
            eventVersion: event.eventVersion,
            platform: event.platform,
            screen: event.screen,
            occurredAt: event.occurredAt,
            properties: event.properties,
          })
          .onConflictDoNothing({ target: analyticsEventsTable.eventId })
          .returning({ id: analyticsEventsTable.id }),
      ),
    );

    const acceptedCount = inserted.filter((rows) => rows.length > 0).length;
    const duplicateCount = batchDuplicateCount + uniqueEvents.length - acceptedCount;
    res.status(202).json({
      accepted: true,
      duplicate: duplicateCount > 0,
      acceptedCount,
      duplicateCount,
    });
  } catch (error) {
    req.log.error({ error }, "POST /analytics/events error");
    res.status(500).json({ error: "Failed to store analytics event" });
  }
});

router.get("/analytics/summary", async (req, res) => {
  const requestedScope = req.query.scope === "product" ? "product" : "user";
  if (requestedScope === "product" && !requireExportAccess(req, res)) return;

  const userId = requestedScope === "user" ? (req as AuthedRequest).userId : undefined;
  const { from, to, where } = getFilters(req.query, userId);
  const limit = parseLimit(req.query.limit, 100, 100);

  try {
    const [totals] = await db
      .select({
        totalEvents: sql<number>`count(*)::int`,
        uniqueUsers: sql<number>`count(distinct ${analyticsEventsTable.userId})::int`,
        uniqueAnonymous: sql<number>`count(distinct ${analyticsEventsTable.anonymousId})::int`,
      })
      .from(analyticsEventsTable)
      .where(where);

    const byEvent = await db
      .select({
        eventName: analyticsEventsTable.eventName,
        count: sql<number>`count(*)::int`,
        uniqueUsers: sql<number>`count(distinct ${analyticsEventsTable.userId})::int`,
      })
      .from(analyticsEventsTable)
      .where(where)
      .groupBy(analyticsEventsTable.eventName)
      .orderBy(desc(sql`count(*)`))
      .limit(limit);

    const dayKey = sql<string>`to_char(date_trunc('day', ${analyticsEventsTable.occurredAt}), 'YYYY-MM-DD')`;
    const byDay = await db
      .select({
        date: dayKey,
        count: sql<number>`count(*)::int`,
        uniqueUsers: sql<number>`count(distinct ${analyticsEventsTable.userId})::int`,
      })
      .from(analyticsEventsTable)
      .where(where)
      .groupBy(dayKey)
      .orderBy(asc(dayKey))
      .limit(100);

    res.json({
      from: from.toISOString(),
      to: to.toISOString(),
      scope: requestedScope,
      totalEvents: totals?.totalEvents ?? 0,
      uniqueUsers: totals?.uniqueUsers ?? 0,
      uniqueAnonymous: totals?.uniqueAnonymous ?? 0,
      byEvent,
      byDay,
    });
  } catch (error) {
    req.log.error({ error }, "GET /analytics/summary error");
    res.status(500).json({ error: "Failed to aggregate analytics" });
  }
});

router.get("/analytics/export", async (req, res) => {
  if (!requireExportAccess(req, res)) return;

  const { where } = getFilters(req.query);
  const limit = parseLimit(req.query.limit, 10_000, 10_000);

  try {
    const rows = await db
      .select({
        eventId: analyticsEventsTable.eventId,
        userId: analyticsEventsTable.userId,
        anonymousId: analyticsEventsTable.anonymousId,
        sessionId: analyticsEventsTable.sessionId,
        eventName: analyticsEventsTable.eventName,
        eventVersion: analyticsEventsTable.eventVersion,
        platform: analyticsEventsTable.platform,
        screen: analyticsEventsTable.screen,
        occurredAt: analyticsEventsTable.occurredAt,
        receivedAt: analyticsEventsTable.receivedAt,
        properties: analyticsEventsTable.properties,
      })
      .from(analyticsEventsTable)
      .where(where)
      .orderBy(asc(analyticsEventsTable.occurredAt), asc(analyticsEventsTable.id))
      .limit(limit + 1);

    const truncated = rows.length > limit;
    const exportRows = (truncated ? rows.slice(0, limit) : rows).map((row) => ({
      ...row,
      occurredAt: row.occurredAt.toISOString(),
      receivedAt: row.receivedAt.toISOString(),
    }));

    res.json({ rows: exportRows, count: exportRows.length, truncated });
  } catch (error) {
    req.log.error({ error }, "GET /analytics/export error");
    res.status(500).json({ error: "Failed to export analytics" });
  }
});

export default router;