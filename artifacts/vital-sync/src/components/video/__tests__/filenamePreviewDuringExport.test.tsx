/**
 * @vitest-environment jsdom
 *
 * Filename-preview visibility during export regression tests — Task 105
 *
 * Confirms the filename preview `<p>` element (the live `previewFilename`
 * string shown below the export button) follows these rules:
 *
 *  • exportState === 'exporting': ALWAYS present regardless of panelCollapsed.
 *    On very narrow windows the export panel auto-collapses to free screen
 *    space, but the filename preview must survive that collapse so the user can
 *    always see what file is being written.
 *
 *  • exportState === 'idle' / 'done': present only when panel is expanded
 *    (!panelCollapsed) — unchanged from pre-task behaviour.
 *
 * Mocking strategy (mirrors compactBarLayout.test.tsx):
 *  - framer-motion  → minimal MotionValue stub; no animations
 *  - VideoTemplate  → simple <div data-testid="video-template" />
 *  - canvasExporter → exportPulseVideo returns a never-resolving promise so the
 *                     component stays frozen in the 'exporting' state
 *  - ResizeObserver → no-op shim (jsdom doesn't implement it)
 *  - rAF/cAF       → silent no-op shims to prevent microtask OOM when
 *                     act() flushes the queue (the animation loop calls rAF
 *                     recursively; firing callbacks via microtasks causes heap
 *                     exhaustion when act() is used)
 *
 * Extension note: jsdom has no MediaRecorder, so detectContainer() returns null
 * and previewFilename uses the ".mp4" fallback. All regex patterns match either
 * ".mp4" or ".webm" to stay container-independent.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent, act } from '@testing-library/react';
import React from 'react';

// ── Mocks (hoisted before imports by vitest) ──────────────────────────────────

vi.mock('framer-motion', () => ({
  useMotionValue: (initial: number) => ({
    get: () => initial,
    set: () => {},
    on: () => () => {},
    destroy: () => {},
  }),
  motion: {
    div: 'div',
    canvas: 'canvas',
    span: 'span',
    p: 'p',
    svg: 'svg',
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) =>
    React.createElement(React.Fragment, null, children),
  useTransform: () => ({ get: () => 0, set: () => {} }),
  useMotionValueEvent: () => {},
  animate: () => ({ stop: () => {}, then: () => {} }),
  useScroll: () => ({ scrollY: { get: () => 0 } }),
}));

vi.mock('../VideoTemplate', () => ({
  default: () => React.createElement('div', { 'data-testid': 'video-template' }),
}));

/**
 * exportPulseVideo returns a promise that never resolves so the component
 * remains frozen in exportState === 'exporting' for the entire test.
 */
vi.mock('@/lib/video/canvasExporter', () => ({
  pickMimeType:      () => 'video/webm',
  exportPulseVideo:  () => new Promise(() => { /* never resolves */ }),
  loadImage:         () => Promise.resolve({ naturalWidth: 100, naturalHeight: 100 } as HTMLImageElement),
  renderFrame:       () => {},
  RENDERER_DEFAULTS: { titleWords: ['Vital', 'Sync'] as [string, string], tagline: 'STAY IN SYNC.' },
}));

vi.mock('@/lib/video', () => ({
  useVideoPlayer: () => ({ currentTime: 0, isPlaying: false }),
  useSceneTimer:  () => ({ elapsed: 0 }),
}));

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Force window.innerWidth / window.innerHeight to a specific viewport size. */
function setViewport(width: number, height: number) {
  Object.defineProperty(window, 'innerWidth',  { writable: true, configurable: true, value: width  });
  Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: height });
  window.dispatchEvent(new Event('resize'));
}

/** localStorage key matching VideoPage.tsx */
const LS_KEY = 'vsExportPanelCollapsed';

/**
 * Render VideoPage and click the Export button to transition to
 * exportState === 'exporting'. exportPulseVideo never resolves so the
 * component stays in that state for the life of the test.
 */
async function renderAndStartExport() {
  const { default: VideoPage } = await import('../VideoPage');
  let result!: ReturnType<typeof render>;
  await act(async () => {
    result = render(React.createElement(VideoPage));
  });
  const exportBtn = screen.getByRole('button', { name: /export pulse animation/i });
  await act(async () => {
    fireEvent.click(exportBtn);
  });
  return result;
}

// ── Setup / teardown ──────────────────────────────────────────────────────────

beforeEach(() => {
  // no-op ResizeObserver (not in jsdom)
  window.ResizeObserver = class {
    observe()    {}
    unobserve()  {}
    disconnect() {}
  };

  // Completely silent rAF/cAF — never fires callbacks.
  // The animation loop calls rAF recursively; microtask-based firing causes OOM
  // when act() drains the queue, so we suppress all callbacks entirely.
  let rafId = 0;
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => ++rafId);
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});

  // Clean localStorage between tests
  localStorage.removeItem(LS_KEY);
  localStorage.removeItem('vsBrandWord1');
  localStorage.removeItem('vsBrandWord2');
  localStorage.removeItem('vsBrandTagline');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// ── Query helpers ─────────────────────────────────────────────────────────────

/** Returns the filename preview element, or null if not in the DOM. */
const queryFilenamePreview = () =>
  screen.queryByText(/pulse-landscape\.(mp4|webm)/i);

// ═════════════════════════════════════════════════════════════════════════════
// 1. Standard desktop (1280×800) — panel naturally expanded
//    filename preview MUST be visible during export
// ═════════════════════════════════════════════════════════════════════════════
describe('standard desktop viewport (1280×800) — panel expanded', () => {
  beforeEach(() => setViewport(1280, 800));

  it('export button enters the rendering state after click', async () => {
    await renderAndStartExport();
    const btn = screen.getByRole('button', { name: /export pulse animation/i });
    expect(btn.textContent).toMatch(/rendering/i);
  });

  it('filename preview is present in the DOM while exporting', async () => {
    await renderAndStartExport();
    expect(queryFilenamePreview()).not.toBeNull();
  });

  it('filename preview shows a known video file extension', async () => {
    await renderAndStartExport();
    // previewFilename always ends in .mp4 or .webm
    expect(screen.queryByText(/\.(mp4|webm)$/i)).not.toBeNull();
  });

  it('filename preview is not inside a hidden ancestor while exporting', async () => {
    await renderAndStartExport();
    const preview = queryFilenamePreview() as HTMLElement | null;
    expect(preview).not.toBeNull();

    let el: Element | null = preview;
    while (el && el !== document.body) {
      const style = window.getComputedStyle(el as HTMLElement);
      expect(style.display,    `display:none on <${el.tagName.toLowerCase()}>`).not.toBe('none');
      expect(style.visibility, `visibility:hidden on <${el.tagName.toLowerCase()}>`).not.toBe('hidden');
      el = el.parentElement;
    }
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 2. Narrowest supported window (320×480) — panel AUTO-COLLAPSED
//    filename preview MUST still be visible during export
//    (the fix: exporting state bypasses the !panelCollapsed guard)
// ═════════════════════════════════════════════════════════════════════════════
describe('narrowest viewport (320×480) — panel auto-collapsed', () => {
  beforeEach(() => setViewport(320, 480));

  it('panel is auto-collapsed (branding inputs are hidden)', async () => {
    await renderAndStartExport();
    // The branding section only renders when the panel is expanded
    expect(screen.queryByText(/app branding/i)).toBeNull();
  });

  it('filename preview is STILL present during export despite auto-collapsed panel', async () => {
    // 480 < 500 (SHORT_VIEWPORT_PX) → panelCollapsed is true by default.
    // The filename must nonetheless be visible so the user can see which
    // file is being rendered.
    await renderAndStartExport();

    const btn = screen.getByRole('button', { name: /export pulse animation/i });
    expect(btn.textContent).toMatch(/rendering/i);

    expect(queryFilenamePreview()).not.toBeNull();
  });

  it('filename preview is not hidden by a display:none or visibility:hidden ancestor on narrow window', async () => {
    await renderAndStartExport();
    const preview = queryFilenamePreview() as HTMLElement | null;
    expect(preview).not.toBeNull();

    let el: Element | null = preview;
    while (el && el !== document.body) {
      const style = window.getComputedStyle(el as HTMLElement);
      expect(style.display,    `display:none on <${el.tagName.toLowerCase()}>`).not.toBe('none');
      expect(style.visibility, `visibility:hidden on <${el.tagName.toLowerCase()}>`).not.toBe('hidden');
      el = el.parentElement;
    }
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 3. Stored panelCollapsed=true (user manually collapsed the panel)
//    filename preview MUST be visible during export regardless of user pref
// ═════════════════════════════════════════════════════════════════════════════
describe('stored panelCollapsed=true at desktop width', () => {
  beforeEach(() => {
    localStorage.setItem(LS_KEY, 'true');
    setViewport(1280, 800);
  });

  it('filename preview is present during export even when the user collapsed the panel', async () => {
    await renderAndStartExport();

    const btn = screen.getByRole('button', { name: /export pulse animation/i });
    expect(btn.textContent).toMatch(/rendering/i);

    expect(queryFilenamePreview()).not.toBeNull();
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 4. Stored panelCollapsed=false at narrow viewport
//    filename preview MUST be visible (same as any other exporting case)
// ═════════════════════════════════════════════════════════════════════════════
describe('stored panelCollapsed=false at narrow viewport (320×480)', () => {
  beforeEach(() => {
    localStorage.setItem(LS_KEY, 'false');
    setViewport(320, 480);
  });

  it('filename preview is present during export when user explicitly keeps panel expanded', async () => {
    await renderAndStartExport();

    const btn = screen.getByRole('button', { name: /export pulse animation/i });
    expect(btn.textContent).toMatch(/rendering/i);

    expect(queryFilenamePreview()).not.toBeNull();
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 5. Idle state — filename preview visibility follows !panelCollapsed (unchanged)
// ═════════════════════════════════════════════════════════════════════════════
describe('idle state — !panelCollapsed guard remains in effect', () => {
  it('filename preview is visible at idle when panel is expanded (1280×800)', async () => {
    setViewport(1280, 800);
    const { default: VideoPage } = await import('../VideoPage');
    await act(async () => { render(React.createElement(VideoPage)); });

    // At idle, panel is expanded → filename is shown
    expect(queryFilenamePreview()).not.toBeNull();
  });

  it('filename preview is hidden at idle when panel is auto-collapsed (320×480)', async () => {
    setViewport(320, 480);
    const { default: VideoPage } = await import('../VideoPage');
    await act(async () => { render(React.createElement(VideoPage)); });

    // At idle, panel is collapsed → filename is hidden
    expect(queryFilenamePreview()).toBeNull();
  });
});
