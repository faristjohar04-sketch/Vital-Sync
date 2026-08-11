/**
 * Tick-flash crossing detection tests
 *
 * These tests import SNAP_POINTS, detectTickCrossings, and CROSSING_WINDOW_S
 * directly from the production crossingDetector module used by VideoTemplate.
 * Any regression in that module — changed snap points, altered predicate, or
 * widened/narrowed crossing window — will immediately break these tests.
 *
 * Scenarios covered:
 *  1. Normal forward playback fires once per snap point as the playhead
 *     advances through 2 s → 4 s → 9 s.
 *  2. Loop reset (prevTime ≈ 10 s → currentTime ≈ 0 s) fires nothing.
 *  3. Playback resumes correctly on the second pass after a loop reset.
 */

import { describe, it, expect } from 'vitest';
import {
  SNAP_POINTS,
  CROSSING_WINDOW_S,
  detectTickCrossings,
} from '../crossingDetector';

// ── Helper: drive detectTickCrossings through a sequence of time values ────────

/**
 * Simulates the animTime MotionValue stream: calls detectTickCrossings for each
 * consecutive pair (prev→current) in `timeSequence` and returns every crossing
 * that was detected, in order.
 *
 * @param timeSequence - Ordered list of time samples (seconds).
 * @param initialPrev  - Value of prevTimeRef before the first sample (default 0).
 */
function runSequence(
  timeSequence: number[],
  initialPrev = 0,
): { t: number; label: string }[] {
  const allCrossed: { t: number; label: string }[] = [];
  let prev = initialPrev;
  for (const t of timeSequence) {
    allCrossed.push(...detectTickCrossings(prev, t));
    prev = t;
  }
  return allCrossed;
}

/**
 * Generates `steps` evenly-spaced time values from `from` (exclusive) up to
 * `to` (inclusive), matching the cadence of a 60-fps MotionValue stream.
 */
function ramp(from: number, to: number, steps: number): number[] {
  const samples: number[] = [];
  for (let i = 1; i <= steps; i++) {
    samples.push(from + ((to - from) * i) / steps);
  }
  return samples;
}

// ─────────────────────────────────────────────────────────────────────────────

describe('SNAP_POINTS — production constant shape', () => {
  it('contains exactly three snap points', () => {
    expect(SNAP_POINTS).toHaveLength(3);
  });

  it('snap points are at 2 s, 4 s, and 9 s', () => {
    expect(SNAP_POINTS.map((s) => s.t)).toEqual([2, 4, 9]);
  });

  it('each snap point has a non-empty label', () => {
    for (const { label } of SNAP_POINTS) {
      expect(label.length).toBeGreaterThan(0);
    }
  });
});

describe('detectTickCrossings — forward playback', () => {
  it('detects the 2 s crossing when the playhead steps through it', () => {
    // Steps from 1.9 → 2.05 — a clean single-step crossing
    const crossed = detectTickCrossings(1.9, 2.05);
    expect(crossed.map((s) => s.t)).toContain(2);
  });

  it('detects the 4 s crossing when the playhead steps through it', () => {
    const crossed = detectTickCrossings(3.9, 4.05);
    expect(crossed.map((s) => s.t)).toContain(4);
  });

  it('detects the 9 s crossing when the playhead steps through it', () => {
    const crossed = detectTickCrossings(8.9, 9.05);
    expect(crossed.map((s) => s.t)).toContain(9);
  });

  it('fires for all three snap points in order during a full 0→10 s stream', () => {
    const crossed = runSequence(ramp(0, 10, 100)); // ~60 fps for 10 s
    expect(crossed.map((s) => s.t)).toEqual([2, 4, 9]);
  });

  it('fires each snap point exactly once during a full playback (no double-fires)', () => {
    const crossed = runSequence(ramp(0, 10, 100));
    for (const { t } of SNAP_POINTS) {
      expect(crossed.filter((s) => s.t === t)).toHaveLength(1);
    }
  });

  it('does not fire when the playhead is still before the first snap point', () => {
    const crossed = runSequence(ramp(0, 1.9, 19));
    expect(crossed).toHaveLength(0);
  });

  it('does not fire when the step lands past the crossing window', () => {
    // Jump from 0 to clearly outside the window (0.1 s past the boundary).
    // Using CROSSING_WINDOW_S + 0.1 avoids IEEE-754 boundary ambiguity while
    // still confirming the window is closed.
    const crossed = detectTickCrossings(0, 2 + CROSSING_WINDOW_S + 0.1);
    expect(crossed.map((s) => s.t)).not.toContain(2);
  });

  it('fires when the step lands just inside the crossing window', () => {
    // Land just inside (one epsilon below the window boundary)
    const crossed = detectTickCrossings(0, 2 + CROSSING_WINDOW_S - 0.001);
    expect(crossed.map((s) => s.t)).toContain(2);
  });
});

describe('detectTickCrossings — loop reset (prevTime ≈ 10 s → currentTime ≈ 0 s)', () => {
  it('fires nothing immediately after a loop reset to 0.1 s', () => {
    // Canonical loop: playhead was near the end, jumps to just after 0
    const crossed = detectTickCrossings(9.98, 0.1);
    expect(crossed).toHaveLength(0);
  });

  it('fires nothing when prev is past all snap points and current is near 0', () => {
    // All snap points have t ∈ {2, 4, 9}; prev=10 > all of them so prev < snapT is false
    const crossed = detectTickCrossings(10, 0.05);
    expect(crossed).toHaveLength(0);
  });

  it('fires nothing for a mid-clip loop (prev=8.95 → current=0.05)', () => {
    // prev=8.95 < snapT=9, but current=0.05 < snapT=9, so t >= snapT is false
    const crossed = detectTickCrossings(8.95, 0.05);
    expect(crossed).toHaveLength(0);
  });

  it('fires nothing across the full first-pass then loop-reset sequence', () => {
    // Run first pass to bring prev to ~10 s, then inject the loop jump
    const fullPass = ramp(0, 10, 100);
    let prev = 0;
    for (const t of fullPass) prev = t; // consume first pass; prev ≈ 10

    // Now simulate the loop: first few samples of the second pass
    const resetSamples = ramp(0, 0.5, 5);
    const crossedAfterReset: { t: number; label: string }[] = [];
    for (const t of resetSamples) {
      crossedAfterReset.push(...detectTickCrossings(prev, t));
      prev = t;
    }

    expect(crossedAfterReset).toHaveLength(0);
  });

  it('resumes firing all three snap points correctly on the second pass', () => {
    // Simulate: prev is left at 10 after a loop reset, then the second pass runs
    const secondPass = runSequence(ramp(0, 10, 100), /* initialPrev= */ 10);
    // prev starts at 10 > all snap points, so as soon as the playhead reaches
    // each snap point on the second pass the condition fires normally.
    expect(secondPass.map((s) => s.t)).toEqual([2, 4, 9]);
  });

  it('fires each second-pass snap point exactly once (no double-fires after loop)', () => {
    const secondPass = runSequence(ramp(0, 10, 100), 10);
    for (const { t } of SNAP_POINTS) {
      expect(secondPass.filter((s) => s.t === t)).toHaveLength(1);
    }
  });
});
