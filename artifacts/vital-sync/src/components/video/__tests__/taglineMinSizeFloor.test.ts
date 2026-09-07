/**
 * Tagline minimum font-size floor regression tests
 *
 * Asserts that both rendering paths — the live CSS preview (Scene1.tsx via
 * taglineFontSize) and the canvas exporter (canvasExporter.ts via
 * taglineSizeMultiplier) — never produce a tagline smaller than the defined
 * floor for any tagline length in the supported range (0–40 chars).
 *
 * If TAGLINE_MIN_VW is accidentally lowered or the Math.max floor guard is
 * removed, every test in this file will fail immediately at CI time rather
 * than slipping through to a manual review.
 */

import { describe, it, expect } from 'vitest';
import { taglineFontSize, TAGLINE_MIN_VW } from '../video_scenes/Scene1';
import {
  renderFrame,
  taglineSizeMultiplier,
  TAGLINE_MIN_VW as CANVAS_TAGLINE_MIN_VW,
  TAGLINE_BASE_VW,
} from '../../../lib/video/canvasExporter';

// ── mock canvas helpers ───────────────────────────────────────────────────────

const GRADIENT_STUB = { addColorStop: () => {} };

/**
 * Minimal CanvasRenderingContext2D mock that records every value assigned to
 * ctx.font.  All other properties and methods are no-ops so renderFrame does
 * not throw.
 */
function makeMockCtx() {
  const fontAssignments: string[] = [];
  let _font = '';
  const ctx = {
    get font() { return _font; },
    set font(v: string) { _font = v; fontAssignments.push(v); },
    fillStyle: '' as string | CanvasGradient | CanvasPattern,
    globalAlpha: 1,
    globalCompositeOperation: 'source-over' as GlobalCompositeOperation,
    shadowColor: '',
    shadowBlur: 0,
    textAlign: 'center' as CanvasTextAlign,
    textBaseline: 'middle' as CanvasTextBaseline,
    fillRect: () => {},
    fillText: () => {},
    drawImage: () => {},
    save: () => {},
    restore: () => {},
    beginPath: () => {},
    rect: () => {},
    clip: () => {},
    createRadialGradient: () => GRADIENT_STUB as unknown as CanvasGradient,
    createLinearGradient: () => GRADIENT_STUB as unknown as CanvasGradient,
    /** All font values assigned during the render call. */
    _fontAssignments: fontAssignments,
  };
  return ctx as unknown as CanvasRenderingContext2D & { _fontAssignments: string[] };
}

/** Fake HTMLImageElement with known dimensions (16:9 ratio). */
function makeMockImg(w = 1920, h = 1080): HTMLImageElement {
  return { naturalWidth: w, naturalHeight: h } as HTMLImageElement;
}

// ── helpers ───────────────────────────────────────────────────────────────────

/** Generate a string of exactly `len` characters (repeated 'a'). */
function str(len: number): string {
  return 'a'.repeat(len);
}

/**
 * Parse the numeric vw value from a string like "1.50vw".
 * Throws (via expect) if the string does not end with "vw".
 */
function parseVw(value: string): number {
  expect(value).toMatch(/vw$/);
  return parseFloat(value);
}

// ── Scene1.tsx: taglineFontSize() ─────────────────────────────────────────────

describe('taglineFontSize() — Scene1.tsx', () => {
  it('TAGLINE_MIN_VW constant is 1.5', () => {
    // Changing the floor must be a deliberate, reviewable decision.
    expect(TAGLINE_MIN_VW).toBe(1.5);
  });

  it('never returns a vw value below TAGLINE_MIN_VW for any tagline length (0–40 chars)', () => {
    const failures: string[] = [];

    for (let len = 0; len <= 40; len++) {
      const result = taglineFontSize(str(len));
      const vw = parseVw(result);
      if (vw < TAGLINE_MIN_VW) {
        failures.push(`len=${len} → ${result} (< ${TAGLINE_MIN_VW}vw)`);
      }
    }

    expect(failures).toHaveLength(0);
  });

  it('returns exactly TAGLINE_MIN_VW for the maximum tagline length (40 chars)', () => {
    const result = taglineFontSize(str(40));
    expect(parseVw(result)).toBe(TAGLINE_MIN_VW);
  });

  it('returns exactly TAGLINE_MIN_VW when length exceeds 28', () => {
    // The floor kicks in at 28+ chars: any further growth must not shrink further.
    for (let len = 28; len <= 40; len++) {
      const result = taglineFontSize(str(len));
      expect(parseVw(result)).toBe(TAGLINE_MIN_VW);
    }
  });

  it('returns 2vw for short taglines (length ≤ 15)', () => {
    expect(parseVw(taglineFontSize(str(0)))).toBe(2);
    expect(parseVw(taglineFontSize(str(10)))).toBe(2);
    expect(parseVw(taglineFontSize(str(15)))).toBe(2);
  });

  it('always returns a string ending in "vw"', () => {
    for (let len = 0; len <= 40; len += 5) {
      expect(taglineFontSize(str(len))).toMatch(/vw$/);
    }
  });

  it('is monotonically non-increasing as length grows', () => {
    let prev = 2;
    for (let len = 0; len <= 40; len++) {
      const vw = parseVw(taglineFontSize(str(len)));
      expect(vw).toBeLessThanOrEqual(prev + 1e-9); // allow floating-point rounding
      prev = vw;
    }
  });
});

// ── canvasExporter.ts: renderFrame ctx.font capture ──────────────────────────

/**
 * Invoke renderFrame with a mock context and return the pixel size that was
 * actually passed to ctx.font for the tagline (the "500 Npx …" assignment).
 * t=5 puts us firmly in the tagline-visible window (t >= 3).
 */
function captureTaglinePx(W: number, H: number, tagline: string): number {
  const ctx = makeMockCtx();
  const img = makeMockImg(W, H > W ? W : W); // landscape img has W == canvas W
  renderFrame(ctx as unknown as CanvasRenderingContext2D, img, 5, W, H, ['Vital', 'Sync'], tagline);

  // renderFrame sets ctx.font twice: "900 Npx …" for the title, "500 Npx …" for the tagline.
  // Find the tagline assignment (weight 500).
  const taglineFont = (ctx as unknown as { _fontAssignments: string[] })
    ._fontAssignments.find(f => f.startsWith('500 '));
  expect(taglineFont).toBeDefined();
  // Extract the pixel number from "500 29px Outfit, sans-serif"
  const match = taglineFont!.match(/^500 (\d+)px/);
  expect(match).not.toBeNull();
  return parseInt(match![1], 10);
}

describe('tagline rendered pixel size — canvasExporter.ts (renderFrame ctx.font)', () => {
  /**
   * Landscape canvas: 1920×1080 (H < W → portrait=false)
   * renderFrame sets tagline font: Math.round(W * 0.02 * tagMult) px
   * Pixel floor = W * TAGLINE_MIN_VW / 100 = 1920 * 0.015 = 28.8 → ≥ 28 px
   */
  const LW = 1920;
  const LH = 1080;
  const landscapePixelFloor = Math.ceil(LW * CANVAS_TAGLINE_MIN_VW / 100);

  /**
   * Portrait canvas: 1080×1920 (H > W → portrait=true)
   * renderFrame sets tagline font: Math.round(W * 0.028 * tagMult) px
   * Pixel floor = W * TAGLINE_MIN_VW / 100 = 1080 * 0.015 = 16.2 → ≥ 16 px
   */
  const PW = 1080;
  const PH = 1920;
  const portraitPixelFloor = Math.ceil(PW * CANVAS_TAGLINE_MIN_VW / 100);

  it('landscape: ctx.font tagline px never falls below floor for any length (0–40)', () => {
    const failures: string[] = [];
    for (let len = 0; len <= 40; len++) {
      const px = captureTaglinePx(LW, LH, str(len));
      if (px < landscapePixelFloor) {
        failures.push(`len=${len} → ${px}px (< ${landscapePixelFloor}px floor)`);
      }
    }
    expect(failures).toHaveLength(0);
  });

  it('portrait: ctx.font tagline px never falls below floor for any length (0–40)', () => {
    const failures: string[] = [];
    for (let len = 0; len <= 40; len++) {
      const px = captureTaglinePx(PW, PH, str(len));
      if (px < portraitPixelFloor) {
        failures.push(`len=${len} → ${px}px (< ${portraitPixelFloor}px floor)`);
      }
    }
    expect(failures).toHaveLength(0);
  });

  it('landscape: ctx.font tagline px at max length (40 chars) meets the floor', () => {
    const px = captureTaglinePx(LW, LH, str(40));
    expect(px).toBeGreaterThanOrEqual(landscapePixelFloor);
  });

  it('portrait: ctx.font tagline px at max length (40 chars) meets the floor', () => {
    const px = captureTaglinePx(PW, PH, str(40));
    expect(px).toBeGreaterThanOrEqual(portraitPixelFloor);
  });

  it('landscape: ctx.font tagline px is monotonically non-increasing as length grows', () => {
    let prev = Infinity;
    for (let len = 0; len <= 40; len++) {
      const px = captureTaglinePx(LW, LH, str(len));
      expect(px).toBeLessThanOrEqual(prev + 1); // +1 for Math.round rounding
      prev = px;
    }
  });
});

// ── canvasExporter.ts: taglineSizeMultiplier() ────────────────────────────────

describe('taglineSizeMultiplier() — canvasExporter.ts', () => {
  it('TAGLINE_MIN_VW and TAGLINE_BASE_VW constants match expected values', () => {
    expect(CANVAS_TAGLINE_MIN_VW).toBe(1.5);
    expect(TAGLINE_BASE_VW).toBe(2.0);
  });

  it('canvas and Scene1 share the same floor constant value', () => {
    expect(CANVAS_TAGLINE_MIN_VW).toBe(TAGLINE_MIN_VW);
  });

  it('never returns a multiplier below TAGLINE_MIN_VW / TAGLINE_BASE_VW for any tagline length (0–40)', () => {
    const FLOOR = CANVAS_TAGLINE_MIN_VW / TAGLINE_BASE_VW; // 0.75
    const failures: string[] = [];

    for (let len = 0; len <= 40; len++) {
      const mult = taglineSizeMultiplier(str(len));
      if (mult < FLOOR - 1e-9) {
        failures.push(`len=${len} → ${mult} (< ${FLOOR})`);
      }
    }

    expect(failures).toHaveLength(0);
  });

  it('returns exactly TAGLINE_MIN_VW / TAGLINE_BASE_VW for the maximum tagline length (40 chars)', () => {
    const expected = CANVAS_TAGLINE_MIN_VW / TAGLINE_BASE_VW;
    const result = taglineSizeMultiplier(str(40));
    expect(result).toBeCloseTo(expected, 10);
  });

  it('returns 1 (no scaling) for short taglines (length ≤ 15)', () => {
    expect(taglineSizeMultiplier(str(0))).toBe(1);
    expect(taglineSizeMultiplier(str(10))).toBe(1);
    expect(taglineSizeMultiplier(str(15))).toBe(1);
  });

  it('always returns a value in the range (0, 1]', () => {
    for (let len = 0; len <= 40; len++) {
      const mult = taglineSizeMultiplier(str(len));
      expect(mult).toBeGreaterThan(0);
      expect(mult).toBeLessThanOrEqual(1);
    }
  });

  it('is monotonically non-increasing as length grows', () => {
    let prev = 1;
    for (let len = 0; len <= 40; len++) {
      const mult = taglineSizeMultiplier(str(len));
      expect(mult).toBeLessThanOrEqual(prev + 1e-9); // allow floating-point rounding
      prev = mult;
    }
  });
});
