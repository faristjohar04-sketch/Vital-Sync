import React from "react";
import { act, render, renderHook } from "@testing-library/react-native";

import { ClerkLoadingObserver, useClerkPreviewState } from "@/components/ClerkPreviewFallback";

let mockClerkStatus = "loading";
jest.mock("@clerk/react", () => ({
  ClerkFailed: () => null,
}));
jest.mock("@clerk/expo", () => ({
  ClerkLoading: ({ children }: { children: React.ReactNode }) =>
    mockClerkStatus === "loading" ? children : null,
}));

describe("Clerk preview startup", () => {
  beforeEach(() => {
    mockClerkStatus = "loading";
    jest.useFakeTimers();
  });
  afterEach(() => jest.useRealTimers());

  it("does not time out a delayed native Clerk initialization", async () => {
    const { result } = await renderHook(() => useClerkPreviewState(false));

    await act(async () => { jest.advanceTimersByTime(12000); });
    expect(result.current).toMatchObject({ ready: false, slow: false, failed: false });

    await act(async () => { result.current.onReady(); });
    expect(result.current).toMatchObject({ ready: true, slow: false, failed: false });
  });

  it("keeps Clerk running through a slow browser initialization and clears the prompt when it loads", async () => {
    const { result } = await renderHook(() => useClerkPreviewState(true));

    await act(async () => { jest.advanceTimersByTime(8000); });
    expect(result.current).toMatchObject({ ready: false, slow: true, failed: false });

    await act(async () => { result.current.onReady(); });
    expect(result.current).toMatchObject({ ready: true, slow: true, failed: false });
    // The root renders the recovery prompt only while !ready && !failed.
    expect(!result.current.ready && result.current.slow).toBe(false);
  });

  it("recovers when Clerk leaves loading without becoming ready", async () => {
    const { result } = await renderHook(() => useClerkPreviewState(true));
    const view = await render(<ClerkLoadingObserver onLoadingEnd={result.current.onLoadingEnd} />);
    expect(result.current.failed).toBe(false);

    mockClerkStatus = "error";
    await view.rerender(<ClerkLoadingObserver onLoadingEnd={result.current.onLoadingEnd} />);
    await act(async () => { jest.advanceTimersByTime(0); });
    expect(result.current.failed).toBe(true);
  });

  it("does not call a successful loading transition a failure", async () => {
    const { result } = await renderHook(() => useClerkPreviewState(true));
    const view = await render(<ClerkLoadingObserver onLoadingEnd={result.current.onLoadingEnd} />);
    await act(async () => { jest.advanceTimersByTime(8000); });

    mockClerkStatus = "ready";
    await view.rerender(<ClerkLoadingObserver onLoadingEnd={result.current.onLoadingEnd} />);
    await act(async () => {
      result.current.onReady();
      jest.advanceTimersByTime(0);
    });
    expect(result.current).toMatchObject({ ready: true, failed: false });
  });
});