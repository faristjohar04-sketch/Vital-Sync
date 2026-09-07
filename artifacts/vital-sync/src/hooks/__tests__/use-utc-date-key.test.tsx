// @vitest-environment jsdom

import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useUtcDateKey } from "../use-utc-date-key";

afterEach(() => {
  vi.useRealTimers();
});

describe("useUtcDateKey", () => {
  it("rolls over at UTC midnight even when local midnight is hours away", () => {
    const originalTimezone = process.env.TZ;
    process.env.TZ = "America/Los_Angeles";
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-29T23:59:59.500Z"));

    const { result } = renderHook(() => useUtcDateKey());
    expect(new Date().getHours()).toBe(16);
    expect(result.current).toBe("2026-08-29");

    act(() => {
      vi.advanceTimersByTime(500);
    });

    expect(result.current).toBe("2026-08-30");
    process.env.TZ = originalTimezone;
  });
});