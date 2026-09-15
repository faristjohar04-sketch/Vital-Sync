const mockOnboarding = { completed: false };

jest.mock("@workspace/api-client-react", () => ({
  getGetOnboardingQueryKey: () => ["/api/onboarding"],
  trackAnalyticsEvent: jest.fn(),
  useGetOnboarding: () => ({ data: mockOnboarding, isLoading: false }),
  useUpdateOnboarding: () => ({ mutateAsync: jest.fn() }),
}));

jest.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}));

jest.mock("expo-router", () => ({
  router: { replace: jest.fn() },
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock("@expo/vector-icons", () => ({
  Feather: "Feather",
}));

import React from "react";
import { act, fireEvent, render } from "@testing-library/react-native";

import OnboardingScreen from "../app/onboarding";

describe("mobile onboarding navigation", () => {
  it("advances only once when options are pressed rapidly", async () => {
    const view = await render(<OnboardingScreen />);

    await fireEvent.press(view.getByTestId("onboarding-option-lose_weight"));
    await fireEvent.press(view.getByTestId("onboarding-option-build_muscle"));

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 200));
    });

    expect(view.getByText("What is your current experience level?")).toBeTruthy();
    expect(view.queryByText("How many days per week can you train?")).toBeNull();
    view.unmount();
  });
});