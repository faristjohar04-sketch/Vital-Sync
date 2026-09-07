/**
 * @vitest-environment jsdom
 *
 * Expanded-panel scrubberBottomOffset tests — task 119
 *
 * Renders VideoPage at 320×480 with the panel force-expanded (panelCollapsed=false)
 * and asserts:
 *   1. The scrubberBottomOffset prop actually delivered to VideoTemplate is capped
 *      at 60% of viewport height (288 px at 480 px viewport) regardless of how
 *      tall the export panel grows.
 *   2. Heights below the cap are passed through unchanged.
 *
 * Technique:
 *  • VideoTemplate is mocked to record every scrubberBottomOffset it receives.
 *  • ResizeObserver is replaced with a controllable shim that captures the
 *    callback registered by VideoPage's useLayoutEffect, so tests can fire it
 *    with arbitrary panel heights.
 *  • vi.hoisted() ensures both shared objects are defined before the vi.mock()
 *    factories run (vitest hoists vi.mock() calls before module-scope code).
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, cleanup, act } from '@testing-library/react';
import React from 'react';

// ── Hoisted shared state (must exist before vi.mock factories run) ─────────────
const { capturedProps, roState } = vi.hoisted(() => ({
  /** Mutable record of the latest props VideoTemplate received. */
  capturedProps: { scrubberBottomOffset: -1 as number },
  /** Captured ResizeObserver callback so tests can invoke it directly. */
  roState: { callback: null as ResizeObserverCallback | null },
}));

// ── Mocks ─────────────────────────────────────────────────────────────────────

vi.mock('framer-motion', () => ({
  useMotionValue: (initial: number) => ({
    get: () => initial,
    set: () => {},
    on:  () => () => {},
    destroy: () => {},
  }),
  motion: { div: 'div', canvas: 'canvas', span: 'span', p: 'p', svg: 'svg' },
  AnimatePresence: ({ children }: { children: React.ReactNode }) =>
    React.createElement(React.Fragment, null, children),
  useTransform:        () => ({ get: () => 0, set: () => {} }),
  useMotionValueEvent: () => {},
  animate:             () => ({ stop: () => {}, then: () => {} }),
  useScroll:           () => ({ scrollY: { get: () => 0 } }),
}));

/**
 * VideoTemplate mock that records scrubberBottomOffset from every render.
 * Because capturedProps is defined via vi.hoisted(), it is already initialised
 * by the time this factory runs.
 */
vi.mock('../VideoTemplate', () => ({
  default: (props: { scrubberBottomOffset?: number; [k: string]: unknown }) => {
    capturedProps.scrubberBottomOffset = props.scrubberBottomOffset ?? -1;
    return React.createElement('div', { 'data-testid': 'video-template' });
  },
}));

vi.mock('@/lib/video/canvasExporter', () => ({
  pickMimeType:      () => 'video/webm',
  exportPulseVideo:  () =>
    Promise.resolve({ blob: new Blob(), container: 'webm', filename: 'test.webm' }),
  loadImage:  () =>
    Promise.resolve({ naturalWidth: 100, naturalHeight: 100 } as HTMLImageElement),
  renderFrame:       () => {},
  RENDERER_DEFAULTS: {
    titleWords: ['Vital', 'Sync'] as [string, string],
    tagline: 'STAY IN SYNC.',
  },
}));

vi.mock('@/lib/video', () => ({
  useVideoPlayer: () => ({ currentTime: 0, isPlaying: false }),
  useSceneTimer:  () => ({ elapsed: 0 }),
}));

// ── Constants ─────────────────────────────────────────────────────────────────
const LS_KEY          = 'vsExportPanelCollapsed';
const VIEWPORT_HEIGHT = 480;
const MAX_OFFSET      = VIEWPORT_HEIGHT * 0.6; // 288 px

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Fire the captured ResizeObserver callback with a given raw panel height. */
async function fireResizeObserver(rawHeight: number) {
  await act(async () => {
    roState.callback?.(
      [
        {
          contentRect: {
            height: rawHeight,
            width:  288,
            top: 0, left: 0, bottom: rawHeight, right: 288, x: 0, y: 0,
          },
        } as ResizeObserverEntry,
      ],
      {} as ResizeObserver,
    );
  });
}

/** Expected scrubberBottomOffset for a given raw panel height at 480 px viewport. */
function expectedOffset(rawHeight: number): number {
  // Must match VideoPage.tsx line ~131: Math.ceil(h) + 40 + 8
  const stored = Math.ceil(rawHeight) + 40 + 8;
  // Must match VideoPage.tsx line ~193: Math.min(stored, vh * 0.6)
  return Math.min(stored, VIEWPORT_HEIGHT * 0.6);
}

// ── Setup / teardown ──────────────────────────────────────────────────────────

beforeEach(() => {
  Object.defineProperty(window, 'innerWidth',  { writable: true, configurable: true, value: 320 });
  Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: VIEWPORT_HEIGHT });

  /**
   * Controllable ResizeObserver: captures the callback registered by
   * VideoPage's useLayoutEffect so each test can trigger it with arbitrary
   * panel heights — without requiring a real layout engine.
   */
  window.ResizeObserver = class {
    constructor(cb: ResizeObserverCallback) { roState.callback = cb; }
    observe()    {}
    unobserve()  {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;

  // Truly silent rAF/cAF — never fires the callback.
  // The animation loop is irrelevant for these layout prop tests; a live loop
  // would OOM inside act(async) due to microtask cascades.
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 0);
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});

  // Reset shared state between tests
  capturedProps.scrubberBottomOffset = -1;
  roState.callback = null;

  // Force panel expanded so branding inputs, format selector, and Export button
  // all render simultaneously — the scenario this task is guarding.
  localStorage.setItem(LS_KEY, 'false');
  localStorage.removeItem('vsBrandWord1');
  localStorage.removeItem('vsBrandWord2');
  localStorage.removeItem('vsBrandTagline');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

async function renderVideoPage() {
  const { default: VideoPage } = await import('../VideoPage');
  return render(React.createElement(VideoPage));
}

// ═════════════════════════════════════════════════════════════════════════════
// Tests
// ═════════════════════════════════════════════════════════════════════════════

describe('scrubberBottomOffset prop — 320×480, panel expanded', () => {

  it('initial scrubberBottomOffset (no RO measurement) is within the 60% cap', async () => {
    await renderVideoPage();
    // exportPanelHeight starts at 0, so offset = Math.min(0, 288) = 0.
    expect(capturedProps.scrubberBottomOffset).toBeGreaterThanOrEqual(0);
    expect(capturedProps.scrubberBottomOffset).toBeLessThanOrEqual(MAX_OFFSET);
  });

  it('caps scrubberBottomOffset at 288 px when ResizeObserver reports a 400 px panel', async () => {
    await renderVideoPage();

    // Raw height 400 → stored = ceil(400)+40+8 = 448 → capped at 288
    await fireResizeObserver(400);

    expect(capturedProps.scrubberBottomOffset).toBe(MAX_OFFSET);
  });

  it('passes through the exact stored height when the panel is shorter than the 60% cap', async () => {
    await renderVideoPage();

    // Raw height 100 → stored = 100+40+8 = 148; 148 < 288, so result = 148
    await fireResizeObserver(100);

    expect(capturedProps.scrubberBottomOffset).toBe(expectedOffset(100)); // 148
    expect(capturedProps.scrubberBottomOffset).toBeLessThan(MAX_OFFSET);
  });

  it('is exactly 288 when stored panel height equals the cap', async () => {
    await renderVideoPage();

    // stored = MAX_OFFSET exactly: raw = MAX_OFFSET - 48 = 240
    const rawAtCap = MAX_OFFSET - 48; // 240
    await fireResizeObserver(rawAtCap);

    expect(capturedProps.scrubberBottomOffset).toBe(MAX_OFFSET);
  });

  it('never exceeds 60% of viewport for a range of growing panel heights', async () => {
    await renderVideoPage();

    const rawHeights = [0, 50, 100, 150, 200, 240, 300, 400, 480, 600, 1000];

    for (const rawHeight of rawHeights) {
      await fireResizeObserver(rawHeight);

      expect(
        capturedProps.scrubberBottomOffset,
        `scrubberBottomOffset must be ≤ ${MAX_OFFSET} when raw panel height is ${rawHeight}`,
      ).toBeLessThanOrEqual(MAX_OFFSET);

      expect(
        capturedProps.scrubberBottomOffset,
        `scrubberBottomOffset must match expectedOffset(${rawHeight}) = ${expectedOffset(rawHeight)}`,
      ).toBe(expectedOffset(rawHeight));
    }
  });

  it('still delivers the offset to VideoTemplate after multiple consecutive ResizeObserver callbacks', async () => {
    await renderVideoPage();

    // Simulate the panel growing then shrinking (e.g. user edits tagline)
    const sequence = [200, 350, 450, 150, 100];
    for (const rawHeight of sequence) {
      await fireResizeObserver(rawHeight);
      expect(capturedProps.scrubberBottomOffset).toBe(expectedOffset(rawHeight));
      expect(capturedProps.scrubberBottomOffset).toBeLessThanOrEqual(MAX_OFFSET);
    }
  });
});
