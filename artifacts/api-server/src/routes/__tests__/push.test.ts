import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockDbSelect, mockDbDelete, mockEq, expoPushTokensTable } = vi.hoisted(() => ({
  mockDbSelect: vi.fn(),
  mockDbDelete: vi.fn(),
  mockEq: vi.fn((column: unknown, value: unknown) => ({ column, value })),
  expoPushTokensTable: { token: "token", userId: "userId" },
}));

vi.mock("@workspace/db", () => ({
  db: {
    select: (...args: unknown[]) => mockDbSelect(...args),
    delete: (...args: unknown[]) => mockDbDelete(...args),
  },
  expoPushTokensTable,
}));

vi.mock("drizzle-orm", () => ({
  eq: (column: unknown, value: unknown) => mockEq(column, value),
}));

import { sendExpoPushToAll, sendExpoPushToUser } from "../push";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

function setupDatabaseRows(rows: Array<{ id: number; token: string }>) {
  mockDbSelect.mockReturnValue({
    from: vi.fn().mockResolvedValue(rows),
  });

  const where = vi.fn().mockResolvedValue(undefined);
  mockDbDelete.mockReturnValue({ where });
  return where;
}

function setupUserDatabaseRows(rows: Array<{ id: number; token: string; userId: string }>) {
  const where = vi.fn().mockResolvedValue(rows);
  mockDbSelect.mockReturnValue({
    from: vi.fn().mockReturnValue({ where }),
  });
  return where;
}

function mockExpoResponse(data: unknown) {
  return {
    ok: true,
    status: 200,
    json: vi.fn().mockResolvedValue({ data }),
    text: vi.fn().mockResolvedValue(""),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("sendExpoPushToAll", () => {
  it("POSTs a valid Expo batch for every registered mobile token", async () => {
    const token = "ExponentPushToken[multi-day-streak-device]";
    setupDatabaseRows([{ id: 1, token }]);
    const fetchMock = vi.fn().mockResolvedValue(mockExpoResponse([{ status: "ok" }]));
    vi.stubGlobal("fetch", fetchMock);

    await sendExpoPushToAll({
      title: "7-day streak at risk",
      body: "You've never broken your 7-day streak — don't let tonight be the first.",
    });

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, request] = fetchMock.mock.calls[0] as [
      string,
      { method: string; headers: Record<string, string>; body: string },
    ];
    expect(url).toBe(EXPO_PUSH_URL);
    expect(request.method).toBe("POST");
    expect(request.headers).toEqual(
      expect.objectContaining({
        "Content-Type": "application/json",
        Accept: "application/json",
      }),
    );
    expect(JSON.parse(request.body)).toEqual([
      {
        to: token,
        title: "7-day streak at risk",
        body: "You've never broken your 7-day streak — don't let tonight be the first.",
        sound: "default",
      },
    ]);
  });

  it("removes a token when Expo reports DeviceNotRegistered", async () => {
    const staleToken = "ExponentPushToken[stale-device]";
    const activeToken = "ExponentPushToken[active-device]";
    const where = setupDatabaseRows([
      { id: 1, token: staleToken },
      { id: 2, token: activeToken },
    ]);
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        mockExpoResponse([
          { status: "error", details: { error: "DeviceNotRegistered" } },
          { status: "ok" },
        ]),
      );
    vi.stubGlobal("fetch", fetchMock);

    await sendExpoPushToAll({ title: "Streak warning", body: "Complete your mission tonight." });

    expect(mockDbDelete).toHaveBeenCalledOnce();
    expect(mockEq).toHaveBeenCalledWith(expoPushTokensTable.token, staleToken);
    expect(where).toHaveBeenCalledOnce();
    expect(where).toHaveBeenCalledWith({
      column: expoPushTokensTable.token,
      value: staleToken,
    });
  });

  it("queries and sends only tokens owned by the requested user", async () => {
    const userId = "user-multi-day-streak";
    const token = "ExponentPushToken[owned-device]";
    const where = setupUserDatabaseRows([{ id: 1, token, userId }]);
    const fetchMock = vi.fn().mockResolvedValue(mockExpoResponse([{ status: "ok" }]));
    vi.stubGlobal("fetch", fetchMock);

    await sendExpoPushToUser(userId, {
      title: "7-day streak at risk",
      body: "Complete your mission tonight.",
    });

    expect(mockEq).toHaveBeenCalledWith(expoPushTokensTable.userId, userId);
    expect(where).toHaveBeenCalledWith({
      column: expoPushTokensTable.userId,
      value: userId,
    });
    const [, request] = fetchMock.mock.calls[0] as [
      string,
      { body: string },
    ];
    expect(JSON.parse(request.body)).toEqual([
      {
        to: token,
        title: "7-day streak at risk",
        body: "Complete your mission tonight.",
        sound: "default",
      },
    ]);
  });
});