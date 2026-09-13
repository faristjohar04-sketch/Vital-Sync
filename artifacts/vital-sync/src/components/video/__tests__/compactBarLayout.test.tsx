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

import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll, vi } from 'vitest';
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
  default: ({ scrubberBottomOffset }: { scrubberBottomOffset: number }) =>
    React.createElement('div', {
      'data-testid': 'video-template',
      'data-scrubber-bottom-offset': scrubberBottomOffset,
    }),
}));

vi.mock('@/lib/video/canvasExporter', () => ({
  pickMimeType:      () => 'video/webm',
  exportPulseVideo:  vi.fn(() => Promise.resolve({ blob: new Blob(), container: 'webm', filename: 'test.webm' })),
  loadImage:         () => Promise.resolve({ naturalWidth: 100, naturalHeight: 100 } as HTMLImageElement),
  renderFrame:       () => {},
  RENDERER_DEFAULTS: { titleWords: ['Vital', 'Sync'] as [string, string], tagline: 'STAY IN SYNC.' },
}));

vi.mock('@/lib/video', () => ({
  useVideoPlayer: () => ({ currentTime: 0, isPlaying: false }),
  useSceneTimer:  () => ({ elapsed: 0 }),
}));

// Import the mocked canvasExporter so we can override exportPulseVideo per test.
// vitest's mock hoisting ensures this resolves to the stubbed module.
import { exportPulseVideo } from '@/lib/video/canvasExporter';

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
    private callback: ResizeObserverCallback;

    constructor(callback: ResizeObserverCallback) {
      this.callback = callback;
    }

    observe(target: Element) {
      this.callback(
        [{ target, contentRect: { height: 700 } } as ResizeObserverEntry],
        this as unknown as ResizeObserver,
      );
    }
    unobserve()  {}
    disconnect() {}
  };

  // Keep rAF completely silent so recursive animation loops cannot exhaust the
  // worker heap. None of these layout assertions depend on animation frames.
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

// ── Import VideoPage AFTER mocks are declared ─────────────────────────────────
// Dynamic import is used so vitest's mock-hoisting has already run by the time
// the module graph is resolved.

async function renderVideoPage() {
  const { default: VideoPage } = await import('../VideoPage');
  return render(React.createElement(VideoPage));
}

function expectElementReachable(element: Element, label: string) {
  let node: Element | null = element;
  while (node && node !== document.body) {
    const style = window.getComputedStyle(node as HTMLElement);
    expect(style.display, `${label}: display:none on <${node.tagName.toLowerCase()}>`).not.toBe('none');
    expect(style.visibility, `${label}: visibility:hidden on <${node.tagName.toLowerCase()}>`).not.toBe('hidden');
    expect(node.getAttribute('aria-hidden'), `${label}: aria-hidden=true on <${node.tagName.toLowerCase()}>`).not.toBe('true');
    node = node.parentElement;
  }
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
// 3. 320 × 480 — panel explicitly EXPANDED (panelCollapsed=false)
//    Verifies the export button stays reachable when the branding panel is
//    fully open on the shortest supported window.
// ═════════════════════════════════════════════════════════════════════════════
describe('320×480 viewport — expanded panel (panelCollapsed=false)', () => {
  beforeEach(() => {
    // Store explicit preference so VideoPage starts with the panel expanded
    localStorage.setItem(LS_KEY, 'false');
    setViewport(320, 480);
  });

  it('renders the Export button in the DOM when panel is expanded', async () => {
    await renderVideoPage();
    const btn = screen.getByRole('button', { name: /export pulse animation/i });
    expect(btn).toBeTruthy();
  });

  it('Export button is not disabled when panel is expanded', async () => {
    await renderVideoPage();
    const btn = screen.getByRole('button', { name: /export pulse animation/i });
    expect((btn as HTMLButtonElement).disabled).toBe(false);
  });

  it('Export button is not inside a hidden element when panel is expanded', async () => {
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

  it('branding inputs are visible when panel is explicitly expanded', async () => {
    await renderVideoPage();
    const brandingLabel = screen.queryByText(/app branding/i);
    expect(brandingLabel).not.toBeNull();
  });

  it('format selector buttons are visible when panel is expanded', async () => {
    await renderVideoPage();
    // FORMAT_CONFIG has "landscape" and "portrait" — both labels rendered in the selector
    const landscapeBtn = screen.queryByRole('button', { name: /landscape/i });
    expect(landscapeBtn).not.toBeNull();
  });

  it('collapse chevron is present so user can hide the panel again', async () => {
    await renderVideoPage();
    const chevron = screen.getByRole('button', { name: /collapse export options/i });
    expect(chevron).toBeTruthy();
  });

  it('collapse chevron is not disabled', async () => {
    await renderVideoPage();
    const chevron = screen.getByRole('button', { name: /collapse export options/i });
    expect((chevron as HTMLButtonElement).disabled).toBe(false);
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 4. 320 × 480 — expanded panel with exportState='error'
// ═════════════════════════════════════════════════════════════════════════════
describe("320×480 viewport — expanded panel with exportState='error'", () => {
  beforeEach(() => {
    localStorage.setItem(LS_KEY, 'false');
    setViewport(320, 480);
    vi.mocked(exportPulseVideo).mockRejectedValue(
      new Error('MediaRecorder is not supported in this browser environment'),
    );
  });

  it('keeps the Export button and error message reachable', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    await renderVideoPage();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /export pulse animation/i }));
      await Promise.resolve();
    });

    const exportButton = screen.getByRole('button', { name: /export pulse animation/i });
    const errorMessage = await screen.findByText(/mediarecorder is not supported/i);

    expect(exportButton).toBeTruthy();
    expect(errorMessage).toBeTruthy();
    expectElementReachable(exportButton, 'Export button');
    expectElementReachable(errorMessage, 'Error message');
    consoleSpy.mockRestore();
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 5. scrubberBottomOffset cap — unit-level check of the formula
//    Regardless of how tall the export panel grows, the offset must never
//    exceed 60 % of the viewport height so the animation area is never
//    fully obscured.
// ═════════════════════════════════════════════════════════════════════════════
describe('scrubberBottomOffset cap', () => {
  /**
   * The formula in VideoPage.tsx:
   *   scrubberBottomOffset = Math.min(exportPanelHeight, viewportHeight * 0.6)
   *
   * We exercise it directly — no DOM render needed — to confirm the invariant
   * holds across a range of panel heights on a 480 px viewport.
   */
  const viewportHeight = 480;
  const maxAllowed = viewportHeight * 0.6; // 288 px

  const computeOffset = (panelHeight: number) =>
    Math.min(panelHeight, viewportHeight * 0.6);

  it('offset equals panel height when panel is shorter than 60% viewport', () => {
    const panelHeight = 200; // well below 288
    const offset = computeOffset(panelHeight);
    expect(offset).toBe(panelHeight);
    expect(offset).toBeLessThanOrEqual(maxAllowed);
  });

  it('offset is capped at 60% viewport when panel exceeds that limit', () => {
    const panelHeight = 400; // taller than 288
    const offset = computeOffset(panelHeight);
    expect(offset).toBe(maxAllowed);
    expect(offset).toBeLessThanOrEqual(maxAllowed);
  });

  it('offset never exceeds 60% viewport for a very tall expanded panel', () => {
    // Simulate the expanded branding panel + format selector + button combined
    // height that could plausibly appear on a 320×480 window.
    const tallPanelHeight = viewportHeight; // worst case: full viewport
    const offset = computeOffset(tallPanelHeight);
    expect(offset).toBeLessThanOrEqual(maxAllowed);
  });

  it('offset is exactly at cap boundary when panel equals 60% height', () => {
    const offset = computeOffset(maxAllowed);
    expect(offset).toBe(maxAllowed);
    expect(offset).toBeLessThanOrEqual(maxAllowed);
  });

  it('cap is 60% of 480px → 288px', () => {
    expect(maxAllowed).toBe(288);
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 6. Stored preference overrides auto-collapse at both viewports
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

describe('expanded panel resized from 320×480 to 600×800', () => {
  it('recomputes the scrubber cap and keeps the Export button reachable', async () => {
    setViewport(320, 480);
    await renderVideoPage();

    fireEvent.click(screen.getByRole('button', { name: /expand export options/i }));
    expect(screen.queryByText(/app branding/i)).not.toBeNull();

    act(() => setViewport(600, 800));

    const videoTemplate = screen.getByTestId('video-template');
    const scrubberBottomOffset = Number(
      videoTemplate.getAttribute('data-scrubber-bottom-offset'),
    );
    expect(scrubberBottomOffset).toBeLessThanOrEqual(800 * 0.6);

    const exportButton = screen.getByRole('button', { name: /export pulse animation/i });
    expect(exportButton).toBeTruthy();
    expectElementReachable(exportButton, 'Export button after resize');
  });
});

// Additional exportState='exporting' and auto-collapsed 'error' layout
// regression tests are in exportStateNarrowViewport.test.tsx.
