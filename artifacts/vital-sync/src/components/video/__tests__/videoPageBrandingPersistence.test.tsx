/**
 * @vitest-environment jsdom
 */

import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { DEFAULT_TAGLINE, DEFAULT_TITLE_WORDS } from '../videoConstants';

type CapturedCall = { titleWords?: [string, string]; tagline?: string };
const capturedCalls: CapturedCall[] = [];

vi.mock('../VideoTemplate', () => ({
  default: vi.fn((props: CapturedCall) => {
    capturedCalls.push({
      titleWords: props.titleWords,
      tagline: props.tagline,
    });
    return null;
  }),
}));

vi.mock('framer-motion', () => ({
  useMotionValue: (initial: number) => {
    let value = initial;
    return {
      get: () => value,
      set: (nextValue: number) => {
        value = nextValue;
      },
    };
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
    tagline: DEFAULT_TAGLINE,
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
      static isTypeSupported() {
        return false;
      }
    };
  }

  vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation(
    () => 1 as unknown as ReturnType<typeof requestAnimationFrame>,
  );
  vi.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('VideoPage — saved branding', () => {
  it('passes edited branding to VideoTemplate on the first render after reload', async () => {
    const { default: VideoPage } = await import('../VideoPage');
    const firstMount = render(<VideoPage />);

    fireEvent.change(firstMount.getByDisplayValue(DEFAULT_TITLE_WORDS[0]), {
      target: { value: 'Peak' },
    });
    fireEvent.change(firstMount.getByDisplayValue(DEFAULT_TITLE_WORDS[1]), {
      target: { value: 'Form' },
    });
    fireEvent.change(firstMount.getByDisplayValue(DEFAULT_TAGLINE), {
      target: { value: 'TRAIN WITH PURPOSE.' },
    });

    expect(localStorage.getItem('vsBrandWord1')).toBe('Peak');
    expect(localStorage.getItem('vsBrandWord2')).toBe('Form');
    expect(localStorage.getItem('vsBrandTagline')).toBe('TRAIN WITH PURPOSE.');

    firstMount.unmount();
    capturedCalls.length = 0;
    render(<VideoPage />);

    expect(capturedCalls[0]).toEqual({
      titleWords: ['Peak', 'Form'],
      tagline: 'TRAIN WITH PURPOSE.',
    });
    expect(capturedCalls[0].titleWords).not.toEqual(DEFAULT_TITLE_WORDS);
    expect(capturedCalls[0].tagline).not.toBe(DEFAULT_TAGLINE);
  });
});