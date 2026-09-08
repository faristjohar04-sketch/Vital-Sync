import { describe, expect, it, vi } from "vitest";

const canonical = {
  id: 41, userId: "user-a", date: "2026-02-01", directive: "MAINTAIN",
  reason: "Your current plan is broadly in sync; keep the momentum steady today.",
  primaryPillar: "training", confidence: "HIGH_CONFIDENCE", snapshot: {},
};
const limit = vi.fn().mockResolvedValue([canonical]);
const where = vi.fn(() => ({ limit }));

vi.mock("@workspace/db", () => ({
  db: { select: vi.fn(() => ({ from: vi.fn(() => ({ where })) })) },
  directivesTable: { userId: "user_id", date: "date" },
  profileTable: { clerkId: "clerk_id", lastMissionDate: "last_mission_date" },
  analyticsEventsTable: { eventId: "event_id" },
}));
vi.mock("../../routes/alignment", () => ({
  utcProductDay: () => "2026-02-01",
  getAlignmentV2: vi.fn(),
}));

describe("daily directive service idempotency", () => {
  it("returns the existing user/day canonical record without recalculating", async () => {
    const { getOrCreateDailyDirective } = await import("../directives");
    const { getAlignmentV2 } = await import("../../routes/alignment");

    expect(await getOrCreateDailyDirective("user-a", "2026-02-01")).toBe(canonical);
    expect(await getOrCreateDailyDirective("user-a", "2026-02-01")).toBe(canonical);
    expect(limit).toHaveBeenCalledTimes(2);
    expect(getAlignmentV2).not.toHaveBeenCalled();
  });
});