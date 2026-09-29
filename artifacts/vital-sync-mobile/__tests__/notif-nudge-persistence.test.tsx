/**
 * Notification nudge persistence tests
 *
 * Verifies that:
 *  - The "undetermined" nudge fires once then never again (own key: notif_nudge_shown)
 *  - The "denied" Settings nudge fires once then never again (own key: notif_nudge_denied_shown)
 *  - The two flags are independent — a prior undetermined nudge does NOT suppress the denied nudge
 *  - Granted / unsupported status never fires either nudge
 *
 * ## Approach
 * The `MissionScreen` component is 2 000+ lines and relies on many native
 * APIs (Dimensions, SafeArea, Haptics, Reanimated, …) that are not fully
 * available in the Jest / Node.js environment.  Rendering the full component
 * would require patching a large surface of the react-native mock that
 * jest-expo ships.
 *
 * The mount branch calls the same production restoration function as the
 * screen, while the timing behavior imports the production scheduler. This
 * keeps native mocks small while protecting the user-visible behavior.
 *
 * Code paths under test (from `app/(tabs)/index.tsx`):
 *
 *   ── mount useEffect ──────────────────────────────────────────────────────
 *   restoreNotificationNudgeState(setters, refs) // ← tested
 *
 *   ── handleComplete → onSuccess ───────────────────────────────────────────
 *   getNotificationPermissionStatus().then((status) => {
 *     if (status === 'undetermined' && !nudgeShownRef.current) {
 *       nudgeShownRef.current = true;
 *       AsyncStorage.setItem(NOTIF_NUDGE_SHOWN_KEY, '1');
 *       nudgeScheduler.requestNudge();
 *     } else if (status === 'denied' && !deniedNudgeShownRef.current) {
 *       deniedNudgeShownRef.current = true;
 *       AsyncStorage.setItem(NOTIF_NUDGE_DENIED_SHOWN_KEY, '1');
 *       nudgeScheduler.requestNudge();
 *     }
 *   });
 */

// ─── Mocks ────────────────────────────────────────────────────────────────────

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem:    jest.fn(),
    setItem:    jest.fn().mockResolvedValue(undefined),
    removeItem: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock('@/hooks/useStreakNotifications', () => ({
  getNotificationPermissionStatus: jest.fn(),
  scheduleStreakNotification:      jest.fn().mockResolvedValue(undefined),
  scheduleMorningBriefing:         jest.fn().mockResolvedValue(undefined),
  cancelStreakNotification:        jest.fn().mockResolvedValue(undefined),
  cancelMorningBriefing:           jest.fn().mockResolvedValue(undefined),
}));

jest.mock('react-native', () => ({
  Linking: {
    openSettings: jest.fn(),
  },
}));

// ─── Imports ─────────────────────────────────────────────────────────────────

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Linking } from 'react-native';
import {
  getNotificationPermissionStatus,
  scheduleStreakNotification,
  scheduleMorningBriefing,
} from '@/hooks/useStreakNotifications';
import {
  runNudgeEnable,
  restoreNotificationNudgeState,
  REMINDER_BANNER_DISMISSED_KEY as LIB_BANNER_KEY,
} from '@/lib/nudgeEnable';
import {
  createMissionCompleteNudgeScheduler,
  type MissionCompleteNudgeScheduler,
} from '@/lib/missionCompleteNudge';
import {
  dismissNotificationNudge,
  getNotificationNudgeContent,
  NOTIF_NUDGE_DENIED_SHOWN_KEY,
  NOTIF_NUDGE_SHOWN_KEY,
  openNotificationNudgeSettings,
  requestMissionCompleteNudge,
  type NudgeRefs,
} from '@/lib/notificationNudge';

// ─── Constants ────────────────────────────────────────────────────────────────

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function simulateMount(
  refs: NudgeRefs,
  setters = { setReminderStatus: jest.fn(), setReminderDismissed: jest.fn() },
) {
  await restoreNotificationNudgeState(setters, refs);
}

/**
 * Provides the same permission-status boundary as the screen, while calling
 * the production nudge branch that records flags, selects a variant, and
 * requests modal display.
 */
async function simulateHandleComplete(
  refs: NudgeRefs,
  nudgeScheduler?: MissionCompleteNudgeScheduler,
): Promise<'undetermined' | 'denied' | null> {
  const status = await getNotificationPermissionStatus();
  return requestMissionCompleteNudge({
    status,
    ...refs,
    setNudgeVariant: jest.fn(),
    requestNudge: nudgeScheduler?.requestNudge ?? jest.fn(),
  });
}

function makeRefs(): NudgeRefs {
  return {
    nudgeShownRef:       { current: false },
    deniedNudgeShownRef: { current: false },
  };
}

// ─── Lifecycle ────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  (AsyncStorage.setItem    as jest.Mock).mockResolvedValue(undefined);
  (AsyncStorage.removeItem as jest.Mock).mockResolvedValue(undefined);
  (Linking.openSettings as jest.Mock).mockResolvedValue(undefined);
  // Default: undetermined, no flags set
  (getNotificationPermissionStatus as jest.Mock).mockResolvedValue('undetermined');
  (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
});

// ─────────────────────────────────────────────────────────────────────────────
// Undetermined nudge — fires once then stops
// ─────────────────────────────────────────────────────────────────────────────

describe('Undetermined nudge — shows once then never again', () => {

  it('fires on the first mission complete when the flag is absent', async () => {
    const refs = makeRefs();
    await simulateMount(refs);
    const variant = await simulateHandleComplete(refs);
    expect(variant).toBe('undetermined');
  });

  it('writes notif_nudge_shown to AsyncStorage when the undetermined nudge fires', async () => {
    const refs = makeRefs();
    await simulateMount(refs);
    await simulateHandleComplete(refs);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(NOTIF_NUDGE_SHOWN_KEY, '1');
  });

  it('in-memory ref prevents a second firing in the same session', async () => {
    const refs = makeRefs();
    await simulateMount(refs);
    await simulateHandleComplete(refs);          // first — fires
    const second = await simulateHandleComplete(refs); // second — must not fire
    expect(second).toBeNull();
  });

  it('does not fire when the flag is already set on fresh mount', async () => {
    (AsyncStorage.getItem as jest.Mock).mockImplementation((key: string) =>
      Promise.resolve(key === NOTIF_NUDGE_SHOWN_KEY ? '1' : null),
    );
    const refs = makeRefs();
    await simulateMount(refs);
    const variant = await simulateHandleComplete(refs);
    expect(variant).toBeNull();
  });

  it('does not write the flag again when it was already set', async () => {
    (AsyncStorage.getItem as jest.Mock).mockImplementation((key: string) =>
      Promise.resolve(key === NOTIF_NUDGE_SHOWN_KEY ? '1' : null),
    );
    const refs = makeRefs();
    await simulateMount(refs);
    await simulateHandleComplete(refs);
    const nudgeCalls = (AsyncStorage.setItem as jest.Mock).mock.calls.filter(
      ([key]: [string]) => key === NOTIF_NUDGE_SHOWN_KEY,
    );
    expect(nudgeCalls).toHaveLength(0);
  });

  it('simulates dismiss → next-day session: nudge absent', async () => {
    // Session 1: flag absent, first complete
    const refs1 = makeRefs();
    await simulateMount(refs1);
    const v1 = await simulateHandleComplete(refs1);
    expect(v1).toBe('undetermined');

    // Session 2: fresh mount with flag persisted
    jest.clearAllMocks();
    (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);
    (getNotificationPermissionStatus as jest.Mock).mockResolvedValue('undetermined');
    (AsyncStorage.getItem as jest.Mock).mockImplementation((key: string) =>
      Promise.resolve(key === NOTIF_NUDGE_SHOWN_KEY ? '1' : null),
    );
    const refs2 = makeRefs();
    await simulateMount(refs2);
    const v2 = await simulateHandleComplete(refs2);
    expect(v2).toBeNull();
  });

});

// ─────────────────────────────────────────────────────────────────────────────
// Denied nudge — fires once then stops
// ─────────────────────────────────────────────────────────────────────────────

describe('Denied nudge — shows once then never again', () => {

  it('fires on the first mission complete with denied status when the denied flag is absent', async () => {
    (getNotificationPermissionStatus as jest.Mock).mockResolvedValue('denied');
    const refs = makeRefs();
    await simulateMount(refs);
    const variant = await simulateHandleComplete(refs);
    expect(variant).toBe('denied');
  });

  it('writes notif_nudge_denied_shown to AsyncStorage when the denied nudge fires', async () => {
    (getNotificationPermissionStatus as jest.Mock).mockResolvedValue('denied');
    const refs = makeRefs();
    await simulateMount(refs);
    await simulateHandleComplete(refs);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(NOTIF_NUDGE_DENIED_SHOWN_KEY, '1');
  });

  it('in-memory ref prevents a second denied nudge in the same session', async () => {
    (getNotificationPermissionStatus as jest.Mock).mockResolvedValue('denied');
    const refs = makeRefs();
    await simulateMount(refs);
    await simulateHandleComplete(refs);
    const second = await simulateHandleComplete(refs);
    expect(second).toBeNull();
  });

  it('does not fire when the denied flag is already set on fresh mount', async () => {
    (getNotificationPermissionStatus as jest.Mock).mockResolvedValue('denied');
    (AsyncStorage.getItem as jest.Mock).mockImplementation((key: string) =>
      Promise.resolve(key === NOTIF_NUDGE_DENIED_SHOWN_KEY ? '1' : null),
    );
    const refs = makeRefs();
    await simulateMount(refs);
    const variant = await simulateHandleComplete(refs);
    expect(variant).toBeNull();
  });

  it('simulates dismiss → next-day session: denied nudge absent', async () => {
    (getNotificationPermissionStatus as jest.Mock).mockResolvedValue('denied');

    // Session 1
    const refs1 = makeRefs();
    await simulateMount(refs1);
    const v1 = await simulateHandleComplete(refs1);
    expect(v1).toBe('denied');

    // Session 2: fresh mount with denied flag persisted
    jest.clearAllMocks();
    (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);
    (getNotificationPermissionStatus as jest.Mock).mockResolvedValue('denied');
    (AsyncStorage.getItem as jest.Mock).mockImplementation((key: string) =>
      Promise.resolve(key === NOTIF_NUDGE_DENIED_SHOWN_KEY ? '1' : null),
    );
    const refs2 = makeRefs();
    await simulateMount(refs2);
    const v2 = await simulateHandleComplete(refs2);
    expect(v2).toBeNull();
  });

});

// ─────────────────────────────────────────────────────────────────────────────
// Denied nudge modal — settings action and user-visible copy
// ─────────────────────────────────────────────────────────────────────────────

describe('Denied nudge modal — opens notification settings', () => {

  it('shows the denied modal after completion animation when the flag is absent', async () => {
    jest.useFakeTimers();
    try {
      (getNotificationPermissionStatus as jest.Mock).mockResolvedValue('denied');
      const refs = makeRefs();
      const setShowNotifNudge = jest.fn();
      const nudgeScheduler = createMissionCompleteNudgeScheduler(setShowNotifNudge);

      await simulateMount(refs);
      const variant = await simulateHandleComplete(refs, nudgeScheduler);
      expect(variant).toBe('denied');

      nudgeScheduler.markCompletionAnimationFinished();
      jest.advanceTimersByTime(1_199);
      expect(setShowNotifNudge).not.toHaveBeenCalled();

      jest.advanceTimersByTime(1);
      expect(setShowNotifNudge).toHaveBeenCalledWith(true);
    } finally {
      jest.useRealTimers();
    }
  });

  it('uses the settings-specific title and CTA for the denied variant', () => {
    expect(getNotificationNudgeContent('denied')).toEqual({
      title: 'UPDATE NOTIFICATION SETTINGS',
      cta: 'OPEN NOTIFICATION SETTINGS',
    });
  });

  it('dismisses the modal before navigating to OS settings', () => {
    const events: string[] = [];
    const setShowNotifNudge = jest.fn((visible: boolean) => {
      expect(visible).toBe(false);
      events.push('dismiss');
    });
    (Linking.openSettings as jest.Mock).mockImplementation(() => events.push('open-settings'));

    openNotificationNudgeSettings(setShowNotifNudge);

    expect(setShowNotifNudge).toHaveBeenCalledWith(false);
    expect(Linking.openSettings).toHaveBeenCalledTimes(1);
    expect(events).toEqual(['dismiss', 'open-settings']);
  });

});

// ─────────────────────────────────────────────────────────────────────────────
// Dismissal persistence
// ─────────────────────────────────────────────────────────────────────────────

describe('Notification nudge — dismissing the modal persists the shared flag', () => {
  it('persists the shared flag when the denied Settings variant is dismissed', async () => {
    const refs = makeRefs();

    await dismissNotificationNudge(refs, 'denied');

    expect(refs.nudgeShownRef.current).toBe(true);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(NOTIF_NUDGE_SHOWN_KEY, '1');
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(NOTIF_NUDGE_DENIED_SHOWN_KEY, '1');
  });

  it('prevents an undetermined nudge after a dismissed Settings variant', async () => {
    const refs = makeRefs();
    await dismissNotificationNudge(refs, 'denied');
    (getNotificationPermissionStatus as jest.Mock).mockResolvedValue('undetermined');

    const variant = await simulateHandleComplete(refs);

    expect(variant).toBeNull();
  });

  it('prevents a later denied nudge after the Settings dismissal is restored on mount', async () => {
    (AsyncStorage.getItem as jest.Mock).mockImplementation((key: string) =>
      Promise.resolve(
        key === NOTIF_NUDGE_SHOWN_KEY || key === NOTIF_NUDGE_DENIED_SHOWN_KEY ? '1' : null,
      ),
    );
    (getNotificationPermissionStatus as jest.Mock).mockResolvedValue('denied');
    const refs = makeRefs();

    await simulateMount(refs);
    const variant = await simulateHandleComplete(refs);

    expect(variant).toBeNull();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Mission-complete animation timing
// ─────────────────────────────────────────────────────────────────────────────

describe('Notification nudge — waits for the mission-complete animation', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('does not show the undetermined nudge before 1,200 ms, then shows it at 1,200 ms', async () => {
    const refs = makeRefs();
    const setShowNotifNudge = jest.fn();
    const nudgeScheduler = createMissionCompleteNudgeScheduler(setShowNotifNudge);

    await simulateMount(refs);
    await simulateHandleComplete(refs, nudgeScheduler);

    jest.advanceTimersByTime(1_200);
    expect(setShowNotifNudge).not.toHaveBeenCalled();

    nudgeScheduler.markCompletionAnimationFinished();

    jest.advanceTimersByTime(1_199);
    expect(setShowNotifNudge).not.toHaveBeenCalled();

    jest.advanceTimersByTime(1);
    expect(setShowNotifNudge).toHaveBeenCalledWith(true);
  });

  it('does not show the denied nudge before 1,200 ms, then shows it at 1,200 ms', async () => {
    (getNotificationPermissionStatus as jest.Mock).mockResolvedValue('denied');
    const refs = makeRefs();
    const setShowNotifNudge = jest.fn();
    const nudgeScheduler = createMissionCompleteNudgeScheduler(setShowNotifNudge);

    await simulateMount(refs);
    await simulateHandleComplete(refs, nudgeScheduler);

    jest.advanceTimersByTime(1_200);
    expect(setShowNotifNudge).not.toHaveBeenCalled();

    nudgeScheduler.markCompletionAnimationFinished();

    jest.advanceTimersByTime(1_199);
    expect(setShowNotifNudge).not.toHaveBeenCalled();

    jest.advanceTimersByTime(1);
    expect(setShowNotifNudge).toHaveBeenCalledWith(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Independence — the two flags do NOT block each other
// ─────────────────────────────────────────────────────────────────────────────

describe('Flag independence — prior undetermined nudge does not suppress denied nudge', () => {

  it('fires denied nudge even when the undetermined flag is already set', async () => {
    // undetermined nudge was shown in a prior session
    (AsyncStorage.getItem as jest.Mock).mockImplementation((key: string) =>
      Promise.resolve(key === NOTIF_NUDGE_SHOWN_KEY ? '1' : null),
    );
    (getNotificationPermissionStatus as jest.Mock).mockResolvedValue('denied');

    const refs = makeRefs();
    await simulateMount(refs);  // nudgeShownRef.current = true; deniedNudgeShownRef.current = false
    const variant = await simulateHandleComplete(refs);

    expect(variant).toBe('denied');
  });

  it('fires undetermined nudge even when the denied flag is already set', async () => {
    // denied nudge was shown in a prior session
    (AsyncStorage.getItem as jest.Mock).mockImplementation((key: string) =>
      Promise.resolve(key === NOTIF_NUDGE_DENIED_SHOWN_KEY ? '1' : null),
    );
    (getNotificationPermissionStatus as jest.Mock).mockResolvedValue('undetermined');

    const refs = makeRefs();
    await simulateMount(refs);  // nudgeShownRef.current = false; deniedNudgeShownRef.current = true
    const variant = await simulateHandleComplete(refs);

    expect(variant).toBe('undetermined');
  });

  it('neither nudge fires when both flags are set', async () => {
    (AsyncStorage.getItem as jest.Mock).mockImplementation((key: string) =>
      Promise.resolve(
        key === NOTIF_NUDGE_SHOWN_KEY || key === NOTIF_NUDGE_DENIED_SHOWN_KEY ? '1' : null,
      ),
    );
    (getNotificationPermissionStatus as jest.Mock).mockResolvedValue('undetermined');

    const refs = makeRefs();
    await simulateMount(refs);
    const variant = await simulateHandleComplete(refs);
    expect(variant).toBeNull();
  });

});

// ─────────────────────────────────────────────────────────────────────────────
// Edge cases
// ─────────────────────────────────────────────────────────────────────────────

describe('Notification nudge — edge cases', () => {

  it('does not fire any nudge when notifications are already granted', async () => {
    (getNotificationPermissionStatus as jest.Mock).mockResolvedValue('granted');
    const refs = makeRefs();
    await simulateMount(refs);
    const variant = await simulateHandleComplete(refs);
    expect(variant).toBeNull();
  });

  it('does not fire any nudge when status is unsupported', async () => {
    (getNotificationPermissionStatus as jest.Mock).mockResolvedValue('unsupported');
    const refs = makeRefs();
    await simulateMount(refs);
    const variant = await simulateHandleComplete(refs);
    expect(variant).toBeNull();
  });

  it('undetermined ref stays false when flag value is empty string (falsy)', async () => {
    (AsyncStorage.getItem as jest.Mock).mockImplementation((key: string) =>
      Promise.resolve(key === NOTIF_NUDGE_SHOWN_KEY ? '' : null),
    );
    const refs = makeRefs();
    await simulateMount(refs);
    expect(refs.nudgeShownRef.current).toBe(false);
    const variant = await simulateHandleComplete(refs);
    expect(variant).toBe('undetermined');
  });

  it('undetermined ref is true after mount when flag value is "1"', async () => {
    (AsyncStorage.getItem as jest.Mock).mockImplementation((key: string) =>
      Promise.resolve(key === NOTIF_NUDGE_SHOWN_KEY ? '1' : null),
    );
    const refs = makeRefs();
    await simulateMount(refs);
    expect(refs.nudgeShownRef.current).toBe(true);
  });

  it('denied ref is true after mount when denied flag value is "1"', async () => {
    (AsyncStorage.getItem as jest.Mock).mockImplementation((key: string) =>
      Promise.resolve(key === NOTIF_NUDGE_DENIED_SHOWN_KEY ? '1' : null),
    );
    const refs = makeRefs();
    await simulateMount(refs);
    expect(refs.deniedNudgeShownRef.current).toBe(true);
  });

});

// ─────────────────────────────────────────────────────────────────────────────
// Enable button — runNudgeEnable (production function from lib/nudgeEnable.ts)
//
// These tests import and call the *real* production function that powers the
// "ENABLE NOTIFICATIONS" button (`handleNudgeEnable` in app/(tabs)/index.tsx).
// The function's dependencies (notification schedulers, permission check,
// AsyncStorage) are already mocked above; the component delegates to this
// shared function so any regression in the handler will fail these tests.
// ─────────────────────────────────────────────────────────────────────────────

/** Spy setters that capture every call made by runNudgeEnable. */
function makeSetterSpies() {
  return {
    setReminderEnabling: jest.fn(),
    setReminderStatus:   jest.fn(),
    setShowNotifNudge:   jest.fn(),
    setReminderDismissed: jest.fn(),
  };
}

function enableNudge(
  ctx: Parameters<typeof runNudgeEnable>[0],
  setters: Parameters<typeof runNudgeEnable>[1],
  inFlight = { current: false },
) {
  return runNudgeEnable(ctx, setters, inFlight);
}

describe('Enable button — runNudgeEnable schedules notifications, hides modal, dismisses banner', () => {

  const ctx = { streak: 5, missionTitle: 'IRON PROTOCOL', missionCategory: 'STRENGTH' };

  beforeEach(() => {
    // After scheduling, permission status resolves to 'granted'
    (getNotificationPermissionStatus as jest.Mock).mockResolvedValue('granted');
  });

  it('calls scheduleStreakNotification with the mission context when Enable is tapped', async () => {
    const setters = makeSetterSpies();
    await enableNudge(ctx, setters);
    expect(scheduleStreakNotification).toHaveBeenCalledTimes(1);
    expect(scheduleStreakNotification).toHaveBeenCalledWith(ctx);
  });

  it('calls scheduleMorningBriefing with the mission context when Enable is tapped', async () => {
    const setters = makeSetterSpies();
    await enableNudge(ctx, setters);
    expect(scheduleMorningBriefing).toHaveBeenCalledTimes(1);
    expect(scheduleMorningBriefing).toHaveBeenCalledWith(ctx);
  });

  it('calls both scheduleStreakNotification and scheduleMorningBriefing together', async () => {
    const setters = makeSetterSpies();
    await enableNudge(ctx, setters);
    expect(scheduleStreakNotification).toHaveBeenCalledTimes(1);
    expect(scheduleMorningBriefing).toHaveBeenCalledTimes(1);
  });

  it('calls setShowNotifNudge(false) — hides the nudge modal — after Enable is tapped', async () => {
    const setters = makeSetterSpies();
    await enableNudge(ctx, setters);
    expect(setters.setShowNotifNudge).toHaveBeenCalledWith(false);
  });

  it('calls setReminderDismissed(true) so the in-memory banner flag is cleared', async () => {
    const setters = makeSetterSpies();
    await enableNudge(ctx, setters);
    expect(setters.setReminderDismissed).toHaveBeenCalledWith(true);
  });

  it('writes REMINDER_BANNER_DISMISSED_KEY to AsyncStorage so the banner never resurfaces', async () => {
    const setters = makeSetterSpies();
    await enableNudge(ctx, setters);
    // Let the fire-and-forget setItem settle
    await Promise.resolve();
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(LIB_BANNER_KEY, '1');
  });

  it('setShowNotifNudge(false) is called before setReminderDismissed(true)', async () => {
    const order: string[] = [];
    const setters = {
      setReminderEnabling:  jest.fn(),
      setReminderStatus:    jest.fn(),
      setShowNotifNudge:    jest.fn().mockImplementation(() => order.push('modal')),
      setReminderDismissed: jest.fn().mockImplementation(() => order.push('banner')),
    };
    await enableNudge(ctx, setters);
    expect(order).toEqual(['modal', 'banner']);
  });

  it('works with streak 0 and no mission (fallback context)', async () => {
    const setters = makeSetterSpies();
    await enableNudge({ streak: 0 }, setters);
    expect(scheduleStreakNotification).toHaveBeenCalledWith({ streak: 0 });
    expect(scheduleMorningBriefing).toHaveBeenCalledWith({ streak: 0 });
    expect(setters.setShowNotifNudge).toHaveBeenCalledWith(false);
  });

  it('ignores a second Enable tap while the first scheduling call is pending', async () => {
    let finishStreak!: () => void;
    let finishMorning!: () => void;
    (scheduleStreakNotification as jest.Mock).mockImplementationOnce(
      () => new Promise<void>((resolve) => { finishStreak = resolve; }),
    );
    (scheduleMorningBriefing as jest.Mock).mockImplementationOnce(
      () => new Promise<void>((resolve) => { finishMorning = resolve; }),
    );
    const setters = makeSetterSpies();
    const inFlight = { current: false };

    const firstTap = enableNudge(ctx, setters, inFlight);
    expect(inFlight.current).toBe(true);
    const secondTap = enableNudge(ctx, setters, inFlight);
    await secondTap;

    expect(scheduleStreakNotification).toHaveBeenCalledTimes(1);
    expect(scheduleMorningBriefing).toHaveBeenCalledTimes(1);
    expect(getNotificationPermissionStatus).not.toHaveBeenCalled();
    expect(AsyncStorage.setItem).not.toHaveBeenCalled();

    finishStreak();
    finishMorning();
    await firstTap;

    expect(scheduleStreakNotification).toHaveBeenCalledTimes(1);
    expect(scheduleMorningBriefing).toHaveBeenCalledTimes(1);
    expect(AsyncStorage.setItem).toHaveBeenCalledTimes(1);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(LIB_BANNER_KEY, '1');
    expect(inFlight.current).toBe(false);
  });

});

describe('Enable button — state survives a fresh mount', () => {
  const ctx = { streak: 5, missionTitle: 'IRON PROTOCOL', missionCategory: 'STRENGTH' };

  function persistWrites() {
    const storage = new Map<string, string>();
    (AsyncStorage.getItem as jest.Mock).mockImplementation(
      (key: string) => Promise.resolve(storage.get(key) ?? null),
    );
    (AsyncStorage.setItem as jest.Mock).mockImplementation(
      (key: string, value: string) => {
        storage.set(key, value);
        return Promise.resolve();
      },
    );
    return storage;
  }

  it('does not schedule already enabled alerts again from the home screen mount', async () => {
    const storage = persistWrites();
    (getNotificationPermissionStatus as jest.Mock).mockResolvedValue('granted');
    await enableNudge(ctx, makeSetterSpies());
    expect(storage.get(LIB_BANNER_KEY)).toBe('1');
    expect(scheduleStreakNotification).toHaveBeenCalledTimes(1);
    expect(scheduleMorningBriefing).toHaveBeenCalledTimes(1);

    // Remount the home screen with persisted storage and existing OS alerts.
    jest.clearAllMocks();
    await simulateMount(makeRefs());

    expect(AsyncStorage.getItem).toHaveBeenCalledWith(LIB_BANNER_KEY);
    expect(scheduleStreakNotification).not.toHaveBeenCalled();
    expect(scheduleMorningBriefing).not.toHaveBeenCalled();
    expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  });

  it('restores reminderDismissed so the banner stays hidden after restart', async () => {
    persistWrites();
    (getNotificationPermissionStatus as jest.Mock).mockResolvedValue('granted');
    await enableNudge(ctx, makeSetterSpies());

    // Even if permission is later reported as undetermined, dismissal wins.
    (getNotificationPermissionStatus as jest.Mock).mockResolvedValue('undetermined');
    let reminderStatus = 'granted';
    let reminderDismissed = false;
    await simulateMount(makeRefs(), {
      setReminderStatus: (status) => { reminderStatus = status; },
      setReminderDismissed: (dismissed) => { reminderDismissed = dismissed; },
    });

    expect(reminderDismissed).toBe(true);
    expect(reminderStatus === 'undetermined' && !reminderDismissed).toBe(false);
  });
});
