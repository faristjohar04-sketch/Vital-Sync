import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mocks must be hoisted above imports ──────────────────────────────────────
// All paths are relative to THIS test file (src/lib/__tests__/), not to
// reminderScheduler.ts (src/lib/). So "../routes/push" from the source
// becomes "../../routes/push" from here.

const mockSendPushToAll = vi.fn().mockResolvedValue(undefined);
let mockPushEnabled = true;

vi.mock("../../routes/push", () => ({
  get pushEnabled() {
    return mockPushEnabled;
  },
  sendPushToAll: (...args: unknown[]) => mockSendPushToAll(...args),
}));

const mockGetOrCreateProfile = vi.fn();
vi.mock("../../routes/profile", () => ({
  getOrCreateProfile: (...args: unknown[]) => mockGetOrCreateProfile(...args),
}));

// Chainable query builder that resolves to configurable rows.
function makeSelectChain(rows: unknown[]) {
  const chain: Record<string, unknown> = {};
  chain["from"] = () => chain;
  chain["where"] = () => chain;
  chain["limit"] = () => Promise.resolve(rows);
  return chain;
}

const mockDbSelect = vi.fn();
const mockDbUpdate = vi.fn();

vi.mock("@workspace/db", () => ({
  db: {
    select: (...args: unknown[]) => mockDbSelect(...args),
    update: (...args: unknown[]) => mockDbUpdate(...args),
  },
  missionsTable: {},
  profileTable: {},
}));

vi.mock("drizzle-orm", () => ({
  eq: vi.fn(),
}));

vi.mock("../logger", () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

// ── Import the module under test AFTER mocks are registered ──────────────────

import {
  checkAndSendFirstBreakWarning,
  _resetFirstBreakStateForTest,
} from "../reminderScheduler";

// ── Helpers ───────────────────────────────────────────────────────────────────

const TODAY = "2026-08-12";

function makeProfile(overrides: Record<string, unknown> = {}) {
  return { id: 1, streak: 7, firstBreakWarnSentStreak: null, ...overrides };
}

function setupUpdateChain() {
  const whereStub = vi.fn().mockResolvedValue(undefined);
  const setStub = vi.fn().mockReturnValue({ where: whereStub });
  mockDbUpdate.mockReturnValue({ set: setStub });
  return { setStub, whereStub };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

beforeEach(() => {
  vi.clearAllMocks();
  _resetFirstBreakStateForTest();
  mockPushEnabled = true;
  setupUpdateChain();
});

describe("checkAndSendFirstBreakWarning", () => {
  describe("double-send prevention", () => {
    it("sends the push on the first tick with streak=7 and an incomplete mission", async () => {
      mockGetOrCreateProfile.mockResolvedValue(makeProfile());
      mockDbSelect.mockReturnValue(makeSelectChain([{ date: TODAY, completed: false }]));

      await checkAndSendFirstBreakWarning(TODAY);

      expect(mockSendPushToAll).toHaveBeenCalledOnce();
      expect(mockSendPushToAll).toHaveBeenCalledWith(
        expect.objectContaining({
          title: expect.stringContaining("7"),
          body: expect.stringContaining("7"),
          tag: "first-break-warning",
        }),
      );
    });

    it("does NOT send a second push on a second tick for the same day and streak", async () => {
      mockGetOrCreateProfile.mockResolvedValue(makeProfile());
      mockDbSelect.mockReturnValue(makeSelectChain([{ date: TODAY, completed: false }]));

      // First tick — push sent
      await checkAndSendFirstBreakWarning(TODAY);
      // Second tick — same day, should be suppressed by in-memory guard
      await checkAndSendFirstBreakWarning(TODAY);

      expect(mockSendPushToAll).toHaveBeenCalledOnce();
    });

    it("sends exactly one push when two invocations race (slow DB overlapping next tick)", async () => {
      // Hold the profile promise so both calls enter concurrently before either resolves
      let resolveProfile!: (v: unknown) => void;
      const profilePromise = new Promise((resolve) => {
        resolveProfile = resolve;
      });
      mockGetOrCreateProfile.mockReturnValue(profilePromise);
      mockDbSelect.mockReturnValue(makeSelectChain([{ date: TODAY, completed: false }]));

      // Launch both without awaiting — they interleave in the same microtask queue
      const p1 = checkAndSendFirstBreakWarning(TODAY);
      const p2 = checkAndSendFirstBreakWarning(TODAY);

      // Unblock the profile fetch; only the first invocation should proceed
      resolveProfile(makeProfile());

      await Promise.all([p1, p2]);

      // Exactly one push, not two
      expect(mockSendPushToAll).toHaveBeenCalledOnce();
    });

    it("does NOT send when firstBreakWarnSentStreak already matches the current streak (server restart case)", async () => {
      // DB recorded the send already; in-memory flag was cleared on restart
      mockGetOrCreateProfile.mockResolvedValue(
        makeProfile({ firstBreakWarnSentStreak: 7 }),
      );
      mockDbSelect.mockReturnValue(makeSelectChain([{ date: TODAY, completed: false }]));

      await checkAndSendFirstBreakWarning(TODAY);

      expect(mockSendPushToAll).not.toHaveBeenCalled();
    });
  });

  describe("mission-completion suppression", () => {
    it("does NOT send when today's mission is already completed", async () => {
      mockGetOrCreateProfile.mockResolvedValue(makeProfile());
      mockDbSelect.mockReturnValue(makeSelectChain([{ date: TODAY, completed: true }]));

      await checkAndSendFirstBreakWarning(TODAY);

      expect(mockSendPushToAll).not.toHaveBeenCalled();
    });

    it("suppresses the second tick regardless of mission state", async () => {
      // First tick: incomplete mission → push sent
      mockGetOrCreateProfile.mockResolvedValue(makeProfile());
      mockDbSelect.mockReturnValue(makeSelectChain([{ date: TODAY, completed: false }]));
      await checkAndSendFirstBreakWarning(TODAY);

      // Second tick: now mission is completed, but day already guarded
      vi.clearAllMocks();
      setupUpdateChain();
      mockGetOrCreateProfile.mockResolvedValue(makeProfile());
      mockDbSelect.mockReturnValue(makeSelectChain([{ date: TODAY, completed: true }]));
      await checkAndSendFirstBreakWarning(TODAY);

      expect(mockSendPushToAll).not.toHaveBeenCalled();
    });
  });

  describe("streak threshold guard", () => {
    it("does NOT send for streaks of 3 or fewer days", async () => {
      mockGetOrCreateProfile.mockResolvedValue(makeProfile({ streak: 3 }));
      mockDbSelect.mockReturnValue(makeSelectChain([{ date: TODAY, completed: false }]));

      await checkAndSendFirstBreakWarning(TODAY);

      expect(mockSendPushToAll).not.toHaveBeenCalled();
    });

    it("DOES send for a streak of exactly 4 days", async () => {
      mockGetOrCreateProfile.mockResolvedValue(makeProfile({ streak: 4 }));
      mockDbSelect.mockReturnValue(makeSelectChain([{ date: TODAY, completed: false }]));

      await checkAndSendFirstBreakWarning(TODAY);

      expect(mockSendPushToAll).toHaveBeenCalledOnce();
    });
  });

  describe("push disabled", () => {
    it("does nothing when pushEnabled is false", async () => {
      mockPushEnabled = false;
      mockGetOrCreateProfile.mockResolvedValue(makeProfile());
      mockDbSelect.mockReturnValue(makeSelectChain([{ date: TODAY, completed: false }]));

      await checkAndSendFirstBreakWarning(TODAY);

      expect(mockSendPushToAll).not.toHaveBeenCalled();
      expect(mockGetOrCreateProfile).not.toHaveBeenCalled();
    });
  });

  describe("DB state persistence", () => {
    it("writes firstBreakWarnSentStreak to the profile before sending the push", async () => {
      mockGetOrCreateProfile.mockResolvedValue(makeProfile());
      mockDbSelect.mockReturnValue(makeSelectChain([{ date: TODAY, completed: false }]));
      const { setStub } = setupUpdateChain();

      await checkAndSendFirstBreakWarning(TODAY);

      expect(mockDbUpdate).toHaveBeenCalledOnce();
      expect(setStub).toHaveBeenCalledWith({ firstBreakWarnSentStreak: 7 });
    });
  });
});
