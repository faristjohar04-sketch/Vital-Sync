/**
 * Title minimum font-size floor regression tests
 *
 * Asserts that both rendering paths — the live CSS preview (Scene1.tsx via
 * titleFontSize) and the canvas exporter (canvasExporter.ts via
 * titleSizeMultiplier) — never produce a title smaller than the defined floor
 * for any combination of word lengths in the supported range (0–16 chars each).
 *
 * If TITLE_MIN_VW is accidentally lowered or the Math.max floor guard is
 * removed, every test in this file will fail immediately at CI time rather than
 * slipping through to a manual review.
 */

import { describe, it, expect } from 'vitest';
import { titleFontSize, TITLE_MIN_VW } from '../video_scenes/Scene1';
import {
  titleSizeMultiplier,
  TITLE_MIN_VW as CANVAS_TITLE_MIN_VW,
  TITLE_BASE_VW,
} from '../../../lib/video/canvasExporter';

// ── helpers ───────────────────────────────────────────────────────────────────

/** Generate a string of exactly `len` characters (repeated 'a'). */
function word(len: number): string {
  return 'a'.repeat(len);
}

/**
 * Parse the numeric vw value from a string like "4.50vw".
 * Throws if the string does not end with "vw".
 */
function parseVw(value: string): number {
  expect(value).toMatch(/vw$/);
  return parseFloat(value);
}

// ── Scene1.tsx: titleFontSize() ───────────────────────────────────────────────

describe('titleFontSize() — Scene1.tsx', () => {
  it('TITLE_MIN_VW constant is 4.5', () => {
    // Changing the floor must be a deliberate, reviewable decision.
    expect(TITLE_MIN_VW).toBe(4.5);
  });

  it('never returns a vw value below TITLE_MIN_VW for any word-length pair (0–16 each)', () => {
    const failures: string[] = [];

    for (let l1 = 0; l1 <= 16; l1++) {
      for (let l2 = 0; l2 <= 16; l2++) {
        const result = titleFontSize(word(l1), word(l2));
        const vw = parseVw(result);
        if (vw < TITLE_MIN_VW) {
          failures.push(`w1=${l1} w2=${l2} → ${result} (< ${TITLE_MIN_VW}vw)`);
        }
      }
    }

    expect(failures).toHaveLength(0);
  });

  it('returns exactly TITLE_MIN_VW for the maximum combined length (16+16 = 32)', () => {
    const result = titleFontSize(word(16), word(16));
    expect(parseVw(result)).toBe(TITLE_MIN_VW);
  });

  it('returns exactly TITLE_MIN_VW when combined length exceeds 24', () => {
    // The floor kicks in at 24+ chars: any further growth must not shrink further.
    for (let total = 24; total <= 32; total++) {
      const l1 = Math.min(total, 16);
      const l2 = total - l1;
      if (l2 > 16) continue; // skip impossible pairs
      const result = titleFontSize(word(l1), word(l2));
      expect(parseVw(result)).toBe(TITLE_MIN_VW);
    }
  });

  it('returns 7vw for short names (combined length ≤ 10)', () => {
    const result = titleFontSize(word(4), word(4)); // combined = 8
    expect(parseVw(result)).toBe(7);
  });

  it('always returns a string ending in "vw"', () => {
    for (let l1 = 0; l1 <= 16; l1 += 4) {
      for (let l2 = 0; l2 <= 16; l2 += 4) {
        expect(titleFontSize(word(l1), word(l2))).toMatch(/vw$/);
      }
    }
  });
});

// ── canvasExporter.ts: titleSizeMultiplier() ─────────────────────────────────

describe('titleSizeMultiplier() — canvasExporter.ts', () => {
  it('TITLE_MIN_VW and TITLE_BASE_VW constants match expected values', () => {
    expect(CANVAS_TITLE_MIN_VW).toBe(4.5);
    expect(TITLE_BASE_VW).toBe(7);
  });

  it('canvas and Scene1 share the same floor constant value', () => {
    expect(CANVAS_TITLE_MIN_VW).toBe(TITLE_MIN_VW);
  });

  it('never returns a multiplier below TITLE_MIN_VW / TITLE_BASE_VW for any word-length pair (0–16 each)', () => {
    const FLOOR = CANVAS_TITLE_MIN_VW / TITLE_BASE_VW;
    const failures: string[] = [];

    for (let l1 = 0; l1 <= 16; l1++) {
      for (let l2 = 0; l2 <= 16; l2++) {
        const mult = titleSizeMultiplier(word(l1), word(l2));
        if (mult < FLOOR - 1e-9) {
          failures.push(`w1=${l1} w2=${l2} → ${mult} (< ${FLOOR})`);
        }
      }
    }

    expect(failures).toHaveLength(0);
  });

  it('returns exactly TITLE_MIN_VW / TITLE_BASE_VW for the maximum combined length (16+16)', () => {
    const expected = CANVAS_TITLE_MIN_VW / TITLE_BASE_VW;
    const result = titleSizeMultiplier(word(16), word(16));
    expect(result).toBeCloseTo(expected, 10);
  });

  it('returns 1 (no scaling) for short names (combined length ≤ 10)', () => {
    expect(titleSizeMultiplier(word(4), word(4))).toBe(1); // combined = 8
    expect(titleSizeMultiplier(word(5), word(5))).toBe(1); // combined = 10
  });

  it('always returns a value in the range (0, 1]', () => {
    for (let l1 = 0; l1 <= 16; l1 += 2) {
      for (let l2 = 0; l2 <= 16; l2 += 2) {
        const mult = titleSizeMultiplier(word(l1), word(l2));
        expect(mult).toBeGreaterThan(0);
        expect(mult).toBeLessThanOrEqual(1);
      }
    }
  });

  it('is monotonically non-increasing as combined length grows', () => {
    // Longer combined names must never produce a larger multiplier than a shorter one.
    let prev = 1;
    for (let total = 0; total <= 32; total++) {
      const l1 = Math.min(total, 16);
      const l2 = total - l1;
      if (l2 > 16) continue;
      const mult = titleSizeMultiplier(word(l1), word(l2));
      expect(mult).toBeLessThanOrEqual(prev + 1e-9); // allow floating-point rounding
      prev = mult;
    }
  });
});
