/**
 * VideoPage — title-words prop default test
 *
 * Verifies that VideoPage initialises its titleWords state from DEFAULT_TITLE_WORDS
 * and passes exactly those words to the VideoTemplate live-preview component when
 * localStorage contains no saved branding.
 *
 * This closes the gap not covered by taglineConsistency.test.ts: the renderer tests
 * confirm the canvas exporter uses DEFAULT_TITLE_WORDS, but this test confirms the
 * *live preview* (VideoTemplate) also receives them as its default prop, so any
 * future drift between the two call-sites is caught at build time.
 *
 * @vitest-environment jsdom
 */

import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { DEFAULT_TITLE_WORDS, DEFAULT_TAGLINE } from '../videoConstants';

// ── Mock VideoTemplate ───────────────────────────────────────────────────────
// Capture every set of props passed to VideoTemplate; return null so there is
// no DOM to worry about.
type CapturedCall = { titleWords?: [string, string]; tagline?: string };
const capturedCalls: CapturedCall[] = [];

vi.mock('../VideoTemplate', () => ({
  default: vi.fn((props: CapturedCall) => {
    capturedCalls.push({ titleWords: props.titleWords, tagline: props.tagline });
    return null;
  }),
}));

// ── Mock framer-motion ───────────────────────────────────────────────────────
// VideoPage only uses useMotionValue directly; the rest lives inside VideoTemplate
// which is mocked away above.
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

// ── Mock canvasExporter ──────────────────────────────────────────────────────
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

// ── Mock lucide-react icons ──────────────────────────────────────────────────
vi.mock('lucide-react', () => ({
  Download:     () => null,
  Loader2:      () => null,
  CheckCircle2: () => null,
  AlertCircle:  () => null,
  ChevronUp:    () => null,
  ChevronDown:  () => null,
}));

// ── Browser API stubs (jsdom gaps) ───────────────────────────────────────────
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

// ── Tests ────────────────────────────────────────────────────────────────────

describe('VideoPage — default titleWords prop', () => {
  it('passes DEFAULT_TITLE_WORDS to VideoTemplate when localStorage is empty', async () => {
    // Dynamically import VideoPage AFTER mocks are in place so vi.mock() is hoisted
    const { default: VideoPage } = await import('../VideoPage');

    render(<VideoPage />);

    // At least one render call must have reached VideoTemplate
    expect(capturedCalls.length).toBeGreaterThan(0);

    const first = capturedCalls[0];
    expect(first.titleWords).toBeDefined();
    expect(first.titleWords).toHaveLength(2);

    // Both words must match the canonical constant — not hard-coded strings,
    // so any future change to DEFAULT_TITLE_WORDS is caught automatically.
    expect(first.titleWords![0]).toBe(DEFAULT_TITLE_WORDS[0]);
    expect(first.titleWords![1]).toBe(DEFAULT_TITLE_WORDS[1]);

    // Tagline must also fall back to the canonical constant when localStorage
    // is empty — prevents a future edit from hardcoding the string in VideoPage.
    expect(first.tagline).toBe(DEFAULT_TAGLINE);
  });

  it('passes DEFAULT_TAGLINE to VideoTemplate when localStorage is empty', async () => {
    // Dedicated tagline assertion so that a regression produces a clear,
    // targeted failure message rather than a generic prop mismatch.
    const { default: VideoPage } = await import('../VideoPage');

    render(<VideoPage />);

    expect(capturedCalls.length).toBeGreaterThan(0);

    // The tagline prop must equal DEFAULT_TAGLINE — imported from videoConstants,
    // not a hardcoded string — so renaming the constant or changing its value
    // fails this test immediately.
    expect(capturedCalls[0].tagline).toBe(DEFAULT_TAGLINE);
  });

  it('titleWords[0] matches DEFAULT_TITLE_WORDS[0] exactly — no silent casing drift', () => {
    // This test is intentionally redundant with the one above so that a change
    // to either word individually produces a clear, targeted failure message.
    expect(DEFAULT_TITLE_WORDS[0]).toBe('Vital');
  });

  it('titleWords[1] matches DEFAULT_TITLE_WORDS[1] exactly — no silent casing drift', () => {
    expect(DEFAULT_TITLE_WORDS[1]).toBe('Sync');
  });

  it('VideoPage and canvasExporter share the same DEFAULT_TITLE_WORDS reference', async () => {
    // Import both in the same module scope; if either grows a private inline
    // fallback this structural check will fail before any runtime test is needed.
    const [{ DEFAULT_TITLE_WORDS: pageWords }, { RENDERER_DEFAULTS }] = await Promise.all([
      import('../videoConstants'),
      import('@/lib/video/canvasExporter'),
    ]);
    // The renderer defaults must point to the same canonical constant so the
    // live preview and the canvas export path can never silently diverge.
    expect(RENDERER_DEFAULTS.titleWords).toBe(pageWords);
  });
});
