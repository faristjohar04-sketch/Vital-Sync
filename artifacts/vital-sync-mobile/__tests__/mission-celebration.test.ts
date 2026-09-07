import {
  createMissionCelebrationScheduler,
  MISSION_CELEBRATION_FADE_OUT_MS,
  MISSION_CELEBRATION_FADE_OUT_START_MS,
  MISSION_CELEBRATION_TOTAL_MS,
} from "../lib/missionCelebration";

describe("mission completion celebration timing", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("starts fading at 1.85s and dismisses at about 2.2s", () => {
    const onFadeOut = jest.fn();
    const onDismiss = jest.fn();
    const scheduler = createMissionCelebrationScheduler(onFadeOut, onDismiss);

    scheduler.start();
    jest.advanceTimersByTime(MISSION_CELEBRATION_FADE_OUT_START_MS - 1);
    expect(onFadeOut).not.toHaveBeenCalled();
    expect(onDismiss).not.toHaveBeenCalled();

    jest.advanceTimersByTime(1);
    expect(onFadeOut).toHaveBeenCalledTimes(1);
    expect(onDismiss).not.toHaveBeenCalled();

    jest.advanceTimersByTime(MISSION_CELEBRATION_FADE_OUT_MS - 1);
    expect(onDismiss).not.toHaveBeenCalled();

    jest.advanceTimersByTime(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(MISSION_CELEBRATION_TOTAL_MS).toBe(2_200);
  });

  it("cancels pending fade and dismissal callbacks", () => {
    const onFadeOut = jest.fn();
    const onDismiss = jest.fn();
    const scheduler = createMissionCelebrationScheduler(onFadeOut, onDismiss);

    scheduler.start();
    scheduler.cancel();
    jest.advanceTimersByTime(MISSION_CELEBRATION_TOTAL_MS);

    expect(onFadeOut).not.toHaveBeenCalled();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("restarting replaces the prior schedule instead of double-firing", () => {
    const onFadeOut = jest.fn();
    const onDismiss = jest.fn();
    const scheduler = createMissionCelebrationScheduler(onFadeOut, onDismiss);

    scheduler.start();
    jest.advanceTimersByTime(500);
    scheduler.start();
    jest.advanceTimersByTime(MISSION_CELEBRATION_FADE_OUT_START_MS - 1);

    expect(onFadeOut).not.toHaveBeenCalled();
    expect(onDismiss).not.toHaveBeenCalled();

    jest.advanceTimersByTime(1);
    expect(onFadeOut).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(MISSION_CELEBRATION_FADE_OUT_MS);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});