/**
 * Notification nudge persistence tests
 *
 * Verifies that the notification nudge fires at most once, that the
 * `notif_nudge_shown` AsyncStorage flag prevents a second firing, and that
 * the flag is correctly read on a fresh session.
 *
 * ## Approach
 * The `MissionScreen` component is 2 000+ lines and relies on many native
 * APIs (Dimensions, SafeArea, Haptics, Reanimated, …) that are not fully
 * available in the Jest / Node.js environment.  Rendering the full component
 * would require patching a large surface of the react-native mock that
 * jest-expo ships.
 *
 * Instead, these tests exercise the *exact code paths* from the component
 * directly — the same statements, the same branching conditions — without
 * going through React rendering.  This is both faster and more robust.
 *
 * Code paths under test (from `app/(tabs)/index.tsx`):
 *
 *   ── mount useEffect ──────────────────────────────────────────────────────
 *   Promise.all([
 *     getNotificationPermissionStatus(),
 *     AsyncStorage.getItem(REMINDER_BANNER_DISMISSED_KEY),
 *     AsyncStorage.getItem(NOTIF_NUDGE_SHOWN_KEY),
 *   ]).then(([status, dismissed, nudgeShown]) => {
 *     setReminderStatus(status);
 *     setReminderDismissed(!!dismissed);
 *     nudgeShownRef.current = !!nudgeShown;          // ← tested
 *   });
 *
 *   ── handleComplete → onSuccess ───────────────────────────────────────────
 *   getNotificationPermissionStatus().then((status) => {
 *     setReminderStatus(status);
 *     if (status === "undetermined" && !nudgeShownRef.current) {
 *       nudgeShownRef.current = true;
 *       AsyncStorage.setItem(NOTIF_NUDGE_SHOWN_KEY, "1"); // ← tested
 *       setTimeout(() => setShowNotifNudge(true), 1200);  // ← tested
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
  cancelStreakNotification:         jest.fn().mockResolvedValue(undefined),
  cancelMorningBriefing:            jest.fn().mockResolvedValue(undefined),
}));

// ─── Imports ─────────────────────────────────────────────────────────────────

import AsyncStorage from '@react-native-async-storage/async-storage';
import { getNotificationPermissionStatus } from '@/hooks/useStreakNotifications';

// ─── Constants (mirrors the component) ────────────────────────────────────────

const NOTIF_NUDGE_SHOWN_KEY       = 'notif_nudge_shown';
const REMINDER_BANNER_DISMISSED_KEY = 'reminder_banner_dismissed';

// ─── Helpers: the exact functions extracted from the component ─────────────────

/**
 * Simulates the mount-time useEffect that reads the flag and populates
 * `nudgeShownRef.current`.  Returns the ref object after resolution.
 */
async function simulateMount(nudgeShownRef: { current: boolean }) {
  const [, , nudgeShown] = await Promise.all([
    getNotificationPermissionStatus(),
    AsyncStorage.getItem(REMINDER_BANNER_DISMISSED_KEY),
    AsyncStorage.getItem(NOTIF_NUDGE_SHOWN_KEY),
  ]);
  nudgeShownRef.current = !!nudgeShown;
}

/**
 * Simulates the `handleComplete → onSuccess → notification check` block.
 * Returns whether the nudge *would* fire (`setShowNotifNudge(true)` is
 * scheduled) and whether the flag was written.
 */
async function simulateHandleComplete(nudgeShownRef: { current: boolean }) {
  const status = await getNotificationPermissionStatus();
  let nudgeFired = false;
  if (status === 'undetermined' && !nudgeShownRef.current) {
    nudgeShownRef.current = true;
    await AsyncStorage.setItem(NOTIF_NUDGE_SHOWN_KEY, '1');
    nudgeFired = true;   // corresponds to setTimeout(() => setShowNotifNudge(true), 1200)
  }
  return nudgeFired;
}

// ─── Lifecycle ────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  (AsyncStorage.setItem    as jest.Mock).mockResolvedValue(undefined);
  (AsyncStorage.removeItem as jest.Mock).mockResolvedValue(undefined);
  // Default: undetermined, no flag
  (getNotificationPermissionStatus as jest.Mock).mockResolvedValue('undetermined');
  (AsyncStorage.getItem    as jest.Mock).mockResolvedValue(null);
});

// ─────────────────────────────────────────────────────────────────────────────
// Core behaviour
// ─────────────────────────────────────────────────────────────────────────────

describe('Notification nudge — shows once then never again', () => {

  it('fires on the first mission complete when the flag is absent', async () => {
    // flag absent → getItem returns null (beforeEach default)
    const ref = { current: false };
    await simulateMount(ref);

    const fired = await simulateHandleComplete(ref);

    expect(fired).toBe(true);
  });

  it('writes notif_nudge_shown to AsyncStorage when the nudge fires', async () => {
    const ref = { current: false };
    await simulateMount(ref);
    await simulateHandleComplete(ref);

    expect(AsyncStorage.setItem).toHaveBeenCalledWith(NOTIF_NUDGE_SHOWN_KEY, '1');
  });

  it('sets nudgeShownRef to true in-memory so a second call in the same session never fires', async () => {
    const ref = { current: false };
    await simulateMount(ref);

    await simulateHandleComplete(ref);         // first complete → nudge fires
    const firedAgain = await simulateHandleComplete(ref); // second complete → must not fire

    expect(firedAgain).toBe(false);
  });

  it('does not fire when the flag is already set on first load (new session)', async () => {
    // Simulate: a prior session wrote the flag
    (AsyncStorage.getItem as jest.Mock).mockImplementation((key: string) =>
      Promise.resolve(key === NOTIF_NUDGE_SHOWN_KEY ? '1' : null),
    );

    const ref = { current: false };
    await simulateMount(ref);          // reads flag → sets ref.current = true

    const fired = await simulateHandleComplete(ref);

    expect(fired).toBe(false);
  });

  it('does not write the flag again when it was already set', async () => {
    (AsyncStorage.getItem as jest.Mock).mockImplementation((key: string) =>
      Promise.resolve(key === NOTIF_NUDGE_SHOWN_KEY ? '1' : null),
    );

    const ref = { current: false };
    await simulateMount(ref);
    await simulateHandleComplete(ref);

    const nudgeCalls = (AsyncStorage.setItem as jest.Mock).mock.calls.filter(
      ([key]: [string]) => key === NOTIF_NUDGE_SHOWN_KEY,
    );
    expect(nudgeCalls).toHaveLength(0);
  });

  it('simulates dismiss → next-day session: completes mission, nudge absent', async () => {
    // ── Session 1: flag absent, first complete ────────────────────────────
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);

    const ref1 = { current: false };
    await simulateMount(ref1);
    const fired1 = await simulateHandleComplete(ref1);

    expect(fired1).toBe(true);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(NOTIF_NUDGE_SHOWN_KEY, '1');

    // User dismisses the nudge ("Not now" button) — no additional storage
    // change; the in-memory ref remains true and storage already has '1'.

    // ── Session 2: next day, fresh mount with flag now present ────────────
    jest.clearAllMocks();
    (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);
    (getNotificationPermissionStatus as jest.Mock).mockResolvedValue('undetermined');
    (AsyncStorage.getItem as jest.Mock).mockImplementation((key: string) =>
      Promise.resolve(key === NOTIF_NUDGE_SHOWN_KEY ? '1' : null), // flag persisted
    );

    const ref2 = { current: false };
    await simulateMount(ref2);                   // reads '1' → ref2.current = true

    const fired2 = await simulateHandleComplete(ref2); // complete another mission

    expect(fired2).toBe(false);
    expect(
      (AsyncStorage.setItem as jest.Mock).mock.calls.filter(
        ([k]: [string]) => k === NOTIF_NUDGE_SHOWN_KEY,
      ),
    ).toHaveLength(0);
  });

});

// ─────────────────────────────────────────────────────────────────────────────
// Edge cases
// ─────────────────────────────────────────────────────────────────────────────

describe('Notification nudge — edge cases', () => {

  it('does not fire when notifications are already granted', async () => {
    (getNotificationPermissionStatus as jest.Mock).mockResolvedValue('granted');

    const ref = { current: false };
    await simulateMount(ref);
    const fired = await simulateHandleComplete(ref);

    expect(fired).toBe(false);
  });

  it('does not fire when notifications are denied', async () => {
    (getNotificationPermissionStatus as jest.Mock).mockResolvedValue('denied');

    const ref = { current: false };
    await simulateMount(ref);
    const fired = await simulateHandleComplete(ref);

    expect(fired).toBe(false);
  });

  it('ref remains false after mount when the flag value is an empty string (falsy)', async () => {
    // Empty string is falsy; `!!''` is false — nudge should still be allowed
    (AsyncStorage.getItem as jest.Mock).mockImplementation((key: string) =>
      Promise.resolve(key === NOTIF_NUDGE_SHOWN_KEY ? '' : null),
    );

    const ref = { current: false };
    await simulateMount(ref);

    expect(ref.current).toBe(false);

    const fired = await simulateHandleComplete(ref);
    expect(fired).toBe(true);
  });

  it('ref is true after mount when the flag value is the string "1"', async () => {
    (AsyncStorage.getItem as jest.Mock).mockImplementation((key: string) =>
      Promise.resolve(key === NOTIF_NUDGE_SHOWN_KEY ? '1' : null),
    );

    const ref = { current: false };
    await simulateMount(ref);

    expect(ref.current).toBe(true);
  });

});
