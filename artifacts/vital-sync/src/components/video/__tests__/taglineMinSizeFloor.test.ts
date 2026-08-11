/**
 * Tagline minimum font-size floor regression tests
 *
 * Asserts that both rendering paths — the live CSS preview (Scene1.tsx via
 * taglineFontSize) and the canvas exporter (canvasExporter.ts via
 * taglineSizeMultiplier + the 2vw landscape base) — never produce a tagline
 * smaller than the defined floor (1.5 vw) for any supported tagline length
 * (0–40 chars).
 *
 * Key boundary:
 *   - At len 28 the linear descent from 2→1.5 vw should stop exactly at 1.5 vw.
 *   - At len 40 (the supported maximum) the tagline must still sit at 1.5 vw.
 */

import { describe, it, expect } from 'vitest';
import { taglineFontSize, TAGLINE_MIN_VW } from '../video_scenes/Scene1';
import {
  taglineSizeMultiplier,
  TAGLINE_MIN_VW  as CANVAS_TAGLINE_MIN_VW,
  TAGLINE_BASE_VW as CANVAS_TAGLINE_BASE_VW,
} from '../../../lib/video/canvasExporter';

// ── helpers ───────────────────────────────────────────────────────────────────

function tag(len: number): string {
  return 'a'.repeat(len);
}

function parseVw(value: string): number {
  expect(value).toMatch(/vw$/);
  return parseFloat(value);
}

// ── Scene1.tsx: taglineFontSize() ─────────────────────────────────────────────

describe('taglineFontSize() — Scene1.tsx', () => {
  it('TAGLINE_MIN_VW constant is 1.5', () => {
    expect(TAGLINE_MIN_VW).toBe(1.5);
  });

  it('never returns a vw value below TAGLINE_MIN_VW for any length 0–40', () => {
    const failures: string[] = [];
    for (let len = 0; len <= 40; len++) {
      const result = taglineFontSize(tag(len));
      const vw = parseVw(result);
      if (vw < TAGLINE_MIN_VW - 1e-9) {
        failures.push(`len=${len} → ${result} (< ${TAGLINE_MIN_VW}vw)`);
      }
    }
    expect(failures).toHaveLength(0);
  });

  it('returns exactly TAGLINE_MIN_VW at len=28 (boundary where floor kicks in)', () => {
    expect(parseVw(taglineFontSize(tag(28)))).toBeCloseTo(TAGLINE_MIN_VW, 9);
  });

  it('returns exactly TAGLINE_MIN_VW at len=40 (supported maximum)', () => {
    expect(parseVw(taglineFontSize(tag(40)))).toBeCloseTo(TAGLINE_MIN_VW, 9);
  });

  it('returns 2vw for short taglines (length ≤ 15)', () => {
    expect(parseVw(taglineFontSize(tag(0)))).toBe(2);
    expect(parseVw(taglineFontSize(tag(15)))).toBe(2);
  });

  it('is monotonically non-increasing as length grows', () => {
    let prev = Infinity;
    for (let len = 0; len <= 40; len++) {
      const vw = parseVw(taglineFontSize(tag(len)));
      expect(vw).toBeLessThanOrEqual(prev + 1e-9);
      prev = vw;
    }
  });

  it('always returns a string ending in "vw"', () => {
    for (let len = 0; len <= 40; len += 5) {
      expect(taglineFontSize(tag(len))).toMatch(/vw$/);
    }
  });
});

// ── canvasExporter.ts: taglineSizeMultiplier() ────────────────────────────────

describe('taglineSizeMultiplier() — canvasExporter.ts', () => {
  it('TAGLINE_MIN_VW and TAGLINE_BASE_VW constants match expected values', () => {
    expect(CANVAS_TAGLINE_MIN_VW).toBe(1.5);
    expect(CANVAS_TAGLINE_BASE_VW).toBe(2.0);
  });

  it('canvas and Scene1 share the same floor constant value', () => {
    expect(CANVAS_TAGLINE_MIN_VW).toBe(TAGLINE_MIN_VW);
  });

  it('never returns a multiplier below TAGLINE_MIN_VW / TAGLINE_BASE_VW for any length 0–40', () => {
    const FLOOR = CANVAS_TAGLINE_MIN_VW / CANVAS_TAGLINE_BASE_VW; // 0.75
    const failures: string[] = [];
    for (let len = 0; len <= 40; len++) {
      const mult = taglineSizeMultiplier(tag(len));
      if (mult < FLOOR - 1e-9) {
        failures.push(`len=${len} → ${mult} (< ${FLOOR})`);
      }
    }
    expect(failures).toHaveLength(0);
  });

  it('returns exactly 0.75 at len=28 (boundary where floor kicks in)', () => {
    const FLOOR = CANVAS_TAGLINE_MIN_VW / CANVAS_TAGLINE_BASE_VW;
    expect(taglineSizeMultiplier(tag(28))).toBeCloseTo(FLOOR, 9);
  });

  it('returns exactly 0.75 at len=40 (supported maximum)', () => {
    const FLOOR = CANVAS_TAGLINE_MIN_VW / CANVAS_TAGLINE_BASE_VW;
    expect(taglineSizeMultiplier(tag(40))).toBeCloseTo(FLOOR, 9);
  });

  it('landscape rendered size at len=40 equals 1.5vw of canvas width', () => {
    // renderFrame uses W * 0.02 (2vw) as the landscape base multiplied by taglineSizeMultiplier.
    // At max length the multiplier floors at 0.75, so the rendered size = W * 0.02 * 0.75 = W * 0.015 = 1.5vw.
    const W = 1920;
    const mult = taglineSizeMultiplier(tag(40));
    const renderedPx = Math.round(W * 0.02 * mult);
    const floorPx    = Math.round(W * (CANVAS_TAGLINE_MIN_VW / 100)); // 1.5vw of W
    expect(renderedPx).toBeGreaterThanOrEqual(floorPx);
  });

  it('portrait rendered size at len=40 is at least as large as the landscape floor', () => {
    // Portrait base is W * 0.028 (wider relative to canvas width), so portrait always renders larger.
    const W = 1080;
    const mult = taglineSizeMultiplier(tag(40));
    const portraitPx   = Math.round(W * 0.028 * mult);
    const landscapePx  = Math.round(W * 0.02  * mult);
    expect(portraitPx).toBeGreaterThanOrEqual(landscapePx);
  });

  it('returns 1 (no scaling) for short taglines (length ≤ 15)', () => {
    expect(taglineSizeMultiplier(tag(0))).toBe(1);
    expect(taglineSizeMultiplier(tag(15))).toBe(1);
  });

  it('is monotonically non-increasing as length grows', () => {
    let prev = 1;
    for (let len = 0; len <= 40; len++) {
      const mult = taglineSizeMultiplier(tag(len));
      expect(mult).toBeLessThanOrEqual(prev + 1e-9);
      prev = mult;
    }
  });
});
