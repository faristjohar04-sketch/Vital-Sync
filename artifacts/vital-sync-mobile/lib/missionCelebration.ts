/**
 * Keeps the mission-complete celebration timing deterministic.
 *
 * The fade-out animation starts at 1.85s and completes at 2.2s, regardless
 * of how long the entrance spring takes to settle. Cancelling the scheduler
 * prevents state updates after the screen is unmounted or the celebration is
 * replaced.
 */

export const MISSION_CELEBRATION_TOTAL_MS = 2_200;
export const MISSION_CELEBRATION_FADE_OUT_MS = 350;
export const MISSION_CELEBRATION_FADE_OUT_START_MS =
  MISSION_CELEBRATION_TOTAL_MS - MISSION_CELEBRATION_FADE_OUT_MS;

export type MissionCelebrationScheduler = {
  start: () => void;
  cancel: () => void;
};

export function createMissionCelebrationScheduler(
  onFadeOut: () => void,
  onDismiss: () => void,
): MissionCelebrationScheduler {
  let fadeOutTimer: ReturnType<typeof setTimeout> | null = null;
  let dismissTimer: ReturnType<typeof setTimeout> | null = null;
  let cancelled = false;

  const clearTimers = () => {
    if (fadeOutTimer !== null) {
      clearTimeout(fadeOutTimer);
      fadeOutTimer = null;
    }
    if (dismissTimer !== null) {
      clearTimeout(dismissTimer);
      dismissTimer = null;
    }
  };

  return {
    start: () => {
      clearTimers();
      cancelled = false;
      fadeOutTimer = setTimeout(() => {
        fadeOutTimer = null;
        if (cancelled) return;

        onFadeOut();
        dismissTimer = setTimeout(() => {
          dismissTimer = null;
          if (cancelled) return;
          onDismiss();
        }, MISSION_CELEBRATION_FADE_OUT_MS);
      }, MISSION_CELEBRATION_FADE_OUT_START_MS);
    },
    cancel: () => {
      cancelled = true;
      clearTimers();
    },
  };
}