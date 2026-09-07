/**
 * Coordinates notification-nudge timing with the mission-complete celebration.
 * The nudge may only begin its delay after the celebration animation finishes.
 */

export const MISSION_COMPLETE_NUDGE_DELAY_MS = 1200;

export type MissionCompleteNudgeScheduler = {
  requestNudge: () => void;
  markCompletionAnimationFinished: () => void;
};

export function createMissionCompleteNudgeScheduler(
  setShowNotifNudge: (visible: boolean) => void,
): MissionCompleteNudgeScheduler {
  let nudgeRequested = false;
  let completionAnimationFinished = false;
  let delayScheduled = false;

  const scheduleWhenReady = () => {
    if (!nudgeRequested || !completionAnimationFinished || delayScheduled) return;

    delayScheduled = true;
    setTimeout(() => setShowNotifNudge(true), MISSION_COMPLETE_NUDGE_DELAY_MS);
  };

  return {
    requestNudge: () => {
      nudgeRequested = true;
      scheduleWhenReady();
    },
    markCompletionAnimationFinished: () => {
      completionAnimationFinished = true;
      scheduleWhenReady();
    },
  };
}