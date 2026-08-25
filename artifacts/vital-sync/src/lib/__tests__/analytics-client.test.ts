import { afterEach, describe, expect, it, vi } from "vitest";
import {
  normalizeAnalyticsCategory,
  setAnalyticsStorage,
  setBaseUrl,
  trackAnalyticsEvent,
} from "@workspace/api-client-react";

afterEach(() => {
  setBaseUrl(null);
  setAnalyticsStorage(null);
  vi.unstubAllGlobals();
});

describe("shared analytics client", () => {
  it("emits a privacy-safe web event without a client-owned user ID", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ accepted: true }), {
        status: 202,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      trackAnalyticsEvent("landing_viewed", { path: "/" }, { platform: "web", screen: "/" }),
    ).resolves.toBe(true);

    const [, init] = fetchMock.mock.calls[0];
    const payload = JSON.parse(init.body);
    expect(payload).toMatchObject({
      eventName: "landing_viewed",
      eventVersion: 1,
      platform: "web",
      properties: { path: "/" },
    });
    expect(payload.userId).toBeUndefined();
    expect(payload.anonymousId).toMatch(/^[0-9a-f-]{36}$/i);
  });

  it("uses the same non-blocking contract for mobile callers", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));

    await expect(
      trackAnalyticsEvent("mission_completed", { xpEarned: 50, streak: 3 }, {
        platform: "mobile",
        screen: "mission",
      }),
    ).resolves.toBe(false);
  });

  it("preserves an anonymous ID through the injected native storage adapter", async () => {
    const getItem = vi.fn().mockResolvedValue("native-anonymous-id");
    const setItem = vi.fn();
    setAnalyticsStorage({ getItem, setItem });
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ accepted: true }), { status: 202 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await trackAnalyticsEvent("signup_started", { path: "/signup" }, { platform: "mobile" });

    const [, init] = fetchMock.mock.calls[0];
    expect(JSON.parse(init.body).anonymousId).toBe("native-anonymous-id");
    expect(getItem).toHaveBeenCalledOnce();
    expect(setItem).not.toHaveBeenCalled();
  });

  it("normalizes display workout types to the collector's safe taxonomy", () => {
    expect(normalizeAnalyticsCategory("Strength")).toBe("strength");
    expect(normalizeAnalyticsCategory("HIIT")).toBe("hiit");
    expect(normalizeAnalyticsCategory("Yoga / Mobility")).toBe("yoga_mobility");
  });
});