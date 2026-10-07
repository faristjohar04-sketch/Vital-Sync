import React from "react";
import { render } from "@testing-library/react-native";

import { MissionReturnCue } from "../components/MissionReturnCue";
import { getNextMissionUnlockAt } from "../lib/productDay";

jest.mock("@expo/vector-icons", () => ({ Feather: () => null }));

describe("next daily mission return cue", () => {
  it.each([
    ["2026-10-07", "2026-10-08T00:00:00.000Z"],
    ["2026-10-31", "2026-11-01T00:00:00.000Z"],
    ["2026-12-31", "2027-01-01T00:00:00.000Z"],
    ["2028-02-28", "2028-02-29T00:00:00.000Z"],
  ])("anchors %s to the next UTC product day", (missionDay, expected) => {
    expect(getNextMissionUnlockAt(missionDay)?.toISOString()).toBe(expected);
  });

  it("uses the same unlock instant in Dubai and Los Angeles", () => {
    const unlockAt = getNextMissionUnlockAt("2026-10-07")!;
    const timeIn = (timeZone: string) => new Intl.DateTimeFormat("en-GB", {
      timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).format(unlockAt);
    expect(timeIn("Asia/Dubai")).toBe("04:00");
    expect(timeIn("America/Los_Angeles")).toBe("17:00");
  });

  it("shows the unlock date in the device's local time without inventing a mission reward", async () => {
    const format = jest.spyOn(Date.prototype, "toLocaleString")
      .mockReturnValue("Thu, Oct 8, 4:00 AM GMT+4");
    try {
      const view = await render(<MissionReturnCue missionDay="2026-10-07" />);
      expect(view.getByText("NEXT DAILY MISSION")).toBeTruthy();
      expect(view.getByText("Thu, Oct 8, 4:00 AM GMT+4")).toBeTruthy();
      expect(view.getByText(/Mission details and XP are revealed then/)).toBeTruthy();
      expect(view.queryByText(/\d+ XP/)).toBeNull();
      expect(view.queryByText(/MIDNIGHT/)).toBeNull();
      expect(format).toHaveBeenCalledWith(undefined, expect.objectContaining({
        timeZoneName: "short", hour: "numeric", minute: "2-digit",
      }));
    } finally {
      format.mockRestore();
    }
  });

  it("does not fabricate a reset time for a malformed mission date", async () => {
    expect(getNextMissionUnlockAt("2026-02-30")).toBeNull();
    expect(getNextMissionUnlockAt("invalid")).toBeNull();
    const view = await render(<MissionReturnCue missionDay="invalid" />);
    expect(view.getByText("Unlock time unavailable")).toBeTruthy();
  });
});
