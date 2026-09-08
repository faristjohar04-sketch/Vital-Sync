/**
 * @vitest-environment jsdom
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { resetDirectiveTrackingForTests, useDirectiveTracking } from "../use-directive-tracking";
import * as apiClientReact from "@workspace/api-client-react";

vi.mock("@workspace/api-client-react", async () => {
  const actual = await vi.importActual("@workspace/api-client-react");
  return {
    ...actual,
    trackAnalyticsEvent: vi.fn().mockResolvedValue(true)
  };
});

describe("useDirectiveTracking", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetDirectiveTrackingForTests();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("fires a view event once per directive ID mount", () => {
    const mockDirective = {
      id: 101,
      date: "2026-09-08",
      directive: "TRAIN",
      primaryPillar: "training",
      confidence: "HIGH_CONFIDENCE",
    } as any;

    const { rerender } = renderHook(({ d }) => useDirectiveTracking(d), {
      initialProps: { d: mockDirective }
    });

    expect(apiClientReact.trackAnalyticsEvent).toHaveBeenCalledTimes(1);

    // React StrictMode may unmount and remount effects in development.
    const secondMount = renderHook(() => useDirectiveTracking(mockDirective));
    expect(apiClientReact.trackAnalyticsEvent).toHaveBeenCalledTimes(1);
    secondMount.unmount();
    expect(apiClientReact.trackAnalyticsEvent).toHaveBeenCalledWith("directive_viewed", {
      directiveType: "TRAIN",
      primaryPillar: "training",
      confidence: "HIGH_CONFIDENCE"
    });

    // Re-rendering with the same directive should not fire another event
    rerender({ d: mockDirective });
    expect(apiClientReact.trackAnalyticsEvent).toHaveBeenCalledTimes(1);

    // Changing the directive ID should fire a new event
    const newDirective = { ...mockDirective, id: 102, directive: "RECOVER" };
    rerender({ d: newDirective });
    expect(apiClientReact.trackAnalyticsEvent).toHaveBeenCalledTimes(2);
    expect(apiClientReact.trackAnalyticsEvent).toHaveBeenCalledWith("directive_viewed", {
      directiveType: "RECOVER",
      primaryPillar: "training",
      confidence: "HIGH_CONFIDENCE"
    });
  });

  it("does not fire if directive is undefined", () => {
    renderHook(() => useDirectiveTracking(undefined));
    expect(apiClientReact.trackAnalyticsEvent).not.toHaveBeenCalled();
  });
});
