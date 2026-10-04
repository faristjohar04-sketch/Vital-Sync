import React from "react";
import { render } from "@testing-library/react-native";

import { MissionXpReceipt } from "../components/MissionXpReceipt";

describe("mobile mission XP receipt", () => {
  it("shows the confirmed award rather than a mission's advertised reward", async () => {
    const view = await render(<MissionXpReceipt xpEarned={30} />);

    expect(view.getByText("XP SECURED")).toBeTruthy();
    expect(view.getByText("+30 XP")).toBeTruthy();
    expect(view.getByLabelText("30 XP secured")).toBeTruthy();
  });

  it("treats zero additional XP as already credited, not a new reward", async () => {
    const view = await render(<MissionXpReceipt xpEarned={0} />);

    expect(view.getByText("XP STATUS")).toBeTruthy();
    expect(view.getByText("ALREADY CREDITED")).toBeTruthy();
    expect(
      view.getByLabelText("Mission XP already credited. No additional XP awarded."),
    ).toBeTruthy();
    expect(view.queryByText("XP SECURED")).toBeNull();
    expect(view.queryByText("+0 XP")).toBeNull();
  });

  it("replaces a previous reward display when a retry confirms zero additional XP", async () => {
    const view = await render(<MissionXpReceipt xpEarned={50} />);
    await view.rerender(<MissionXpReceipt xpEarned={0} />);

    expect(view.getByText("ALREADY CREDITED")).toBeTruthy();
    expect(view.queryByText("+50 XP")).toBeNull();
  });

  it("preserves zero when the receipt is restored after reopening the app", async () => {
    const stored = JSON.parse(JSON.stringify({ missionId: 1, xp: 0 }));
    const view = await render(<MissionXpReceipt xpEarned={stored.xp} />);

    expect(view.getByText("ALREADY CREDITED")).toBeTruthy();
  });
});