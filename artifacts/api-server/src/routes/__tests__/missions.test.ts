import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { db, missionsTable, profileTable, getOrCreateProfile, seedBadgesIfEmpty, syncBadges } = vi.hoisted(() => ({
  db: { transaction: vi.fn() },
  missionsTable: { id: "mission.id", userId: "mission.userId", completed: "mission.completed" },
  profileTable: { id: "profile.id" },
  getOrCreateProfile: vi.fn(),
  seedBadgesIfEmpty: vi.fn(),
  syncBadges: vi.fn(),
}));

type Condition = { column: string; value: unknown };
vi.mock("@workspace/db", () => ({ db, missionsTable, profileTable, directivesTable: {} }));
vi.mock("drizzle-orm", () => ({
  eq: (column: string, value: unknown): Condition => ({ column, value }),
  and: (...conditions: Condition[]) => conditions,
  desc: vi.fn(),
}));
vi.mock("../profile", () => ({
  getOrCreateProfile,
  getLevelInfo: () => ({ level: 1 }),
  getIdentityInfo: () => ({ identityName: "Civilian" }),
  calcDisciplineScore: () => 0,
}));
vi.mock("../onboarding", () => ({ getOrCreateOnboarding: vi.fn() }));
vi.mock("../badges", () => ({ seedBadgesIfEmpty, syncBadges }));
vi.mock("../../services/directives", () => ({
  getOrCreateDailyDirective: vi.fn(),
  emitDirectiveLifecycleEvent: vi.fn(),
}));
vi.mock("../alignment", () => ({
  utcProductDay: (date = new Date()) => date.toISOString().slice(0, 10),
}));
vi.mock("../../lib/logger", () => ({ logger: { error: vi.fn() } }));

import missionsRouter from "../missions";

function completionHandler() {
  const router = missionsRouter as unknown as {
    stack: Array<{
      route?: {
        path: string;
        methods: Record<string, boolean>;
        stack: Array<{ handle: (req: unknown, res: unknown) => Promise<void> }>;
      };
    }>;
  };
  const route = router.stack.find((layer) =>
    layer.route?.path === "/missions/:missionId/complete" && layer.route.methods.post,
  )?.route;
  if (!route) throw new Error("Mission completion route not found");
  return route.stack[0].handle;
}

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => { resolve = done; });
  return { promise, resolve };
}

/**
 * A stateful DB double, not scripted winner/loser responses. Both transactions
 * must read the incomplete mission before proceeding. Only .for("update")
 * serializes profile reads, and updates evaluate the route's actual predicates
 * against shared persisted rows. This models the stale-read race under READ
 * COMMITTED; it does not replace a PostgreSQL integration test.
 */
function concurrentStore() {
  let mission = {
    id: 7, userId: "user-1", completed: false, xpReward: 75,
    date: "2026-10-04", directiveId: null,
  };
  let profile = {
    id: 3, clerkId: "user-1", xp: 120, completedMissions: 4,
    streak: 2, bestStreak: 2, longestStreak: 2,
    lastMissionDate: "2026-10-03", streakFreezeUsedAt: null,
  };
  const bothReadMission = deferred();
  const initialSnapshots: boolean[] = [];
  const lockModes: string[] = [];
  const missionClaims: Condition[][] = [];
  let profileWrites = 0;
  let lockTail = Promise.resolve();

  const matches = (table: unknown, conditions: Condition | Condition[]) =>
    (Array.isArray(conditions) ? conditions : [conditions]).every(({ column, value }) => {
      if (table === missionsTable) {
        if (column === missionsTable.id) return mission.id === value;
        if (column === missionsTable.userId) return mission.userId === value;
        if (column === missionsTable.completed) return mission.completed === value;
      }
      if (table === profileTable && column === profileTable.id) return profile.id === value;
      throw new Error(`Unsupported predicate: ${column}`);
    });

  db.transaction.mockImplementation(async (callback) => {
    let releaseLock: (() => void) | undefined;
    let readMission = false;
    const tx = {
      select: () => ({
        from: (table: unknown) => ({
          where: (conditions: Condition | Condition[]) => ({
            limit: () => {
              if (table === missionsTable) {
                const rows = matches(table, conditions) ? [{ ...mission }] : [];
                if (!readMission) {
                  readMission = true;
                  initialSnapshots.push(mission.completed);
                  if (initialSnapshots.length === 2) bothReadMission.resolve();
                  return bothReadMission.promise.then(() => rows);
                }
                return Promise.resolve(rows);
              }
              if (table !== profileTable) throw new Error("Unexpected select table");
              const rows = () => matches(table, conditions) ? [{ ...profile }] : [];
              return {
                // An unlocked read must remain unlocked so removing the route's
                // lock is detectable, rather than serialized by the mock itself.
                then: (resolve: (value: unknown) => unknown) => Promise.resolve(rows()).then(resolve),
                for: async (mode: string) => {
                  lockModes.push(mode);
                  if (mode !== "update") throw new Error(`Unexpected lock mode: ${mode}`);
                  const previous = lockTail;
                  const lock = deferred();
                  lockTail = lock.promise;
                  await previous;
                  releaseLock = lock.resolve;
                  return rows();
                },
              };
            },
          }),
        }),
      }),
      update: (table: unknown) => ({
        set: (values: Record<string, unknown>) => ({
          where: (conditions: Condition | Condition[]) => ({
            returning: async () => {
              if (table === missionsTable) {
                missionClaims.push(Array.isArray(conditions) ? conditions : [conditions]);
                if (!matches(table, conditions)) return [];
                mission = { ...mission, ...values };
                return [{ ...mission }];
              }
              if (table !== profileTable) throw new Error("Unexpected update table");
              if (!matches(table, conditions)) return [];
              profileWrites++;
              profile = { ...profile, ...values };
              return [{ ...profile }];
            },
          }),
        }),
      }),
    };
    try {
      return await callback(tx);
    } finally {
      releaseLock?.();
    }
  });
  getOrCreateProfile.mockImplementation(async () => ({ ...profile }));
  return {
    mission: () => ({ ...mission }),
    profile: () => ({ ...profile }),
    profileWrites: () => profileWrites,
    initialSnapshots, lockModes, missionClaims,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-10-04T12:00:00Z"));
  seedBadgesIfEmpty.mockResolvedValue(undefined);
  syncBadges.mockResolvedValue([]);
});

afterEach(() => vi.useRealTimers());

describe("concurrent mission completion", () => {
  it("awards XP, completion totals, and streak only once for two overlapping requests", async () => {
    const store = concurrentStore();
    const handler = completionHandler();
    const req = { userId: "user-1", params: { missionId: "7" } };
    const responses = [
      { json: vi.fn(), status: vi.fn().mockReturnThis() },
      { json: vi.fn(), status: vi.fn().mockReturnThis() },
    ];

    await Promise.all(responses.map((res) => handler(req, res)));

    // Prove overlap: neither request saw a mission already completed at entry.
    expect(store.initialSnapshots).toEqual([false, false]);
    expect(db.transaction).toHaveBeenCalledTimes(2);
    expect(getOrCreateProfile).toHaveBeenNthCalledWith(1, "user-1");
    expect(getOrCreateProfile).toHaveBeenNthCalledWith(2, "user-1");
    expect(store.lockModes).toEqual(["update", "update"]);
    expect(store.missionClaims).toEqual([
      [
        { column: missionsTable.id, value: 7 },
        { column: missionsTable.userId, value: "user-1" },
        { column: missionsTable.completed, value: false },
      ],
      [
        { column: missionsTable.id, value: 7 },
        { column: missionsTable.userId, value: "user-1" },
        { column: missionsTable.completed, value: false },
      ],
    ]);
    for (const res of responses) {
      expect(res.status).not.toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledTimes(1);
    }
    const results = responses.map((res) => res.json.mock.calls[0][0]);
    expect(results.map((result) => result.xpEarned).sort((a, b) => a - b)).toEqual([0, 75]);
    for (const result of results) {
      expect(result).toMatchObject({
        mission: { id: 7, completed: true },
        newXp: 195, newStreak: 3, streakRecovered: false,
      });
    }
    expect(results.find((result) => result.xpEarned === 0)).toMatchObject({
      leveledUp: false, promoted: false, newIdentity: null, earnedBadges: [],
    });
    expect(store.profileWrites()).toBe(1);
    expect(store.profile()).toMatchObject({
      xp: 195, completedMissions: 5, streak: 3,
      bestStreak: 3, longestStreak: 3, lastMissionDate: "2026-10-04",
    });
    expect(store.mission()).toMatchObject({ id: 7, completed: true });
    expect(seedBadgesIfEmpty).toHaveBeenCalledTimes(1);
    expect(syncBadges).toHaveBeenCalledTimes(1);
  });
});