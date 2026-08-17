/**
 * VideoPage — branding reset test
 *
 * Verifies that clicking the Reset button in the branding panel clears any
 * custom word1/word2/tagline values and restores the canonical defaults
 * (DEFAULT_TITLE_WORDS / DEFAULT_TAGLINE) in the props passed to VideoTemplate.
 *
 * This guards handleResetBranding: a future refactor that forgets to call
 * setWord1/setWord2/setTagline will fail this test immediately rather than
 * leaving users stuck with branding they cannot clear.
 *
 * @vitest-environment jsdom
 */

import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, act, cleanup } from '@testing-library/react';
import { DEFAULT_TITLE_WORDS, DEFAULT_TAGLINE } from '../videoConstants';

// ── Mock VideoTemplate ────────────────────────────────────────────────────────
// Capture every set of props passed to VideoTemplate; return null to keep the
// DOM minimal.
type CapturedCall = { titleWords?: [string, string]; tagline?: string };
const capturedCalls: CapturedCall[] = [];

vi.mock('../VideoTemplate', () => ({
  default: vi.fn((props: CapturedCall) => {
    capturedCalls.push({ titleWords: props.titleWords, tagline: props.tagline });
    return null;
  }),
}));

// ── Mock framer-motion ────────────────────────────────────────────────────────
vi.mock('framer-motion', () => ({
  useMotionValue: (initial: number) => {
    let v = initial;
    return { get: () => v, set: (x: number) => { v = x; } };
  },
  useTransform:        vi.fn(() => ({ get: () => '0%' })),
  useMotionValueEvent: vi.fn(),
  AnimatePresence:     ({ children }: { children: React.ReactNode }) => <>{children}</>,
  motion:              new Proxy({}, { get: () => 'div' }),
  animate:             vi.fn(),
}));

// ── Mock canvasExporter ───────────────────────────────────────────────────────
vi.mock('@/lib/video/canvasExporter', () => ({
  exportPulseVideo: vi.fn(),
  loadImage:        vi.fn(() => Promise.resolve({})),
  renderFrame:      vi.fn(),
  pickMimeType:     vi.fn(() => 'video/mp4;codecs=avc1.42E01E'),
  RENDERER_DEFAULTS: {
    titleWords: DEFAULT_TITLE_WORDS,
    tagline:    'STAY IN SYNC.',
  },
}));

// ── Mock lucide-react icons ───────────────────────────────────────────────────
vi.mock('lucide-react', () => ({
  Download:     () => null,
  Loader2:      () => null,
  CheckCircle2: () => null,
  AlertCircle:  () => null,
  ChevronUp:    () => null,
  ChevronDown:  () => null,
}));

// Ensure @testing-library/react unmounts components between tests even when
// vitest's automatic cleanup hook is not active in this environment.
afterEach(() => {
  cleanup();
});

// ── Browser API stubs (jsdom gaps) ────────────────────────────────────────────
beforeEach(() => {
  capturedCalls.length = 0;
  localStorage.clear();

  // ResizeObserver is not in jsdom
  if (!('ResizeObserver' in globalThis)) {
    (globalThis as Record<string, unknown>).ResizeObserver = class {
      observe()    { /* noop */ }
      unobserve()  { /* noop */ }
      disconnect() { /* noop */ }
    };
  }

  // MediaRecorder is not in jsdom
  if (!('MediaRecorder' in globalThis)) {
    (globalThis as Record<string, unknown>).MediaRecorder = class {
      static isTypeSupported() { return false; }
    };
  }

  // rAF — return a stable id so useEffect cleanup is safe
  vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation(() => 1 as unknown as ReturnType<typeof requestAnimationFrame>);
  vi.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation(() => { /* noop */ });
});

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('VideoPage — branding reset button', () => {
  it('restores DEFAULT_TITLE_WORDS after a branding change', async () => {
    // Pre-populate localStorage with custom values before VideoPage initialises
    // its state so the component starts with non-default branding.
    localStorage.setItem('vsBrandWord1',   'My');
    localStorage.setItem('vsBrandWord2',   'Brand');
    localStorage.setItem('vsBrandTagline', 'CUSTOM TAGLINE.');

    const { default: VideoPage } = await import('../VideoPage');

    const { getAllByText } = render(<VideoPage />);

    // Confirm the component started with the custom values — the first render
    // must not already show defaults (otherwise the reset assertion proves nothing).
    const preResetCalls = capturedCalls.filter(Boolean);
    expect(preResetCalls.length).toBeGreaterThan(0);
    const firstCall = preResetCalls[0];
    expect(firstCall.titleWords![0]).toBe('My');
    expect(firstCall.titleWords![1]).toBe('Brand');
    expect(firstCall.tagline).toBe('CUSTOM TAGLINE.');

    // Clear the captured calls so we can isolate post-reset renders.
    capturedCalls.length = 0;

    // Click the Reset button — it lives in the branding panel which is visible
    // by default (panelCollapsed is false when window.innerHeight >= 500 px).
    // Use getAllByText to guard against duplicate nodes if cleanup is deferred.
    await act(async () => {
      fireEvent.click(getAllByText('Reset')[0]);
    });

    // After the reset, at least one new render must have been sent to VideoTemplate.
    expect(capturedCalls.length).toBeGreaterThan(0);

    const afterReset = capturedCalls[capturedCalls.length - 1];
    expect(afterReset.titleWords).toBeDefined();
    expect(afterReset.titleWords![0]).toBe(DEFAULT_TITLE_WORDS[0]);
    expect(afterReset.titleWords![1]).toBe(DEFAULT_TITLE_WORDS[1]);
  });

  it('restores DEFAULT_TAGLINE after a branding change', async () => {
    localStorage.setItem('vsBrandWord1',   'Alpha');
    localStorage.setItem('vsBrandWord2',   'Beta');
    localStorage.setItem('vsBrandTagline', 'OVERRIDDEN TAGLINE.');

    const { default: VideoPage } = await import('../VideoPage');

    const { getAllByText } = render(<VideoPage />);

    // Confirm non-default tagline was rendered before reset.
    const preResetCalls = capturedCalls.filter(Boolean);
    expect(preResetCalls.length).toBeGreaterThan(0);
    expect(preResetCalls[0].tagline).toBe('OVERRIDDEN TAGLINE.');

    capturedCalls.length = 0;

    await act(async () => {
      fireEvent.click(getAllByText('Reset')[0]);
    });

    expect(capturedCalls.length).toBeGreaterThan(0);

    const afterReset = capturedCalls[capturedCalls.length - 1];
    expect(afterReset.tagline).toBe(DEFAULT_TAGLINE);
  });

  it('clears vsBrandWord1, vsBrandWord2, and vsBrandTagline from localStorage on reset', async () => {
    localStorage.setItem('vsBrandWord1',   'Foo');
    localStorage.setItem('vsBrandWord2',   'Bar');
    localStorage.setItem('vsBrandTagline', 'FOO BAR.');

    const { default: VideoPage } = await import('../VideoPage');

    const { getAllByText } = render(<VideoPage />);

    await act(async () => {
      fireEvent.click(getAllByText('Reset')[0]);
    });

    // handleResetBranding must call localStorage.removeItem for all three keys.
    // After reset the keys should be absent (or re-set to defaults by the
    // useEffect persistence layer, but removeItem is called first).
    // We verify that no custom value remains — if the key exists it must equal
    // the default, never the pre-reset custom value.
    const storedWord1   = localStorage.getItem('vsBrandWord1');
    const storedWord2   = localStorage.getItem('vsBrandWord2');
    const storedTagline = localStorage.getItem('vsBrandTagline');

    if (storedWord1   !== null) expect(storedWord1).toBe(DEFAULT_TITLE_WORDS[0]);
    if (storedWord2   !== null) expect(storedWord2).toBe(DEFAULT_TITLE_WORDS[1]);
    if (storedTagline !== null) expect(storedTagline).toBe(DEFAULT_TAGLINE);
  });

  it('word1 and word2 both revert to DEFAULT_TITLE_WORDS independently after reset', async () => {
    // Change only word2 — ensures both elements of the tuple are individually
    // reset and the test does not accidentally pass because word1 was already default.
    localStorage.setItem('vsBrandWord1', DEFAULT_TITLE_WORDS[0]); // already default
    localStorage.setItem('vsBrandWord2', 'Changed');

    const { default: VideoPage } = await import('../VideoPage');

    const { getAllByText } = render(<VideoPage />);

    capturedCalls.length = 0;

    await act(async () => {
      fireEvent.click(getAllByText('Reset')[0]);
    });

    expect(capturedCalls.length).toBeGreaterThan(0);
    const afterReset = capturedCalls[capturedCalls.length - 1];

    expect(afterReset.titleWords![0]).toBe(DEFAULT_TITLE_WORDS[0]);
    expect(afterReset.titleWords![1]).toBe(DEFAULT_TITLE_WORDS[1]);
  });
});
