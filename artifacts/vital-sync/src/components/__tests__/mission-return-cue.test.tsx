// @vitest-environment jsdom

import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MissionReturnCue } from "../mission-return-cue";
import { getNextMissionUnlockAt } from "@/lib/mission-day";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-10-09T20:00:00.000Z"));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("web next-mission return cue", () => {
  it.each([
    ["2026-10-09", "2026-10-10T00:00:00.000Z"],
    ["2026-10-31", "2026-11-01T00:00:00.000Z"],
    ["2026-12-31", "2027-01-01T00:00:00.000Z"],
    ["2028-02-28", "2028-02-29T00:00:00.000Z"],
  ])("unlocks %s at the next UTC boundary", (missionDay, expected) => {
    expect(getNextMissionUnlockAt(missionDay)?.toISOString()).toBe(expected);
  });

  it("shows local time without inventing tomorrow's mission or reward", () => {
    vi.spyOn(Date.prototype, "toLocaleString").mockReturnValue("Sat, Oct 10, 4:00 AM GMT+4");
    const view = render(<MissionReturnCue missionDay="2026-10-09" onLoadNextMission={vi.fn()} />);
    expect(view.getByTestId("time-next-mission-unlock").getAttribute("datetime"))
      .toBe("2026-10-10T00:00:00.000Z");
    expect(view.getByText("Sat, Oct 10, 4:00 AM GMT+4")).toBeTruthy();
    expect(view.queryByText(/\d+ XP/)).toBeNull();
    expect(view.queryByRole("button")).toBeNull();
  });

  it("does not unlock at Dubai local midnight, but does unlock at UTC midnight", () => {
    vi.setSystemTime(new Date("2026-10-10T00:00:00+04:00"));
    const view = render(<MissionReturnCue missionDay="2026-10-09" onLoadNextMission={vi.fn()} />);
    expect(view.queryByRole("button")).toBeNull();
    act(() => { vi.advanceTimersByTime(4 * 60 * 60 * 1000); });
    expect(view.getByRole("button", { name: "Load next mission" })).toBeTruthy();
    expect(view.queryByTestId("time-next-mission-unlock")).toBeNull();
  });

  it("rechecks availability when a suspended tab becomes visible", () => {
    const view = render(<MissionReturnCue missionDay="2026-10-09" onLoadNextMission={vi.fn()} />);
    vi.setSystemTime(new Date("2026-10-10T01:00:00.000Z"));
    act(() => { document.dispatchEvent(new Event("visibilitychange")); });
    expect(view.getByRole("button", { name: "Load next mission" })).toBeTruthy();
  });

  it("blocks repeat loads and returns to the normal button after a confirmed load", async () => {
    vi.setSystemTime(new Date("2026-10-10T01:00:00.000Z"));
    let resolve!: () => void;
    const load = vi.fn(() => new Promise<void>(done => { resolve = done; }));
    const view = render(<MissionReturnCue missionDay="2026-10-09" onLoadNextMission={load} />);
    fireEvent.click(view.getByRole("button", { name: "Load next mission" }));
    const pendingButton = view.getByRole("button", { name: "Loading mission…" }) as HTMLButtonElement;
    expect(pendingButton.disabled).toBe(true);
    fireEvent.click(pendingButton);
    expect(load).toHaveBeenCalledTimes(1);
    await act(async () => { resolve(); });
    expect((view.getByRole("button", { name: "Load next mission" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("offers a visible retry after a failed next-mission load", async () => {
    vi.setSystemTime(new Date("2026-10-10T01:00:00.000Z"));
    const load = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(undefined);
    const view = render(<MissionReturnCue missionDay="2026-10-09" onLoadNextMission={load} />);
    await act(async () => { fireEvent.click(view.getByRole("button", { name: "Load next mission" })); });
    expect(view.getByRole("alert").textContent).toContain("Check your connection and retry");
    await act(async () => { fireEvent.click(view.getByRole("button", { name: "Retry loading mission" })); });
    expect(load).toHaveBeenCalledTimes(2);
    expect(view.queryByRole("alert")).toBeNull();
  });

  it("fails explicitly rather than guessing an unlock time for an invalid mission date", () => {
    expect(getNextMissionUnlockAt("2026-02-30")).toBeNull();
    const view = render(<MissionReturnCue missionDay="invalid" onLoadNextMission={vi.fn()} />);
    expect(view.getByText("Unlock time unavailable")).toBeTruthy();
    expect(view.queryByRole("button")).toBeNull();
  });
});
