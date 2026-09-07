import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockSendPushToUser,
  mockSendExpoPushToUser,
  mockDbSelect,
  mockDbUpdate,
} = vi.hoisted(() => ({
  mockSendPushToUser: vi.fn().mockResolvedValue(undefined),
  mockSendExpoPushToUser: vi.fn().mockResolvedValue(undefined),
  mockDbSelect: vi.fn(),
  mockDbUpdate: vi.fn(),
}));

vi.mock("../../routes/push", () => ({
  pushEnabled: true,
  sendPushToUser: (...args: unknown[]) => mockSendPushToUser(...args),
  sendExpoPushToUser: (...args: unknown[]) => mockSendExpoPushToUser(...args),
}));

vi.mock("@workspace/db", () => ({
  db: {
    select: (...args: unknown[]) => mockDbSelect(...args),
    update: (...args: unknown[]) => mockDbUpdate(...args),
  },
  missionsTable: {
    userId: "missions.userId",
    date: "missions.date",
  },
  profileTable: {
    id: "profile.id",
    clerkId: "profile.clerkId",
    firstBreakWarnSentStreak: "profile.firstBreakWarnSentStreak",
  },
}));

vi.mock("drizzle-orm", () => ({
  and: vi.fn((...conditions: unknown[]) => ({ and: conditions })),
  eq: vi.fn((column: unknown, value: unknown) => ({ eq: [column, value] })),
  isNotNull: vi.fn((column: unknown) => ({ isNotNull: column })),
  isNull: vi.fn((column: unknown) => ({ isNull: column })),
  lt: vi.fn((column: unknown, value: unknown) => ({ lt: [column, value] })),
  or: vi.fn((...conditions: unknown[]) => ({ or: conditions })),
}));

vi.mock("../logger", () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  checkAndSendFirstBreakWarning,
  _resetFirstBreakStateForTest,
  _runReminderSchedulerTickForTest,
} from "../reminderScheduler";

const TODAY = "2026-08-12";
const USER_ID = "user-multi-day-streak";

function makeProfile(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    clerkId: USER_ID,
    streak: 7,
    firstBreakWarnSentStreak: null,
    ...overrides,
  };
}

function makeProfilesSelectChain(
  rowsOrPromise:
    | Array<ReturnType<typeof makeProfile>>
    | Promise<Array<ReturnType<typeof makeProfile>>>,
) {
  return {
    from: vi.fn().mockReturnValue({
      where: vi.fn().mockReturnValue(rowsOrPromise),
    }),
  };
}

function makeMissionSelectChain(rows: Array<{ date: string; completed: boolean }>) {
  const chain: Record<string, unknown> = {};
  chain.from = () => chain;
  chain.where = () => chain;
  chain.limit = () => Promise.resolve(rows);
  return chain;
}

function queueSchedulerData(
  profiles: Array<ReturnType<typeof makeProfile>>,
  missionRows: Array<Array<{ date: string; completed: boolean }>>,
) {
  mockDbSelect.mockReturnValueOnce(makeProfilesSelectChain(profiles));
  for (const rows of missionRows) {
    mockDbSelect.mockReturnValueOnce(makeMissionSelectChain(rows));
  }
}

function setupClaimChain(results: Array<Array<{ id: number }>> = [[{ id: 1 }]]) {
  const returning = vi.fn();
  for (const result of results) returning.mockResolvedValueOnce(result);
  const where = vi.fn().mockReturnValue({ returning });
  const set = vi.fn().mockReturnValue({ where });
  mockDbUpdate.mockReturnValue({ set });
  return { set, where, returning };
}

beforeEach(() => {
  vi.clearAllMocks();
  _resetFirstBreakStateForTest();
  setupClaimChain();
});

describe("checkAndSendFirstBreakWarning", () => {
  it("enters the first-break warning path on the scheduler's 8pm tick", async () => {
    queueSchedulerData(
      [makeProfile()],
      [[{ date: TODAY, completed: false }]],
    );

    await _runReminderSchedulerTickForTest(new Date(2026, 7, 12, 20, 0, 0));

    expect(mockSendExpoPushToUser).toHaveBeenCalledOnce();
    expect(mockSendExpoPushToUser).toHaveBeenCalledWith(
      USER_ID,
      expect.objectContaining({ title: "7-day streak at risk" }),
    );
  });

  it("sends the exact 8pm warning only to the eligible user's web and Expo destinations", async () => {
    queueSchedulerData(
      [makeProfile()],
      [[{ date: TODAY, completed: false }]],
    );

    await checkAndSendFirstBreakWarning(TODAY);

    expect(mockSendPushToUser).toHaveBeenCalledOnce();
    expect(mockSendPushToUser).toHaveBeenCalledWith(USER_ID, {
      title: "7-day streak at risk",
      body: "You've never broken your 7-day streak — don't let tonight be the first.",
      tag: "first-break-warning",
    });
    expect(mockSendExpoPushToUser).toHaveBeenCalledOnce();
    expect(mockSendExpoPushToUser).toHaveBeenCalledWith(USER_ID, {
      title: "7-day streak at risk",
      body: "You've never broken your 7-day streak — don't let tonight be the first.",
    });
  });

  it("does not notify another user whose streak is below the threshold", async () => {
    const eligibleUser = makeProfile();
    const ineligibleUser = makeProfile({
      id: 2,
      clerkId: "user-short-streak",
      streak: 3,
    });
    queueSchedulerData(
      [eligibleUser, ineligibleUser],
      [[{ date: TODAY, completed: false }]],
    );

    await checkAndSendFirstBreakWarning(TODAY);

    expect(mockSendExpoPushToUser).toHaveBeenCalledOnce();
    expect(mockSendExpoPushToUser).toHaveBeenCalledWith(
      USER_ID,
      expect.any(Object),
    );
    expect(mockSendExpoPushToUser).not.toHaveBeenCalledWith(
      "user-short-streak",
      expect.any(Object),
    );
  });

  it("does not send when today's user-owned mission is already completed", async () => {
    queueSchedulerData(
      [makeProfile()],
      [[{ date: TODAY, completed: true }]],
    );

    await checkAndSendFirstBreakWarning(TODAY);

    expect(mockSendPushToUser).not.toHaveBeenCalled();
    expect(mockSendExpoPushToUser).not.toHaveBeenCalled();
    expect(mockDbUpdate).not.toHaveBeenCalled();
  });

  it("does not send when the profile has already been warned at this streak", async () => {
    queueSchedulerData(
      [makeProfile({ firstBreakWarnSentStreak: 7 })],
      [],
    );

    await checkAndSendFirstBreakWarning(TODAY);

    expect(mockSendExpoPushToUser).not.toHaveBeenCalled();
    expect(mockDbUpdate).not.toHaveBeenCalled();
  });

  it("does not send when another API instance already claimed the warning", async () => {
    queueSchedulerData(
      [makeProfile()],
      [[{ date: TODAY, completed: false }]],
    );
    setupClaimChain([[]]);

    await checkAndSendFirstBreakWarning(TODAY);

    expect(mockSendPushToUser).not.toHaveBeenCalled();
    expect(mockSendExpoPushToUser).not.toHaveBeenCalled();
  });

  it("drops an overlapping scheduler tick while the first tick is in flight", async () => {
    let resolveProfiles!: (
      profiles: Array<ReturnType<typeof makeProfile>>,
    ) => void;
    const profilesPromise = new Promise<Array<ReturnType<typeof makeProfile>>>(
      (resolve) => {
        resolveProfiles = resolve;
      },
    );
    mockDbSelect
      .mockReturnValueOnce(makeProfilesSelectChain(profilesPromise))
      .mockReturnValueOnce(
        makeMissionSelectChain([{ date: TODAY, completed: false }]),
      );

    const first = checkAndSendFirstBreakWarning(TODAY);
    const second = checkAndSendFirstBreakWarning(TODAY);
    resolveProfiles([makeProfile()]);
    await Promise.all([first, second]);

    expect(mockSendExpoPushToUser).toHaveBeenCalledOnce();
  });

  it("claims the user's current streak before dispatching the warning", async () => {
    queueSchedulerData(
      [makeProfile()],
      [[{ date: TODAY, completed: false }]],
    );
    const { set } = setupClaimChain();

    await checkAndSendFirstBreakWarning(TODAY);

    expect(set).toHaveBeenCalledWith({ firstBreakWarnSentStreak: 7 });
    expect(set.mock.invocationCallOrder[0]).toBeLessThan(
      mockSendExpoPushToUser.mock.invocationCallOrder[0],
    );
  });
});