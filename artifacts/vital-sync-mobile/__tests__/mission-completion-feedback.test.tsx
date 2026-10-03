import { act, renderHook } from "@testing-library/react-native";
import {
  MISSION_CONFIRMATION_ERROR,
  useMissionCompletionFeedback,
} from "../hooks/useMissionCompletionFeedback";

describe("mission completion confirmation feedback", () => {
  it("makes a failed confirmation retryable and clears feedback after success", async () => {
    const { result } = await renderHook(() => useMissionCompletionFeedback(1));
    await act(async () => { expect(result.current.begin()).toBe(true); });
    expect(result.current.isPending).toBe(true);
    expect(result.current.errorMessage).toBeNull();

    await act(async () => { result.current.fail(); });
    expect(result.current.isPending).toBe(false);
    expect(result.current.errorMessage).toBe(MISSION_CONFIRMATION_ERROR);

    await act(async () => { expect(result.current.begin()).toBe(true); });
    expect(result.current.errorMessage).toBeNull();
    await act(async () => { result.current.confirm(); });
    expect(result.current.isPending).toBe(false);
    expect(result.current.errorMessage).toBeNull();
  });

  it("does not start a second confirmation while the first is pending", async () => {
    const { result } = await renderHook(() => useMissionCompletionFeedback(1));
    await act(async () => {
      expect(result.current.begin()).toBe(true);
      expect(result.current.begin()).toBe(false);
    });
  });

  it("does not carry an old mission's error into the next mission", async () => {
    const view = await renderHook(({ id }) => useMissionCompletionFeedback(id), {
      initialProps: { id: 1 },
    });
    await act(async () => { view.result.current.fail(); });
    await view.rerender({ id: 2 });
    expect(view.result.current.errorMessage).toBeNull();
    expect(view.result.current.isPending).toBe(false);
  });
});