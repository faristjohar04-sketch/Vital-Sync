/**
 * @vitest-environment jsdom
 *
 * Compact-bar layout regression tests
 *
 * Renders VideoPage in a real DOM at 320×480 and 375×500 and asserts the
 * Export button and chevron toggle are present, enabled, and not hidden —
 * exactly the layout guarantee described in task 96.
 *
 * Mocking strategy:
 *  - framer-motion  → minimal MotionValue stub; no animations
 *  - VideoTemplate  → simple <div data-testid="video-template" />
 *  - canvasExporter → stub functions; export is never triggered here
 *  - ResizeObserver → no-op shim (jsdom doesn't implement it)
 *  - rAF/cAF       → fast no-op shims to prevent infinite animation loops
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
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

vi.mock('@/lib/video/canvasExporter', () => ({
  pickMimeType:      () => 'video/webm',
  exportPulseVideo:  () => Promise.resolve({ blob: new Blob(), container: 'webm', filename: 'test.webm' }),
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

// ── Setup / teardown ──────────────────────────────────────────────────────────

beforeEach(() => {
  // Provide a no-op ResizeObserver (not implemented in jsdom)
  window.ResizeObserver = class {
    observe()    {}
    unobserve()  {}
    disconnect() {}
  };

  // Provide fast no-op rAF/cAF to prevent animation loops hanging the tests
  let rafId = 0;
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
    // Schedule once via microtask so the component can mount, then stop
    const id = ++rafId;
    Promise.resolve().then(() => cb(performance.now()));
    return id;
  });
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

// ── Import VideoPage AFTER mocks are declared ─────────────────────────────────
// Dynamic import is used so vitest's mock-hoisting has already run by the time
// the module graph is resolved.

async function renderVideoPage() {
  const { default: VideoPage } = await import('../VideoPage');
  return render(React.createElement(VideoPage));
}

// ═════════════════════════════════════════════════════════════════════════════
// 1. 320 × 480 — narrowest phone-sized window
// ═════════════════════════════════════════════════════════════════════════════
describe('320×480 viewport', () => {
  beforeEach(() => setViewport(320, 480));

  it('renders the Export button in the DOM', async () => {
    await renderVideoPage();
    // aria-label is set in VideoPage.tsx on the export button
    const btn = screen.getByRole('button', { name: /export pulse animation/i });
    expect(btn).toBeTruthy();
  });

  it('Export button is not disabled at idle state', async () => {
    await renderVideoPage();
    const btn = screen.getByRole('button', { name: /export pulse animation/i });
    expect((btn as HTMLButtonElement).disabled).toBe(false);
  });

  it('Export button is not inside a hidden element', async () => {
    await renderVideoPage();
    const btn = screen.getByRole('button', { name: /export pulse animation/i });

    // Walk up the DOM tree — none of the ancestors should be display:none or aria-hidden
    let el: Element | null = btn;
    while (el && el !== document.body) {
      const style = window.getComputedStyle(el as HTMLElement);
      expect(style.display,    `ancestor display:none found on <${el.tagName.toLowerCase()}>`).not.toBe('none');
      expect(style.visibility, `ancestor visibility:hidden found on <${el.tagName.toLowerCase()}>`).not.toBe('hidden');
      expect(el.getAttribute('aria-hidden'), `ancestor aria-hidden="true" found on <${el.tagName.toLowerCase()}>`).not.toBe('true');
      el = el.parentElement;
    }
  });

  it('renders the chevron toggle button in the DOM', async () => {
    await renderVideoPage();
    const chevron = screen.getByRole('button', { name: /expand export options|collapse export options/i });
    expect(chevron).toBeTruthy();
  });

  it('chevron toggle is not disabled', async () => {
    await renderVideoPage();
    const chevron = screen.getByRole('button', { name: /expand export options|collapse export options/i });
    expect((chevron as HTMLButtonElement).disabled).toBe(false);
  });

  it('panel is auto-collapsed (height 480 < 500) so branding inputs are hidden', async () => {
    await renderVideoPage();
    // The branding input labels only appear when the panel is expanded
    const brandingLabel = screen.queryByText(/app branding/i);
    expect(brandingLabel).toBeNull(); // hidden in compact mode ✓
  });

  it('chevron shows "Expand" label when panel is collapsed', async () => {
    await renderVideoPage();
    const chevron = screen.getByRole('button', { name: /expand export options/i });
    expect(chevron).toBeTruthy();
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 2. 375 × 500 — narrow phone at the collapse threshold boundary
// ═════════════════════════════════════════════════════════════════════════════
describe('375×500 viewport', () => {
  beforeEach(() => setViewport(375, 500));

  it('renders the Export button in the DOM', async () => {
    await renderVideoPage();
    const btn = screen.getByRole('button', { name: /export pulse animation/i });
    expect(btn).toBeTruthy();
  });

  it('Export button is not disabled at idle state', async () => {
    await renderVideoPage();
    const btn = screen.getByRole('button', { name: /export pulse animation/i });
    expect((btn as HTMLButtonElement).disabled).toBe(false);
  });

  it('Export button is not inside a hidden element', async () => {
    await renderVideoPage();
    const btn = screen.getByRole('button', { name: /export pulse animation/i });

    let el: Element | null = btn;
    while (el && el !== document.body) {
      const style = window.getComputedStyle(el as HTMLElement);
      expect(style.display,    `ancestor display:none on <${el.tagName.toLowerCase()}>`).not.toBe('none');
      expect(style.visibility, `ancestor visibility:hidden on <${el.tagName.toLowerCase()}>`).not.toBe('hidden');
      expect(el.getAttribute('aria-hidden'), `ancestor aria-hidden="true" on <${el.tagName.toLowerCase()}>`).not.toBe('true');
      el = el.parentElement;
    }
  });

  it('renders the chevron toggle button in the DOM', async () => {
    await renderVideoPage();
    const chevron = screen.getByRole('button', { name: /expand export options|collapse export options/i });
    expect(chevron).toBeTruthy();
  });

  it('chevron toggle is not disabled', async () => {
    await renderVideoPage();
    const chevron = screen.getByRole('button', { name: /expand export options|collapse export options/i });
    expect((chevron as HTMLButtonElement).disabled).toBe(false);
  });

  it('panel is expanded (height 500 is not < 500) so branding inputs are visible', async () => {
    await renderVideoPage();
    // At exactly 500px, the threshold is 500 < 500 = false → panel expanded
    const brandingLabel = screen.queryByText(/app branding/i);
    expect(brandingLabel).not.toBeNull(); // visible in expanded mode ✓
  });

  it('chevron shows "Collapse" label when panel is expanded', async () => {
    await renderVideoPage();
    const chevron = screen.getByRole('button', { name: /collapse export options/i });
    expect(chevron).toBeTruthy();
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 3. Stored preference overrides auto-collapse at both viewports
// ═════════════════════════════════════════════════════════════════════════════
describe('stored panelCollapsed preference', () => {
  it('320×480 — stored "false" keeps panel expanded and branding visible', async () => {
    localStorage.setItem(LS_KEY, 'false');
    setViewport(320, 480);
    await renderVideoPage();

    // Panel should be expanded despite narrow height
    const brandingLabel = screen.queryByText(/app branding/i);
    expect(brandingLabel).not.toBeNull();

    // Export button still present
    const btn = screen.getByRole('button', { name: /export pulse animation/i });
    expect(btn).toBeTruthy();
  });

  it('375×500 — stored "true" collapses panel even though height equals threshold', async () => {
    localStorage.setItem(LS_KEY, 'true');
    setViewport(375, 500);
    await renderVideoPage();

    // Panel should be collapsed despite height not being below threshold
    const brandingLabel = screen.queryByText(/app branding/i);
    expect(brandingLabel).toBeNull();

    // Export button still present regardless
    const btn = screen.getByRole('button', { name: /export pulse animation/i });
    expect(btn).toBeTruthy();
  });
});
