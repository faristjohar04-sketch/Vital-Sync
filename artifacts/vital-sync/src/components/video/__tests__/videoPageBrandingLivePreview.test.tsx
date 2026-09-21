/**
 * VideoPage — live branding preview test
 *
 * Verifies that each branding input is passed to VideoTemplate on the next
 * render, without waiting for a debounce or another interaction.
 *
 * @vitest-environment jsdom
 */

import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { DEFAULT_TITLE_WORDS } from '../videoConstants';

type CapturedCall = { titleWords?: [string, string]; tagline?: string };
const capturedCalls: CapturedCall[] = [];

vi.mock('../VideoTemplate', () => ({
  default: vi.fn((props: CapturedCall) => {
    capturedCalls.push({ titleWords: props.titleWords, tagline: props.tagline });
    return null;
  }),
}));

vi.mock('framer-motion', () => ({
  useMotionValue: (initial: number) => {
    let value = initial;
    return { get: () => value, set: (next: number) => { value = next; } };
  },
  useTransform: vi.fn(() => ({ get: () => '0%' })),
  useMotionValueEvent: vi.fn(),
  AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  motion: new Proxy({}, { get: () => 'div' }),
  animate: vi.fn(),
}));

vi.mock('@/lib/video/canvasExporter', () => ({
  exportPulseVideo: vi.fn(),
  loadImage: vi.fn(() => Promise.resolve({})),
  renderFrame: vi.fn(),
  pickMimeType: vi.fn(() => 'video/mp4;codecs=avc1.42E01E'),
  RENDERER_DEFAULTS: {
    titleWords: DEFAULT_TITLE_WORDS,
    tagline: 'STAY IN SYNC.',
  },
}));

vi.mock('lucide-react', () => ({
  Download: () => null,
  Loader2: () => null,
  CheckCircle2: () => null,
  AlertCircle: () => null,
  ChevronUp: () => null,
  ChevronDown: () => null,
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

beforeEach(() => {
  capturedCalls.length = 0;
  localStorage.clear();

  if (!('ResizeObserver' in globalThis)) {
    (globalThis as Record<string, unknown>).ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }

  if (!('MediaRecorder' in globalThis)) {
    (globalThis as Record<string, unknown>).MediaRecorder = class {
      static isTypeSupported() { return false; }
    };
  }

  vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation(
    () => 1 as unknown as ReturnType<typeof requestAnimationFrame>,
  );
  vi.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation(() => {});
});

describe('VideoPage — live branding preview', () => {
  it.each([
    { label: 'Word 1', placeholder: 'Vital', value: 'Peak', expected: { word1: 'Peak' } },
    { label: 'Word 2', placeholder: 'Sync', value: 'Mode', expected: { word2: 'Mode' } },
    {
      label: 'Tagline',
      placeholder: 'STAY IN SYNC.',
      value: 'TRAIN WITH PURPOSE.',
      expected: { tagline: 'TRAIN WITH PURPOSE.' },
    },
  ])('passes the updated $label value to VideoTemplate on the next render', async ({
    placeholder,
    value,
    expected,
  }) => {
    const { default: VideoPage } = await import('../VideoPage');
    const { getByPlaceholderText } = render(<VideoPage />);

    const callCountBeforeChange = capturedCalls.length;
    fireEvent.change(getByPlaceholderText(placeholder), { target: { value } });

    expect(capturedCalls).toHaveLength(callCountBeforeChange + 1);
    const nextRender = capturedCalls[callCountBeforeChange];

    if (expected.word1) expect(nextRender.titleWords?.[0]).toBe(expected.word1);
    if (expected.word2) expect(nextRender.titleWords?.[1]).toBe(expected.word2);
    if (expected.tagline) expect(nextRender.tagline).toBe(expected.tagline);
  });
});