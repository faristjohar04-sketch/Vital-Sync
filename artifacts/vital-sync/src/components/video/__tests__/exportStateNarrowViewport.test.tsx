/**
 * @vitest-environment jsdom
 *
 * Export-state narrow-viewport layout regression tests
 *
 * Renders VideoPage at 320×480 and 375×500 in both 'exporting' and 'error'
 * states and asserts:
 *  a) the Export button is still in the DOM and reachable (no hidden ancestor)
 *  b) the extra UI rows rendered in each state are present and carry the
 *     expected Tailwind classes that bound their height
 *
 * Mocking strategy (mirrors filenamePreviewDuringExport.test.tsx):
 *  - framer-motion  → minimal MotionValue stub; no animations
 *  - VideoTemplate  → simple <div data-testid="video-template" />
 *  - canvasExporter → exportPulseVideo is vi.fn() so it can be overridden
 *                     per test (never-resolve for 'exporting', reject for 'error')
 *  - ResizeObserver → no-op shim
 *  - rAF/cAF       → completely silent (never fires callbacks) — prevents the
 *                     recursive animation loop from OOMing under act()
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent, act } from '@testing-library/react';
import React from 'react';

// ── Mocks ─────────────────────────────────────────────────────────────────────

vi.mock('framer-motion', () => ({
  useMotionValue: (initial: number) => ({
    get: () => initial,
    set: () => {},
    on: () => () => {},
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

vi.mock('../VideoTemplate', () => ({
  default: () => React.createElement('div', { 'data-testid': 'video-template' }),
}));

vi.mock('@/lib/video/canvasExporter', () => ({
  pickMimeType:      () => 'video/webm',
  exportPulseVideo:  vi.fn(() => new Promise(() => { /* never resolves — default */ })),
  loadImage:         () =>
    Promise.resolve({ naturalWidth: 100, naturalHeight: 100 } as HTMLImageElement),
  renderFrame:       () => {},
  RENDERER_DEFAULTS: { titleWords: ['Vital', 'Sync'] as [string, string], tagline: 'STAY IN SYNC.' },
}));

vi.mock('@/lib/video', () => ({
  useVideoPlayer: () => ({ currentTime: 0, isPlaying: false }),
  useSceneTimer:  () => ({ elapsed: 0 }),
}));

import { exportPulseVideo } from '@/lib/video/canvasExporter';

// ── Helpers ───────────────────────────────────────────────────────────────────

const LS_KEY = 'vsExportPanelCollapsed';

function setViewport(width: number, height: number) {
  Object.defineProperty(window, 'innerWidth',  { writable: true, configurable: true, value: width  });
  Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: height });
  window.dispatchEvent(new Event('resize'));
}

/**
 * Walk the DOM tree upward from el and assert no ancestor is hidden.
 */
function assertNotHidden(el: Element, label: string) {
  let node: Element | null = el;
  while (node && node !== document.body) {
    const style = window.getComputedStyle(node as HTMLElement);
    expect(style.display,    `${label}: display:none on <${node.tagName.toLowerCase()}>`).not.toBe('none');
    expect(style.visibility, `${label}: visibility:hidden on <${node.tagName.toLowerCase()}>`).not.toBe('hidden');
    expect(node.getAttribute('aria-hidden'), `${label}: aria-hidden=true on <${node.tagName.toLowerCase()}>`).not.toBe('true');
    node = node.parentElement;
  }
}

/**
 * Render VideoPage and click the Export button.
 * With the default mock (never-resolves), the component stays in 'exporting'.
 */
async function renderAndClickExport() {
  const { default: VideoPage } = await import('../VideoPage');
  await act(async () => { render(React.createElement(VideoPage)); });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /export pulse animation/i }));
  });
}

// ── Setup / teardown ──────────────────────────────────────────────────────────

beforeEach(() => {
  window.ResizeObserver = class {
    observe()    {}
    unobserve()  {}
    disconnect() {}
  };

  // Completely silent rAF/cAF — never fires callbacks.
  // Prevents the recursive animation loop from causing heap exhaustion under act().
  let rafId = 0;
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => ++rafId);
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});

  localStorage.removeItem(LS_KEY);
  localStorage.removeItem('vsBrandWord1');
  localStorage.removeItem('vsBrandWord2');
  localStorage.removeItem('vsBrandTagline');

  // Reset to default never-resolving implementation before each test
  vi.mocked(exportPulseVideo).mockImplementation(() => new Promise(() => {}));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// ═════════════════════════════════════════════════════════════════════════════
// 1. exportState='exporting' at 320×480
//    Asserts the Export button, progress bar, filename preview, and countdown
//    text are all in the DOM and reachable (no hidden ancestor).
// ═════════════════════════════════════════════════════════════════════════════

describe('exportState=exporting — 320×480 viewport', () => {
  beforeEach(() => setViewport(320, 480));

  it('Export button is in the DOM and not inside a hidden ancestor while exporting', async () => {
    await renderAndClickExport();
    const btn = screen.getByRole('button', { name: /export pulse animation/i });
    expect(btn).toBeTruthy();
    assertNotHidden(btn, 'Export button (exporting, 320×480)');
  });

  it('progress bar track (h-1) is rendered and carries the 4px height class', async () => {
    await renderAndClickExport();
    // The progress bar outer <div> has class "h-1 rounded-full"
    const track = document.querySelector('.h-1.rounded-full');
    expect(track, 'progress bar .h-1.rounded-full must be in DOM while exporting').not.toBeNull();
    expect((track as HTMLElement).className).toMatch(/\bh-1\b/);
  });

  it('filename preview is rendered below the progress bar while exporting', async () => {
    await renderAndClickExport();
    // previewFilename contains the format and extension — matches .mp4 or .webm
    const preview = screen.queryByText(/pulse-(landscape|portrait)\.(mp4|webm)/i);
    expect(preview, 'filename preview must be in DOM while exporting').not.toBeNull();
  });

  it('countdown text ("remaining" or "finishing") is rendered while exporting', async () => {
    await renderAndClickExport();
    const countdown = screen.queryByText(/remaining|finishing/i);
    expect(countdown, 'countdown text must be in DOM while exporting').not.toBeNull();
  });

  it('branding inputs are absent (panel auto-collapses at 480px < 500px threshold)', async () => {
    await renderAndClickExport();
    expect(screen.queryByText(/app branding/i)).toBeNull();
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 2. exportState='exporting' at 375×500
// ═════════════════════════════════════════════════════════════════════════════

describe('exportState=exporting — 375×500 viewport', () => {
  beforeEach(() => setViewport(375, 500));

  it('Export button is in the DOM and not inside a hidden ancestor while exporting', async () => {
    await renderAndClickExport();
    const btn = screen.getByRole('button', { name: /export pulse animation/i });
    expect(btn).toBeTruthy();
    assertNotHidden(btn, 'Export button (exporting, 375×500)');
  });

  it('progress bar track (h-1) is rendered and carries the 4px height class', async () => {
    await renderAndClickExport();
    const track = document.querySelector('.h-1.rounded-full');
    expect(track, 'progress bar .h-1.rounded-full must be in DOM while exporting').not.toBeNull();
    expect((track as HTMLElement).className).toMatch(/\bh-1\b/);
  });

  it('filename preview is rendered below the progress bar while exporting', async () => {
    await renderAndClickExport();
    const preview = screen.queryByText(/pulse-(landscape|portrait)\.(mp4|webm)/i);
    expect(preview, 'filename preview must be in DOM while exporting').not.toBeNull();
  });

  it('countdown text ("remaining" or "finishing") is rendered while exporting', async () => {
    await renderAndClickExport();
    const countdown = screen.queryByText(/remaining|finishing/i);
    expect(countdown, 'countdown text must be in DOM while exporting').not.toBeNull();
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 3. exportState='error' at 320×480
//    Asserts the Export button and error detail paragraph are both in the DOM.
//    The error paragraph must carry line-clamp-2 to guarantee the panel never
//    grows taller than two text lines regardless of the error message length.
// ═════════════════════════════════════════════════════════════════════════════

const ERR_MSG = 'MediaRecorder is not supported in this browser environment';

describe('exportState=error — 320×480 viewport', () => {
  beforeEach(() => {
    setViewport(320, 480);
    vi.mocked(exportPulseVideo).mockImplementation(() =>
      Promise.reject(new Error(ERR_MSG)),
    );
  });

  async function renderAndTriggerError() {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    await renderAndClickExport();
    // Allow the rejection to be caught and state to update
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    consoleSpy.mockRestore();
  }

  it('Export button is in the DOM and not inside a hidden ancestor after an error', async () => {
    await renderAndTriggerError();
    const btn = screen.getByRole('button', { name: /export pulse animation/i });
    expect(btn).toBeTruthy();
    assertNotHidden(btn, 'Export button (error, 320×480)');
  });

  it('error detail paragraph is rendered in the DOM after a failed export', async () => {
    await renderAndTriggerError();
    const errEl = screen.queryByText(new RegExp(ERR_MSG.slice(0, 20), 'i'));
    expect(errEl, 'error detail <p> must be in DOM after export failure').not.toBeNull();
  });

  it('error detail paragraph carries line-clamp-2 — height bounded to ≤ 2 lines', async () => {
    await renderAndTriggerError();
    const errEl = screen.queryByText(new RegExp(ERR_MSG.slice(0, 20), 'i')) as HTMLElement | null;
    expect(errEl, 'error detail <p> must be in DOM').not.toBeNull();
    // line-clamp-2 ensures at most two lines of text, bounding the row height
    // to ~32 px so the Export button above cannot be pushed off-screen.
    expect(errEl!.className).toMatch(/\bline-clamp-2\b/);
  });

  it('Export button and error detail co-exist — button is not removed from DOM by the error row', async () => {
    await renderAndTriggerError();
    expect(screen.getByRole('button', { name: /export pulse animation/i })).toBeTruthy();
    expect(screen.queryByText(new RegExp(ERR_MSG.slice(0, 20), 'i'))).not.toBeNull();
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 4. exportState='error' at 375×500
// ═════════════════════════════════════════════════════════════════════════════

describe('exportState=error — 375×500 viewport', () => {
  beforeEach(() => {
    setViewport(375, 500);
    vi.mocked(exportPulseVideo).mockImplementation(() =>
      Promise.reject(new Error(ERR_MSG)),
    );
  });

  async function renderAndTriggerError() {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    await renderAndClickExport();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    consoleSpy.mockRestore();
  }

  it('Export button is in the DOM and not inside a hidden ancestor after an error', async () => {
    await renderAndTriggerError();
    const btn = screen.getByRole('button', { name: /export pulse animation/i });
    expect(btn).toBeTruthy();
    assertNotHidden(btn, 'Export button (error, 375×500)');
  });

  it('error detail paragraph is rendered in the DOM after a failed export', async () => {
    await renderAndTriggerError();
    const errEl = screen.queryByText(new RegExp(ERR_MSG.slice(0, 20), 'i'));
    expect(errEl, 'error detail <p> must be in DOM after export failure').not.toBeNull();
  });

  it('error detail paragraph carries line-clamp-2 — height bounded to ≤ 2 lines', async () => {
    await renderAndTriggerError();
    const errEl = screen.queryByText(new RegExp(ERR_MSG.slice(0, 20), 'i')) as HTMLElement | null;
    expect(errEl, 'error detail <p> must be in DOM').not.toBeNull();
    expect(errEl!.className).toMatch(/\bline-clamp-2\b/);
  });

  it('Export button and error detail co-exist — button is not removed from DOM by the error row', async () => {
    await renderAndTriggerError();
    expect(screen.getByRole('button', { name: /export pulse animation/i })).toBeTruthy();
    expect(screen.queryByText(new RegExp(ERR_MSG.slice(0, 20), 'i'))).not.toBeNull();
  });
});
