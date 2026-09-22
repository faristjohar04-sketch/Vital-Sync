import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  db,
  tx,
  dailyRewardTable,
  profileTable,
  mockSql,
} = vi.hoisted(() => {
  const tx = {
    execute: vi.fn().mockResolvedValue(undefined),
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
  };
  const db = {
    transaction: vi.fn(async (callback: (transaction: typeof tx) => unknown) => callback(tx)),
  };
  const dailyRewardTable = {
    id: "daily_reward.id",
    userId: "daily_reward.user_id",
    loginDay: "daily_reward.login_day",
    loginStreak: "daily_reward.login_streak",
    lastClaimDate: "daily_reward.last_claim_date",
  };
  const profileTable = {
    id: "profile.id",
    clerkId: "profile.clerk_id",
    xp: "profile.xp",
  };
  const mockSql = vi.fn((strings: TemplateStringsArray, ...values: unknown[]) => ({ strings, values }));
  return { db, tx, dailyRewardTable, profileTable, mockSql };
});

vi.mock("@workspace/db", () => ({ db, dailyRewardTable, profileTable }));
vi.mock("drizzle-orm", () => ({
  eq: (column: unknown, value: unknown) => ({ column, value }),
  sql: mockSql,
}));

import dailyRewardRouter from "../daily-reward";

function routeHandler(method: "get" | "post") {
  const router = dailyRewardRouter as unknown as {
    stack: Array<{
      route?: {
        path: string;
        stack: Array<{ handle: (req: unknown, res: unknown) => Promise<void> }>;
        methods: Record<string, boolean>;
      };
    }>;
  };
  const layer = router.stack.find((entry) => entry.route?.path === "/daily-reward" && entry.route.methods[method]);
  if (!layer?.route) throw new Error(`Route not found: ${method.toUpperCase()} /daily-reward`);
  return layer.route.stack[0].handle;
}

function response() {
  return { json: vi.fn() };
}

function selectRows(rows: unknown[]) {
  const chain = {
    from: vi.fn(),
    where: vi.fn(),
    limit: vi.fn(),
    for: vi.fn(),
  };
  chain.from.mockReturnValue(chain);
  chain.where.mockReturnValue(chain);
  chain.limit.mockReturnValue(chain);
  chain.for.mockResolvedValue(rows);
  tx.select.mockReturnValueOnce(chain);
}

function insertRows(rows: unknown[]) {
  const chain = { values: vi.fn(), returning: vi.fn() };
  chain.values.mockReturnValue(chain);
  chain.returning.mockResolvedValue(rows);
  tx.insert.mockReturnValueOnce(chain);
}

function updateRows(result: unknown[] | Error) {
  const chain = { set: vi.fn(), where: vi.fn(), returning: vi.fn() };
  chain.set.mockReturnValue(chain);
  chain.where.mockReturnValue(chain);
  if (result instanceof Error) chain.returning.mockRejectedValue(result);
  else chain.returning.mockResolvedValue(result);
  tx.update.mockReturnValueOnce(chain);
}

beforeEach(() => {
  vi.clearAllMocks();
  tx.select.mockReset();
  tx.insert.mockReset();
  tx.update.mockReset();
  tx.execute.mockReset().mockResolvedValue(undefined);
  db.transaction.mockImplementation(async (callback: (transaction: typeof tx) => unknown) => callback(tx));
});

describe("daily reward transaction boundaries", () => {
  it("serializes GET first-row creation with a transaction advisory lock", async () => {
    selectRows([]);
    insertRows([{ id: 1, userId: "user-1", loginDay: 1, loginStreak: 1, lastClaimDate: null }]);
    const res = response();

    await routeHandler("get")({ userId: "user-1" }, res);

    expect(db.transaction).toHaveBeenCalledTimes(1);
    expect(tx.execute).toHaveBeenCalledTimes(1);
    expect(mockSql).toHaveBeenCalled();
    expect(tx.insert).toHaveBeenCalledWith(dailyRewardTable);
  });

  it("does not update reward or profile when the day was already claimed", async () => {
    const today = new Date().toISOString().split("T")[0];
    selectRows([{ id: 1, userId: "user-1", loginDay: 2, loginStreak: 2, lastClaimDate: today }]);
    const res = response();

    await routeHandler("post")({ userId: "user-1" }, res);

    expect(tx.update).not.toHaveBeenCalled();
    expect(tx.insert).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledTimes(1);
  });

  it("uses one transaction and SQL arithmetic for a successful claim", async () => {
    selectRows([{ id: 1, userId: "user-1", loginDay: 1, loginStreak: 1, lastClaimDate: null }]);
    updateRows([{ id: 1, loginDay: 1, loginStreak: 1 }]);
    selectRows([{ id: 2, clerkId: "user-1", xp: 10 }]);
    updateRows([{ id: 2, xp: 60 }]);
    const res = response();

    await routeHandler("post")({ userId: "user-1" }, res);

    expect(db.transaction).toHaveBeenCalledTimes(1);
    expect(tx.update).toHaveBeenCalledTimes(2);
    expect(mockSql).toHaveBeenCalled();
    expect((tx.update.mock.results[1].value as { set: ReturnType<typeof vi.fn> }).set).toHaveBeenCalledWith(
      expect.objectContaining({ xp: expect.objectContaining({ values: expect.arrayContaining([50]) }) }),
    );
    expect(res.json).toHaveBeenCalledTimes(1);
  });

  it("rejects before responding when the profile update fails", async () => {
    selectRows([{ id: 1, userId: "user-1", loginDay: 1, loginStreak: 1, lastClaimDate: null }]);
    updateRows([{ id: 1, loginDay: 1, loginStreak: 1 }]);
    selectRows([{ id: 2, clerkId: "user-1", xp: 10 }]);
    updateRows(new Error("profile update failed"));
    const res = response();

    await expect(routeHandler("post")({ userId: "user-1" }, res)).rejects.toThrow("profile update failed");
    expect(res.json).not.toHaveBeenCalled();
  });
});