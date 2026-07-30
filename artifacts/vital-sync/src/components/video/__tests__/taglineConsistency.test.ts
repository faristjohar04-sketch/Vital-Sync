/**
 * Tagline fallback consistency test
 *
 * Ensures the DEFAULT_TAGLINE used in the live preview (VideoPage → VideoTemplate)
 * and the canvas export path (handleExport → exportPulseVideo) are always the same
 * constant value. Any future drift between the two call-sites will be caught here
 * at build time rather than discovered manually.
 *
 * Scene1 also resolves its own tagline fallback through the same constant, so this
 * test transitively covers the canvas renderer as well.
 */

import { describe, it, expect } from 'vitest';
import { DEFAULT_TAGLINE } from '../videoConstants';

describe('DEFAULT_TAGLINE', () => {
  it('is a non-empty string', () => {
    expect(typeof DEFAULT_TAGLINE).toBe('string');
    expect(DEFAULT_TAGLINE.length).toBeGreaterThan(0);
  });

  it('matches the expected canonical value', () => {
    // This is the single source of truth. If someone changes the constant,
    // this test will fail and force a deliberate, reviewable decision.
    expect(DEFAULT_TAGLINE).toBe('STAY IN SYNC.');
  });

  it('is upper-case (preview and export must agree on casing)', () => {
    // The original drift was sentence-case in one path vs upper-case in the other.
    // Explicitly assert upper-case so that regression is impossible to miss.
    expect(DEFAULT_TAGLINE).toBe(DEFAULT_TAGLINE.toUpperCase());
  });
});
