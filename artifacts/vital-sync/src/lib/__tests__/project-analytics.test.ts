// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { trackProjectEvent } from "../project-analytics";

afterEach(() => {
  delete window.umami;
});

describe("project analytics", () => {
  it("sends only the event and its safe dimensions when the tracker is available", () => {
    const track = vi.fn();
    window.umami = { track };

    trackProjectEvent("mission_completed", { xp_earned: 50, location: "dashboard" });

    expect(track).toHaveBeenCalledWith("mission_completed", {
      xp_earned: 50,
      location: "dashboard",
    });
  });

  it("does not interrupt the app if analytics is unavailable or fails", () => {
    expect(() => trackProjectEvent("daily_reward_claimed")).not.toThrow();
    window.umami = { track: () => { throw new Error("tracker failed"); } };
    expect(() => trackProjectEvent("daily_reward_claimed")).not.toThrow();
  });
});