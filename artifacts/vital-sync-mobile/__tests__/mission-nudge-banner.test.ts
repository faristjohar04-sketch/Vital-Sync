/**
 * MissionNudgeBanner — completion check tests
 *
 * Verifies that:
 *  - The banner is hidden when the today-keyed AsyncStorage flag is present
 *  - The banner is shown when the flag is absent
 *  - The banner stays hidden while the initial AsyncStorage read is pending
 *  - A rejected initial read reveals a fallback nudge and later checks recover
 *  - Failed re-checks preserve an already known completion state
 *  - The focus callback re-evaluates the key each time it fires
 *  - The rendered banner re-checks the date-keyed flag after an AppState
 *    background → active cycle
 *
 * ## Approach
 * Predicate tests exercise the storage/date helpers. Recovery and foreground
 * tests render the production component, running its focus callback or driving
 * its AppState listener through a small event-backed test double.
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

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const changeListeners = new Set();

  const AppState = {
    ...actual.AppState,
    addEventListener: jest.fn((event, listener) => {
      if (event === 'change') {
        changeListeners.add(listener);
      }

      return {
        remove: () => changeListeners.delete(listener),
      };
    }),
    emit: jest.fn((event, nextState) => {
      if (event === 'change') {
        changeListeners.forEach((listener) => listener(nextState));
      }
    }),
  };

  const mockReactNative = Object.create(null);
  Object.defineProperties(mockReactNative, Object.getOwnPropertyDescriptors(actual));
  Object.defineProperty(mockReactNative, 'AppState', { value: AppState });
  return mockReactNative;
});

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  // This test intentionally exercises only AppState events.
  useFocusEffect: jest.fn(),
}));

jest.mock('@expo/vector-icons', () => ({
  Feather: () => null,
}));

jest.mock('@/hooks/useColors', () => ({
  useColors: () => ({
    primary: '#00e647',
    mutedForeground: '#8c949d',
  }),
}));

jest.mock('@workspace/api-client-react', () => ({
  useGetStats: jest.fn(() => ({ data: { streak: 0 } })),
}));

// ─── Imports ─────────────────────────────────────────────────────────────────

import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render, screen, waitFor } from '@testing-library/react-native';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { MissionNudgeBanner } from '../components/MissionNudgeBanner';
import { getMissionCompletionStorageKey } from '../lib/productDay';

// ─── Helpers (mirror the component's internal logic) ─────────────────────────

/**
 * Uses the same UTC product-day helper as the completion writer and nudge.
 */
function getTodayKey(): string {
  return getMissionCompletionStorageKey();
}

/**
 * Returns the ISO date string for `date` in YYYY-MM-DD format.
 * Used by midnight-rollover tests to build explicit date keys.
 */
function keyForDate(date: Date): string {
  return getMissionCompletionStorageKey(date);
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

type AppStateWithEmitter = typeof AppState & {
  emit: (event: string, nextState: string) => void;
};

const appState = AppState as AppStateWithEmitter;

// ─── Lifecycle ────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  (AsyncStorage.setItem    as jest.Mock).mockResolvedValue(undefined);
  (AsyncStorage.removeItem as jest.Mock).mockResolvedValue(undefined);
  // Default: no completion flag set
  (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
});

describe('MissionNudgeBanner — storage failure recovery', () => {
  let warn: jest.SpyInstance;
  let focusCheck: () => void;

  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    // Run the actual focus callback after mount, as Expo Router does.
    (useFocusEffect as jest.Mock).mockImplementation((callback: () => void) => {
      focusCheck = callback;
      React.useEffect(callback, [callback]);
    });
  });

  afterEach(() => {
    warn.mockRestore();
    (useFocusEffect as jest.Mock).mockReset();
  });

  it('stays hidden while the initial read is pending, then shows on rejection', async () => {
    let rejectStorage!: (error: Error) => void;
    (AsyncStorage.getItem as jest.Mock).mockReturnValue(
      new Promise<string | null>((_resolve, reject) => {
        rejectStorage = reject;
      }),
    );

    await render(React.createElement(MissionNudgeBanner));
    expect(screen.queryByText("TODAY'S MISSION PENDING")).toBeNull();

    const error = new Error('Storage unavailable');
    await act(async () => {
      rejectStorage(error);
    });

    expect(screen.getByText("TODAY'S MISSION PENDING")).toBeTruthy();
    expect(warn).toHaveBeenCalledWith(
      'Unable to read mission completion state',
      error,
    );
  });

  it('retries on focus and hides the fallback nudge when completion is found', async () => {
    (AsyncStorage.getItem as jest.Mock)
      .mockRejectedValueOnce(new Error('Storage unavailable'))
      .mockResolvedValueOnce('1');

    await render(React.createElement(MissionNudgeBanner));
    expect(screen.getByText("TODAY'S MISSION PENDING")).toBeTruthy();

    await act(async () => {
      focusCheck();
    });

    expect(screen.queryByText("TODAY'S MISSION PENDING")).toBeNull();
    expect(AsyncStorage.getItem).toHaveBeenCalledTimes(2);
  });

  it('retries on foreground after failure without losing a known completed state', async () => {
    (AsyncStorage.getItem as jest.Mock)
      .mockRejectedValueOnce(new Error('Storage unavailable'))
      .mockResolvedValueOnce('1')
      .mockRejectedValueOnce(new Error('Storage unavailable again'));

    await render(React.createElement(MissionNudgeBanner));
    expect(screen.getByText("TODAY'S MISSION PENDING")).toBeTruthy();

    await act(async () => {
      appState.emit('change', 'active');
    });
    expect(screen.queryByText("TODAY'S MISSION PENDING")).toBeNull();

    await act(async () => {
      appState.emit('change', 'active');
    });
    expect(screen.queryByText("TODAY'S MISSION PENDING")).toBeNull();
    expect(AsyncStorage.getItem).toHaveBeenCalledTimes(3);
  });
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

  it('does not flash during the initial storage read before showing the banner once', async () => {
    let resolveStorage!: (value: string | null) => void;
    const pendingStorageRead = new Promise<string | null>((resolve) => {
      resolveStorage = resolve;
    });
    (AsyncStorage.getItem as jest.Mock).mockReturnValue(pendingStorageRead);

    let completed: boolean | null = null;
    const renderStates: Array<boolean | null> = [completed];
    const focusCheck = simulateFocusCheck().then((resolved) => {
      completed = resolved;
      renderStates.push(completed);
    });

    // A fast navigation can cause multiple renders before storage resolves;
    // every one must stay hidden so no banner flash is observable.
    renderStates.push(completed);
    expect(renderStates.map(isBannerHidden)).toEqual([true, true]);

    resolveStorage(null);
    await focusCheck;

    // The only visibility transition is hidden → visible after resolution.
    expect(renderStates.map(isBannerHidden)).toEqual([true, true, false]);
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

// ─────────────────────────────────────────────────────────────────────────────
// Midnight rollover: session spans two calendar days
//
// The critical invariant: getTodayKey() is evaluated at invocation time (not
// at mount). After midnight the key rolls to the new date, so a flag written
// for yesterday never suppresses the banner for today.
// ─────────────────────────────────────────────────────────────────────────────

describe('MissionNudgeBanner — midnight rollover', () => {

  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('uses the current UTC product day each time a check runs, not the mount date', async () => {
    // Pin the clock to 23:59 on day 1
    const day1 = new Date('2026-08-12T23:59:00.000Z');
    jest.setSystemTime(day1);

    const keyDay1 = getTodayKey();   // evaluated now → day 1 key

    // Advance clock past midnight to day 2
    jest.setSystemTime(new Date('2026-08-13T00:01:00.000Z'));

    const keyDay2 = getTodayKey();   // re-evaluated now → day 2 key

    expect(keyDay1).not.toBe(keyDay2);
    expect(keyDay1).toContain('2026-08-12');
    expect(keyDay2).toContain('2026-08-13');
  });

  it('does not roll over at local midnight before the API UTC product day changes', () => {
    const beforeLocalMidnight = new Date('2026-08-12T19:59:00.000Z');
    const afterLocalMidnight = new Date('2026-08-12T20:01:00.000Z');

    expect(keyForDate(beforeLocalMidnight)).toBe('completed_mission_2026-08-12');
    expect(keyForDate(afterLocalMidnight)).toBe('completed_mission_2026-08-12');
  });

  it('shows the banner after midnight even though yesterday\'s mission was completed', async () => {
    // Session start: 23:59 on day 1, user completed yesterday's mission
    const day1 = new Date('2026-08-12T23:59:00.000Z');
    jest.setSystemTime(day1);

    const yesterdayKey = keyForDate(day1);

    // Storage holds the completion flag for day 1
    (AsyncStorage.getItem as jest.Mock).mockImplementation(async (key: string) => {
      return key === yesterdayKey ? '1' : null;
    });

    // Check before midnight → hidden (yesterday completed)
    const completedBeforeMidnight = await simulateFocusCheck();
    expect(isBannerHidden(completedBeforeMidnight)).toBe(true);

    // Clock advances past midnight — now it is day 2
    jest.setSystemTime(new Date('2026-08-13T00:01:00.000Z'));

    // Simulate the foreground-active event that triggers checkCompletion.
    // getTodayKey() now returns the day 2 key; storage has no flag for it.
    const completedAfterMidnight = await simulateFocusCheck();

    // Banner must be visible: today's mission is not yet done
    expect(completedAfterMidnight).toBe(false);
    expect(isBannerHidden(completedAfterMidnight)).toBe(false);
  });

  it('shows the rendered banner after a background → active AppState cycle across midnight', async () => {
    const yesterday = new Date('2026-08-12T23:59:00.000Z');
    const today = new Date('2026-08-13T00:01:00.000Z');
    const yesterdayKey = keyForDate(yesterday);

    jest.setSystemTime(yesterday);
    (AsyncStorage.getItem as jest.Mock).mockImplementation(async (key: string) => (
      key === yesterdayKey ? '1' : null
    ));

    await render(React.createElement(MissionNudgeBanner));

    // Establish the hidden, yesterday-completed state through AppState alone.
    await act(async () => {
      appState.emit('change', 'active');
      await Promise.resolve();
    });
    expect(screen.queryByText("TODAY'S MISSION PENDING")).toBeNull();
    expect(AsyncStorage.getItem).toHaveBeenCalledTimes(1);

    jest.setSystemTime(today);

    await act(() => {
      appState.emit('change', 'background');
    });
    expect(AsyncStorage.getItem).toHaveBeenCalledTimes(1);

    // The phone wakes after midnight: only the active AppState transition
    // should cause the component to read today's key and reveal the banner.
    await act(async () => {
      appState.emit('change', 'active');
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(screen.getByText("TODAY'S MISSION PENDING")).toBeTruthy();
    });
    expect(AsyncStorage.getItem).toHaveBeenLastCalledWith(
      'completed_mission_2026-08-13',
    );
  });

  it('reads the day-2 key after midnight, not the day-1 key', async () => {
    // Pin to day 1
    jest.setSystemTime(new Date('2026-08-12T23:59:00.000Z'));
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);

    await simulateFocusCheck(); // key resolved here is day-1

    // Advance past midnight
    jest.setSystemTime(new Date('2026-08-13T00:01:00.000Z'));

    await simulateFocusCheck(); // key resolved here must be day-2

    const calls = (AsyncStorage.getItem as jest.Mock).mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls[0][0]).toContain('2026-08-12');
    expect(calls[1][0]).toContain('2026-08-13');
  });

  it('hides the banner after midnight if the user also completed today\'s mission', async () => {
    const day2 = new Date('2026-08-13T00:01:00.000Z');
    jest.setSystemTime(day2);

    const todayKey = keyForDate(day2);

    // User has already completed today's mission (e.g. right after midnight)
    (AsyncStorage.getItem as jest.Mock).mockImplementation(async (key: string) => {
      return key === todayKey ? '1' : null;
    });

    const completed = await simulateFocusCheck();

    expect(completed).toBe(true);
    expect(isBannerHidden(completed)).toBe(true);
  });

});
