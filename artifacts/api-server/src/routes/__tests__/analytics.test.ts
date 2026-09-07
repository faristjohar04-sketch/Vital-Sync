import { describe, expect, it } from "vitest";
import {
  deduplicateAnalyticsEvents,
  isSafeAnalyticsScreen,
  validateAnalyticsProperties,
} from "../analytics";

describe("analytics event policy", () => {
  it("accepts only allowlisted scalar properties for an event", () => {
    expect(
      validateAnalyticsProperties("mission_completed", { xpEarned: 50, streak: 7 }),
    ).toEqual({
      valid: true,
      properties: { xpEarned: 50, streak: 7 },
    });

    expect(
      validateAnalyticsProperties("mission_completed", { missionTitle: "private text" }),
    ).toEqual({
      valid: false,
      error: "property missionTitle is not allowed for this event",
    });

    expect(
      validateAnalyticsProperties("onboarding_completed", { goal: "Taylor Smith" }),
    ).toEqual({
      valid: false,
      error: "property goal must be a safe analytics category",
    });
  });

  it("removes duplicate client event IDs before storage", () => {
    const { unique, duplicateCount } = deduplicateAnalyticsEvents([
      { eventId: "event-a" },
      { eventId: "event-b" },
      { eventId: "event-a" },
    ]);

    expect(unique).toEqual([{ eventId: "event-a" }, { eventId: "event-b" }]);
    expect(duplicateCount).toBe(1);
  });

  it("accepts the documented mobile signup screen and rejects free text", () => {
    expect(isSafeAnalyticsScreen("signup")).toBe(true);
    expect(isSafeAnalyticsScreen("Customer note: Jane")).toBe(false);
  });
});