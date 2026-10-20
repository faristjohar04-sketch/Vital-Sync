import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import { createServer, type Server } from "node:http";
import { and, eq } from "drizzle-orm";

// Only the external Clerk verification boundary is doubled. The production
// requireAuth middleware still rejects missing/invalid credentials and derives
// identity; HTTP callers cannot choose a userId in the request body or query.
vi.mock("@clerk/express", () => ({
  getAuth: (req: express.Request) => ({
    userId: ({
      "Bearer token-a": "race-user-a",
      "Bearer token-b": "race-user-b",
    } as Record<string, string>)[req.headers.authorization ?? ""] ?? null,
  }),
}));
vi.mock("@workspace/db", async () => {
  const schema = await import("@workspace/db/schema");
  const { testDb } = await import("./helpers/concurrent-db");
  return { ...schema, db: testDb };
});

import {
  analyticsEventsTable, directivesTable, missionsTable, onboardingTable, profileTable,
} from "@workspace/db";
import { requireAuth } from "../../middlewares/requireAuth";
import directivesRouter from "../../routes/directives";
import missionsRouter from "../../routes/missions";
import {
  createTestSchema, destroyTestSchema, holdWrites, testDb, waitForBlockedQueries,
} from "./helpers/concurrent-db";

const DAY = "2026-02-10";
const USERS = ["race-user-a", "race-user-b"];
const TOKENS = ["token-a", "token-b"];
const CONCURRENCY = 8;
type Mission = typeof missionsTable.$inferSelect;
type TodayDirective = typeof directivesTable.$inferSelect & { mission: Mission };
type Completion = { xpEarned: number; newXp: number; newStreak: number; mission: Mission };
let server: Server | undefined;
let baseUrl: string;

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(`${DAY}T12:00:00Z`));
  await createTestSchema();
  // Existing users, but no Directive or Mission for either. First-account
  // provisioning is separate from the daily-plan race exercised here.
  await testDb.insert(profileTable).values(USERS.map((clerkId) => ({
    clerkId, xp: 125, streak: 3, bestStreak: 3, longestStreak: 3,
    completedMissions: 4, lastMissionDate: "2026-02-09",
  })));
  await testDb.insert(onboardingTable).values(USERS.map((userId) => ({ userId })));

  const app = express();
  app.use(express.json());
  app.use("/api", requireAuth, directivesRouter, missionsRouter);
  server = createServer(app);
  await new Promise<void>((resolve, reject) => {
    server!.once("error", reject);
    server!.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Missing test HTTP port");
  baseUrl = `http://127.0.0.1:${address.port}/api`;
}, 30_000);

beforeEach(async () => {
  await testDb.delete(analyticsEventsTable);
  await testDb.delete(missionsTable);
  await testDb.delete(directivesTable);
});

afterAll(async () => {
  try {
    if (server?.listening) {
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) => {
        server!.close((error) => error ? reject(error) : resolve());
      });
    }
  } finally {
    vi.useRealTimers();
    await destroyTestSchema();
  }
});

async function request<T>(path: string, token?: string, method = "GET"): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  const body = await response.json();
  expect(response.status, JSON.stringify(body)).toBe(200);
  return body as T;
}

async function raceTodayRequests(tokens: string[]) {
  const releaseDirectives = await holdWrites("directives");
  const releaseMissions = await holdWrites("missions");
  const pending = Promise.all(tokens.map((token, index) => index % 2
    ? request<Mission>("/missions/today", token).then((mission) => ({ mission }))
    : request<TodayDirective>("/directives/today", token)));
  // Attach a rejection handler immediately so setup failures cannot leave an
  // unhandled request rejection while locks are being released.
  void pending.catch(() => {});
  try {
    await waitForBlockedQueries('insert into "directives"%', tokens.length);
    await releaseDirectives();
    await waitForBlockedQueries('insert into "missions"%', tokens.length);
    await releaseMissions();
    return await pending;
  } finally {
    await releaseDirectives();
    await releaseMissions();
    await Promise.allSettled([pending]);
  }
}

async function assertCanonicalPlan(userId: string) {
  const directives = await testDb.select().from(directivesTable)
    .where(and(eq(directivesTable.userId, userId), eq(directivesTable.date, DAY)));
  const missions = await testDb.select().from(missionsTable)
    .where(and(eq(missionsTable.userId, userId), eq(missionsTable.date, DAY)));
  expect(directives).toHaveLength(1);
  expect(missions).toHaveLength(1);
  expect(missions[0]).toMatchObject({
    userId, date: DAY, directiveId: directives[0].id, isPrimary: true,
  });
  expect(directives[0].primaryMissionId).toBe(missions[0].id);
  const events = await testDb.select().from(analyticsEventsTable)
    .where(eq(analyticsEventsTable.userId, userId));
  expect(events.filter((event) => event.eventName === "directive_generated")).toHaveLength(1);
  expect(events.filter((event) => event.eventName === "directive_primary_mission_assigned")).toHaveLength(1);
  return { directive: directives[0], mission: missions[0] };
}

describe.sequential("daily plans under real PostgreSQL contention", () => {
  it("rejects unauthenticated Today and completion requests before writing", async () => {
    for (const [path, method] of [
      ["/directives/today", "GET"], ["/missions/today", "GET"],
      ["/missions/1/complete", "POST"],
    ]) {
      const response = await fetch(`${baseUrl}${path}`, {
        method, headers: { Authorization: "Bearer invalid", "X-User-Id": USERS[0] },
      });
      expect(response.status).toBe(401);
    }
    expect(await testDb.select().from(directivesTable)).toHaveLength(0);
    expect(await testDb.select().from(missionsTable)).toHaveLength(0);
  });

  it("converges concurrent Today requests on one linked Directive and primary Mission", async () => {
    const responses = await raceTodayRequests(Array(CONCURRENCY).fill(TOKENS[0]));
    const { directive, mission } = await assertCanonicalPlan(USERS[0]);
    responses.forEach((body, index) => {
      expect(body.mission).toMatchObject({
        id: mission.id, userId: USERS[0], directiveId: directive.id, isPrimary: true,
      });
      if (index % 2 === 0) {
        expect(body).toMatchObject({ id: directive.id, primaryMissionId: mission.id });
      }
    });
  }, 30_000);

  it("keeps two users' simultaneous cold-day requests isolated", async () => {
    const tokens = Array.from({ length: CONCURRENCY }, (_, index) =>
      TOKENS[Math.floor(index / 2) % 2]);
    const responses = await raceTodayRequests(tokens);
    const plans = await Promise.all(USERS.map(assertCanonicalPlan));
    expect(plans[0].directive.id).not.toBe(plans[1].directive.id);
    expect(plans[0].mission.id).not.toBe(plans[1].mission.id);
    responses.forEach((body, index) => {
      const owner = TOKENS.indexOf(tokens[index]);
      const plan = plans[owner];
      expect(body.mission).toMatchObject({
        id: plan.mission.id, userId: USERS[owner], directiveId: plan.directive.id,
      });
    });
    for (let owner = 0; owner < USERS.length; owner++) {
      const body = await request<TodayDirective>(`/directives/today?userId=${USERS[1 - owner]}`, TOKENS[owner]);
      expect(body.id).toBe(plans[owner].directive.id);
      expect(body.mission.id).toBe(plans[owner].mission.id);
    }
  }, 30_000);

  it("awards XP, streak and completion analytics once despite concurrent and later retries", async () => {
    await Promise.all(TOKENS.map((token) => request<TodayDirective>("/directives/today", token)));
    const { directive, mission } = await assertCanonicalPlan(USERS[0]);
    const denied = await fetch(`${baseUrl}/missions/${mission.id}/complete`, {
      method: "POST", headers: { Authorization: `Bearer ${TOKENS[1]}` },
    });
    expect(denied.status).toBe(404);

    const releaseProfile = await holdWrites("profile");
    const pending = Promise.all(Array.from({ length: CONCURRENCY }, () =>
      request<Completion>(`/missions/${mission.id}/complete`, TOKENS[0], "POST")));
    void pending.catch(() => {});
    let responses: Awaited<typeof pending>;
    try {
      await waitForBlockedQueries('select %from "profile"%for update%', CONCURRENCY);
      await releaseProfile();
      responses = await pending;
    } finally {
      await releaseProfile();
      await Promise.allSettled([pending]);
    }
    expect(responses.filter((body) => body.xpEarned > 0)).toHaveLength(1);
    expect(responses.reduce((total, body) => total + body.xpEarned, 0)).toBe(mission.xpReward);
    for (const body of responses) {
      expect(body).toMatchObject({
        newXp: 125 + mission.xpReward, newStreak: 4,
        mission: { id: mission.id, completed: true },
      });
    }
    for (let retry = 0; retry < 3; retry++) {
      expect(await request<Completion>(`/missions/${mission.id}/complete`, TOKENS[0], "POST"))
        .toMatchObject({ xpEarned: 0, newXp: 125 + mission.xpReward, newStreak: 4 });
    }
    const profiles = await testDb.select().from(profileTable);
    expect(profiles.find((profile) => profile.clerkId === USERS[0])).toMatchObject({
      xp: 125 + mission.xpReward, streak: 4, bestStreak: 4, longestStreak: 4,
      completedMissions: 5, lastMissionDate: DAY,
    });
    expect(profiles.find((profile) => profile.clerkId === USERS[1])).toMatchObject({
      xp: 125, streak: 3, completedMissions: 4, lastMissionDate: "2026-02-09",
    });
    const events = await testDb.select().from(analyticsEventsTable)
      .where(eq(analyticsEventsTable.eventName, "directive_primary_mission_completed"));
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      userId: USERS[0], eventId: `directive:${directive.id}:directive_primary_mission_completed`,
    });
    expect((await assertCanonicalPlan(USERS[0])).mission.completed).toBe(true);
  }, 30_000);
});
