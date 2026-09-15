/**
 * @vitest-environment jsdom
 *
 * Crossing-tooltip regression tests — Task 128
 *
 * Verifies two invariants of the crossing tooltip in VideoTemplate:
 *
 *  1. LOOP RESET: When animTime jumps from near 10 s back to near 0 s,
 *     crossingTooltip must stay null — no ghost tooltip appears, not even
 *     transiently.  Absence is checked synchronously after the loop-reset
 *     frame, before any timers advance, so a regression that sets the tooltip
 *     and relies on the 1 s auto-dismiss to clean it up cannot hide here.
 *
 *  2. SCRUB GUARD: When the user starts scrubbing (scrubTime changes from null
 *     to a number), any pending crossing tooltip is immediately dismissed and
 *     its timer is cancelled.  Cancellation is proven structurally: after
 *     scrubbing ends a second crossing is triggered (starting a new 1 s timer),
 *     and then fake time is advanced past the original timer's deadline but
 *     short of the new timer's deadline — the new tooltip must still be visible,
 *     which is only possible if the old timer was cancelled rather than left
 *     running (an uncancelled stale timer would have already dismissed it).
 *
 * Mocking strategy:
 *  - framer-motion: capture the `useMotionValueEvent` callback so tests can
 *    drive animTime changes directly without a real animation loop.
 *    `useTransform` returns a stable stub MotionValue.
 *    `AnimatePresence` passes children through so tooltip DOM nodes are visible.
 *    `motion.*` elements render as plain HTML so we can query the DOM.
 *  - useVideoPlayer: always returns scene 0 (only scene in the component).
 *  - Scene1: renders null — the scene content is irrelevant to tooltip tests.
 *  - ResizeObserver: no-op shim (jsdom doesn't implement it).
 *  - rAF/cAF: assigned as no-op globals (jsdom doesn't define them; vi.spyOn
 *    would throw "property not defined").
 *
 * The `useMotionValueEvent` mock captures every registered "change" handler.
 * Tests call `fireAnimTimeChange(t)` to invoke the handler, which updates
 * `prevTimeRef` and may call `setCrossingTooltip` — exactly as in production.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, cleanup } from '@testing-library/react';
import React from 'react';

// ── Capture the useMotionValueEvent "change" handler ─────────────────────────
// We keep a ref to the most-recently registered handler so each test can drive
// animTime changes without a real MotionValue.

type ChangeHandler = (t: number) => void;
let capturedChangeHandler: ChangeHandler | null = null;

vi.mock('framer-motion', () => {
  const AnimatePresence = ({ children }: { children: React.ReactNode }) =>
    React.createElement(React.Fragment, null, children);

  // Proxy that renders any motion.X as the matching plain HTML element.
  const motion = new Proxy(
    {},
    {
      get: (_target, tag: string) => {
        const El = ({
          children,
          initial: _i,
          animate: _a,
          exit: _e,
          transition: _tr,
          ...domProps
        }: React.HTMLAttributes<HTMLElement> & {
          children?: React.ReactNode;
          initial?: unknown;
          animate?: unknown;
          exit?: unknown;
          transition?: unknown;
        }) =>
          React.createElement(
            tag,
            domProps as React.HTMLAttributes<HTMLElement>,
            children,
          );
        El.displayName = `motion.${tag}`;
        return El;
      },
    },
  );

  return {
    useMotionValue: (initial: number) => ({
      get: () => initial,
      set: () => {},
      on: () => () => {},
      destroy: () => {},
    }),
    useTransform: () => ({ get: () => '0%', set: () => {} }),
    useMotionValueEvent: vi.fn((_mv: unknown, event: string, cb: ChangeHandler) => {
      if (event === 'change') {
        capturedChangeHandler = cb;
      }
    }),
    animate: vi.fn(() => ({ stop: () => {}, then: () => {} })),
    AnimatePresence,
    motion,
  };
});

// ── Mock scene and player — irrelevant to tooltip tests ───────────────────────

vi.mock('@/lib/video', () => ({
  useVideoPlayer: () => ({ currentScene: 0 }),
}));

vi.mock('../video_scenes/Scene1', () => ({
  Scene1: () => null,
}));

// ── DOM shims ─────────────────────────────────────────────────────────────────

beforeEach(() => {
  capturedChangeHandler = null;

  // ResizeObserver shim
  (globalThis as Record<string, unknown>).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };

  // rAF/cAF: jsdom doesn't define these in node environment; assign directly.
  (globalThis as Record<string, unknown>).requestAnimationFrame = (
    _cb: FrameRequestCallback,
  ) => 0;
  (globalThis as Record<string, unknown>).cancelAnimationFrame = (
    _id: number,
  ) => {};

  // Fake timers let us control setTimeout / clearTimeout precisely.
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

// ── Import AFTER mocks are registered ─────────────────────────────────────────
const { default: VideoTemplate } = await import('../VideoTemplate');

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Stable no-op MotionValue passed as the animTime prop. */
const makeAnimTimeMV = () => ({
  get: () => 0,
  set: () => {},
  on: () => () => {},
  destroy: () => {},
});

/**
 * Invoke the captured `useMotionValueEvent` "change" callback.
 * Throws if the handler was not yet registered (component not mounted).
 */
function fireAnimTimeChange(t: number) {
  if (!capturedChangeHandler)
    throw new Error(
      'useMotionValueEvent handler not captured — component not mounted?',
    );
  capturedChangeHandler(t);
}

// ─────────────────────────────────────────────────────────────────────────────
// Suite 1 — Loop reset: tooltip must never appear, not even transiently
// ─────────────────────────────────────────────────────────────────────────────

describe('crossing tooltip — loop reset (animTime jumps from ~10 s back to ~0 s)', () => {
  it('no tooltip label is in the DOM immediately after a 9.98 → 0.1 loop reset', () => {
    const mv = makeAnimTimeMV();
    render(
      <VideoTemplate
        animTime={mv as never}
        scrubTime={null}
        onScrub={() => {}}
      />,
    );

    act(() => {
      // Drive prevTimeRef through a full pass so it ends near 10 s.
      fireAnimTimeChange(2.05); // crosses 2 s snap → tooltip set (expected)
      fireAnimTimeChange(4.05); // crosses 4 s snap
      fireAnimTimeChange(9.05); // crosses 9 s snap — prevTimeRef now ~9.05
      fireAnimTimeChange(9.98); // approaching loop end — prevTimeRef now ~9.98
    });

    // Advance timers to clear any in-flight tooltips from the first pass.
    act(() => { vi.runAllTimers(); });

    act(() => {
      // ── Loop reset ── : prev=9.98 → current=0.1, no snap point crossed.
      fireAnimTimeChange(0.1);
    });

    // Check BEFORE advancing any timers — a transient tooltip dismissed by its
    // own 1 s auto-timer would still be visible here.
    const snapLabels = ['Title in', 'Tagline in', 'Fade out'];
    for (const label of snapLabels) {
      expect(screen.queryByText(label)).toBeNull();
    }

    // Additional: even after timers run, still nothing.
    act(() => { vi.runAllTimers(); });
    for (const label of snapLabels) {
      expect(screen.queryByText(label)).toBeNull();
    }
  });

  it('no tooltip appears immediately after a 10 → 0.05 canonical loop reset', () => {
    const mv = makeAnimTimeMV();
    render(
      <VideoTemplate
        animTime={mv as never}
        scrubTime={null}
        onScrub={() => {}}
      />,
    );

    act(() => {
      fireAnimTimeChange(10); // drive prevTimeRef to 10 (end of clip)
    });

    // Drain any tooltip that may have been set while crossing snap points.
    act(() => { vi.runAllTimers(); });

    act(() => {
      fireAnimTimeChange(0.05); // canonical loop reset: prev=10 > all snap points
    });

    // Synchronous absence check — must pass before any timers advance.
    const snapLabels = ['Title in', 'Tagline in', 'Fade out'];
    for (const label of snapLabels) {
      expect(screen.queryByText(label)).toBeNull();
    }
  });

  it('no tooltip appears immediately after a mid-clip loop (prev=8.95 → current=0.05)', () => {
    // prev=8.95 < snapT=9, but current=0.05 < snapT=9 so `current >= snapT`
    // is false — no crossing fires even though prev is below the 9 s snap.
    const mv = makeAnimTimeMV();
    render(
      <VideoTemplate
        animTime={mv as never}
        scrubTime={null}
        onScrub={() => {}}
      />,
    );

    act(() => {
      fireAnimTimeChange(8.95); // prevTimeRef → 8.95
    });
    act(() => { vi.runAllTimers(); }); // drain any earlier tooltip

    act(() => {
      fireAnimTimeChange(0.05); // loop reset: prev=8.95 < 9, current=0.05 < 9
    });

    // Synchronous check — before timers advance.
    expect(screen.queryByText('Fade out')).toBeNull();
  });

  it('crossing tooltip IS shown during normal forward playback (sanity check)', () => {
    // Confirms the tooltip mechanism works at all — otherwise the loop-reset
    // null assertions above would be vacuously true (tooltip never shows, ever).
    const mv = makeAnimTimeMV();
    render(
      <VideoTemplate
        animTime={mv as never}
        scrubTime={null}
        onScrub={() => {}}
      />,
    );

    act(() => {
      fireAnimTimeChange(1.9); // prevTimeRef → 1.9
      fireAnimTimeChange(2.05); // crosses 2 s → setCrossingTooltip({ label: 'Title in' })
    });

    // The tooltip should now be visible (1 s auto-dismiss timer has NOT fired yet).
    expect(screen.queryByText('Title in')).not.toBeNull();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Suite 2 — Scrub guard: timer is actively cancelled, not just coincidentally absent
// ─────────────────────────────────────────────────────────────────────────────

describe('crossing tooltip — timer cancelled when scrubbing starts during auto-play', () => {
  it('tooltip disappears immediately when scrubTime changes from null to a value', () => {
    const mv = makeAnimTimeMV();
    const { rerender } = render(
      <VideoTemplate
        animTime={mv as never}
        scrubTime={null}
        onScrub={() => {}}
      />,
    );

    // Trigger a crossing so the tooltip is visible (1 s timer starts).
    act(() => {
      fireAnimTimeChange(1.9);
      fireAnimTimeChange(2.05); // 'Title in' tooltip now shown
    });
    expect(screen.queryByText('Title in')).not.toBeNull();

    // User grabs the scrubber — scrubTime changes from null to a value.
    act(() => {
      rerender(
        <VideoTemplate
          animTime={mv as never}
          scrubTime={3.5}
          onScrub={() => {}}
        />,
      );
    });

    // Tooltip must be gone immediately (useEffect clears it synchronously).
    expect(screen.queryByText('Title in')).toBeNull();
  });

  it('stale dismiss timer is cancelled — second tooltip survives until its own deadline', () => {
    // Structural proof that clearTimeout was called:
    //   T=0   : crossing fires → tooltip A appears, timer A starts (1000 ms)
    //   T=300 : scrubbing starts → tooltip cleared, timer A MUST be cancelled
    //   T=300 : scrubbing stops (scrubTime → null)
    //   T=300 : second crossing fires → tooltip B appears, timer B starts (1000 ms)
    //   T=1100: advance past timer A's original T=0+1000 ms deadline
    //           → tooltip B must still be visible (timer B fires at T=300+1000=1300)
    //   If timer A were NOT cancelled, it would have fired at T=1000 and dismissed
    //   tooltip B (setCrossingTooltip(null)), making this assertion fail.

    const mv = makeAnimTimeMV();
    const { rerender } = render(
      <VideoTemplate
        animTime={mv as never}
        scrubTime={null}
        onScrub={() => {}}
      />,
    );

    // T=0: trigger crossing → tooltip A visible, timer A scheduled.
    act(() => {
      fireAnimTimeChange(1.9);
      fireAnimTimeChange(2.05); // 'Title in' tooltip A
    });
    expect(screen.queryByText('Title in')).not.toBeNull();

    // T=300 ms: scrubbing starts → tooltip cleared, timer A cancelled.
    act(() => { vi.advanceTimersByTime(300); });
    act(() => {
      rerender(
        <VideoTemplate
          animTime={mv as never}
          scrubTime={3.5}
          onScrub={() => {}}
        />,
      );
    });
    expect(screen.queryByText('Title in')).toBeNull();

    // T=300 ms: scrubbing ends → back to auto-play.
    act(() => {
      rerender(
        <VideoTemplate
          animTime={mv as never}
          scrubTime={null}
          onScrub={() => {}}
        />,
      );
    });

    // T=300 ms: trigger a second crossing → tooltip B appears, timer B starts.
    act(() => {
      fireAnimTimeChange(3.9);
      fireAnimTimeChange(4.05); // 'Tagline in' tooltip B
    });
    expect(screen.queryByText('Tagline in')).not.toBeNull();

    // T=1100 ms: advance past timer A's original deadline (T=0+1000=1000 ms)
    // but short of timer B's deadline (T=300+1000=1300 ms).
    act(() => { vi.advanceTimersByTime(800); }); // clock now at 1100 ms

    // Tooltip B must STILL be visible — timer A was cancelled and cannot dismiss it.
    // If this fails, it proves the old timer was left running and fired at T=1000.
    expect(screen.queryByText('Tagline in')).not.toBeNull();

    // Confirm tooltip B eventually self-dismisses at its own deadline.
    act(() => { vi.advanceTimersByTime(300); }); // clock now at 1400 ms (past 1300)
    expect(screen.queryByText('Tagline in')).toBeNull();
  });

  it('useMotionValueEvent guard: crossing during scrubbing does not set tooltip', () => {
    // Simulates a race: animTime advances while the user holds the scrubber.
    // The `if (scrubTime !== null) return;` guard must prevent setCrossingTooltip.
    const mv = makeAnimTimeMV();
    render(
      <VideoTemplate
        animTime={mv as never}
        scrubTime={3.5} // already scrubbing
        onScrub={() => {}}
      />,
    );

    act(() => {
      // These values straddle the 4 s snap point, but the handler must return
      // early because scrubTime !== null.
      fireAnimTimeChange(3.9);
      fireAnimTimeChange(4.05);
    });

    expect(screen.queryByText('Tagline in')).toBeNull();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Suite 3 — Auto-dismiss: each crossing gets one full second of visibility
// ─────────────────────────────────────────────────────────────────────────────

describe('crossing tooltip — auto-dismiss timer', () => {
  it('dismisses the tooltip 1 second after a crossing without user interaction', () => {
    const mv = makeAnimTimeMV();
    render(
      <VideoTemplate
        animTime={mv as never}
        scrubTime={null}
        onScrub={() => {}}
      />,
    );

    act(() => {
      fireAnimTimeChange(1.9);
      fireAnimTimeChange(2.05);
    });
    expect(screen.queryByText('Title in')).not.toBeNull();

    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(screen.queryByText('Title in')).toBeNull();
  });

  it('resets the 1 second window when a second crossing occurs', () => {
    const mv = makeAnimTimeMV();
    render(
      <VideoTemplate
        animTime={mv as never}
        scrubTime={null}
        onScrub={() => {}}
      />,
    );

    // T=0: first crossing starts timer A, due at T=1000.
    act(() => {
      fireAnimTimeChange(1.9);
      fireAnimTimeChange(2.05);
    });
    expect(screen.queryByText('Title in')).not.toBeNull();

    // T=500: second crossing clears timer A and starts timer B, due at T=1500.
    act(() => {
      vi.advanceTimersByTime(500);
      fireAnimTimeChange(3.9);
      fireAnimTimeChange(4.05);
    });
    expect(screen.queryByText('Title in')).toBeNull();
    expect(screen.queryByText('Tagline in')).not.toBeNull();

    // T=1000: timer A's former deadline must not dismiss the second tooltip.
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(screen.queryByText('Tagline in')).not.toBeNull();

    // T=1500: timer B reaches its own full 1-second deadline.
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(screen.queryByText('Tagline in')).toBeNull();
  });
});
