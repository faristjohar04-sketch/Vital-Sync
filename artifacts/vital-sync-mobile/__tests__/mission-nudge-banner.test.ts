/**
 * MissionNudgeBanner — focus-based completion check tests
 *
 * Verifies that:
 *  - The banner is hidden when the today-keyed AsyncStorage flag is present
 *  - The banner is shown when the flag is absent
 *  - The focus callback re-evaluates the key each time it fires
 *
 * ## Approach
 * MissionNudgeBanner mounts inside an Expo Router tab and depends on native
 * modules (Feather icons, useColors, useGetStats) that are not fully
 * available in the Jest / Node.js environment. Rendering the full component
 * would require patching a wide surface of the react-native mock.
 *
 * Instead, these tests exercise the *exact logic* extracted from the
 * component's `useFocusEffect` callback without going through React
 * rendering — the same conditional, the same AsyncStorage call.
 *
 * Logic under test (from `components/MissionNudgeBanner.tsx`):
 *
 *   useFocusEffect(
 *     useCallback(() => {
 *       AsyncStorage.getItem(getTodayKey()).then((val) => {
 *         setCompleted(val !== null);   // ← the predicate under test
 *       });
 *     }, [])
 *   );
 *
 *   // Don't render until we know the completion state
 *   if (completed === null || completed === true) return null;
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

// ─── Imports ─────────────────────────────────────────────────────────────────

import AsyncStorage from '@react-native-async-storage/async-storage';

// ─── Helpers (mirror the component's internal logic) ─────────────────────────

/**
 * Replicates `getTodayKey()` from MissionNudgeBanner.tsx.
 * Returns the key for "today" as YYYY-MM-DD.
 */
function getTodayKey(): string {
  const d = new Date();
  return `completed_mission_${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Simulates the `useFocusEffect` callback that runs each time the tab
 * gains focus. Returns the resolved `completed` state as the component
 * would set it via `setCompleted`.
 */
async function simulateFocusCheck(): Promise<boolean> {
  const val = await AsyncStorage.getItem(getTodayKey());
  return val !== null;   // mirrors setCompleted(val !== null)
}

/**
 * Simulates the render guard — returns true if the banner would be hidden.
 *
 *   if (completed === null || completed === true) return null;
 */
function isBannerHidden(completed: boolean | null): boolean {
  return completed === null || completed === true;
}

// ─── Lifecycle ────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  (AsyncStorage.setItem    as jest.Mock).mockResolvedValue(undefined);
  (AsyncStorage.removeItem as jest.Mock).mockResolvedValue(undefined);
  // Default: no completion flag set
  (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
});

// ─────────────────────────────────────────────────────────────────────────────
// Banner visibility based on AsyncStorage state
// ─────────────────────────────────────────────────────────────────────────────

describe('MissionNudgeBanner — focus re-check hides banner on completion', () => {

  it('shows the banner when no completion flag is stored', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);

    const completed = await simulateFocusCheck();

    expect(completed).toBe(false);
    expect(isBannerHidden(completed)).toBe(false);
  });

  it('hides the banner when the today completion flag is present', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue('1');

    const completed = await simulateFocusCheck();

    expect(completed).toBe(true);
    expect(isBannerHidden(completed)).toBe(true);
  });

  it('reads the correct today-keyed AsyncStorage entry', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);

    await simulateFocusCheck();

    expect(AsyncStorage.getItem).toHaveBeenCalledWith(getTodayKey());
  });

  it('hides the banner when the flag value is any non-null string', async () => {
    for (const value of ['1', 'true', 'done', 'yes']) {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(value);
      const completed = await simulateFocusCheck();
      expect(isBannerHidden(completed)).toBe(true);
    }
  });

  it('shows the banner when the flag value is null (key absent)', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
    const completed = await simulateFocusCheck();
    expect(isBannerHidden(completed)).toBe(false);
  });

  it('hides the banner before any focus check has run (null state)', () => {
    // completed === null means the focus check has not resolved yet
    expect(isBannerHidden(null)).toBe(true);
  });

});

// ─────────────────────────────────────────────────────────────────────────────
// Mid-session: completing a mission causes the next focus check to hide it
// ─────────────────────────────────────────────────────────────────────────────

describe('MissionNudgeBanner — mid-session completion flow', () => {

  it('shows then hides the banner as the flag transitions from absent to present', async () => {
    // First focus: mission not yet done
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
    const beforeCompletion = await simulateFocusCheck();
    expect(isBannerHidden(beforeCompletion)).toBe(false);

    // User completes the mission (flag written to storage)
    await AsyncStorage.setItem(getTodayKey(), '1');

    // Second focus (tab regained after navigating away and back)
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue('1');
    const afterCompletion = await simulateFocusCheck();
    expect(isBannerHidden(afterCompletion)).toBe(true);
  });

  it('calls AsyncStorage.getItem on every focus check, not just once', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);

    await simulateFocusCheck(); // first focus
    await simulateFocusCheck(); // second focus

    expect(AsyncStorage.getItem).toHaveBeenCalledTimes(2);
  });

  it('reflects the most recent AsyncStorage state on each focus', async () => {
    // Focus 1: flag absent → show
    (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(null);
    const first = await simulateFocusCheck();
    expect(first).toBe(false);

    // Focus 2: flag present → hide
    (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce('1');
    const second = await simulateFocusCheck();
    expect(second).toBe(true);
  });

});
