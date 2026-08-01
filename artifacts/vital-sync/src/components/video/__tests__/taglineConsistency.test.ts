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

import { describe, it, expect, vi } from 'vitest';
import { DEFAULT_TAGLINE, DEFAULT_TITLE_WORDS } from '../videoConstants';
import { RENDERER_DEFAULTS, renderFrame } from '../../../lib/video/canvasExporter';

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

describe('DEFAULT_TITLE_WORDS', () => {
  it('is a tuple of exactly two non-empty strings', () => {
    expect(Array.isArray(DEFAULT_TITLE_WORDS)).toBe(true);
    expect(DEFAULT_TITLE_WORDS).toHaveLength(2);
    expect(DEFAULT_TITLE_WORDS[0].length).toBeGreaterThan(0);
    expect(DEFAULT_TITLE_WORDS[1].length).toBeGreaterThan(0);
  });

  it('matches the expected canonical values', () => {
    // Changing either word here forces a deliberate, reviewable decision —
    // the canvas renderer, live preview, and VideoPage all share this constant.
    expect(DEFAULT_TITLE_WORDS[0]).toBe('Vital');
    expect(DEFAULT_TITLE_WORDS[1]).toBe('Sync');
  });

  it('word count is exactly two (canvas renderer splits on word boundaries)', () => {
    // The canvas renderer renders each word at a separate X offset.
    // If a third word were accidentally added the renderer would silently drop it.
    expect(DEFAULT_TITLE_WORDS).toHaveLength(2);
  });
});

describe('RENDERER_DEFAULTS — canvas renderer is bound to canonical constants', () => {
  it('titleWords is the same object reference as DEFAULT_TITLE_WORDS', () => {
    // Reference equality (toBe, not toEqual) proves the renderer exports the
    // exact same array instance — not a copy with the same values.  If
    // renderFrame / renderThumbnail / exportPulseVideo ever grow a private
    // inline fallback this test will fail even if the words happen to match.
    expect(RENDERER_DEFAULTS.titleWords).toBe(DEFAULT_TITLE_WORDS);
  });

  it('tagline is the same reference as DEFAULT_TAGLINE', () => {
    expect(RENDERER_DEFAULTS.tagline).toBe(DEFAULT_TAGLINE);
  });

  it('titleWords has exactly two entries so the renderer cannot silently drop a word', () => {
    expect(RENDERER_DEFAULTS.titleWords).toHaveLength(2);
  });

  it('both title words are non-empty so an empty fallback cannot pass silently', () => {
    expect(RENDERER_DEFAULTS.titleWords[0].length).toBeGreaterThan(0);
    expect(RENDERER_DEFAULTS.titleWords[1].length).toBeGreaterThan(0);
  });
});

// ── Behavioral coverage: renderFrame actually uses canonical defaults ──────────

/**
 * Build a minimal canvas-context stub that records fillText calls.
 * Only the methods/properties touched by renderFrame need to be present.
 */
function makeMockCtx() {
  const fillTextCalls: Array<[string, number, number]> = [];
  const ctx = {
    fillStyle: '' as string | CanvasGradient | CanvasPattern,
    font: '',
    textAlign: 'start' as CanvasTextAlign,
    textBaseline: 'alphabetic' as CanvasTextBaseline,
    globalAlpha: 1,
    globalCompositeOperation: 'source-over' as GlobalCompositeOperation,
    shadowColor: '',
    shadowBlur: 0,
    fillRect:   vi.fn(),
    save:       vi.fn(),
    restore:    vi.fn(),
    beginPath:  vi.fn(),
    rect:       vi.fn(),
    clip:       vi.fn(),
    drawImage:  vi.fn(),
    createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    fillText: vi.fn((text: string, x: number, y: number) => {
      fillTextCalls.push([text, x, y]);
    }),
  } as unknown as CanvasRenderingContext2D;
  return { ctx, fillTextCalls };
}

function makeMockImg(w = 1920, h = 1080): HTMLImageElement {
  return { naturalWidth: w, naturalHeight: h } as HTMLImageElement;
}

describe('renderFrame — omitted titleWords resolves to canonical defaults', () => {
  it('draws both canonical title words when titleWords is not supplied', () => {
    const { ctx, fillTextCalls } = makeMockCtx();
    // t=5 s is in the typography-visible zone (t >= 2 and t < 9)
    renderFrame(ctx, makeMockImg(), 5, 1920, 1080);

    const texts = fillTextCalls.map(([text]) => text);
    expect(texts).toContain(RENDERER_DEFAULTS.titleWords[0]);
    expect(texts).toContain(RENDERER_DEFAULTS.titleWords[1]);
  });

  it('does not draw more title words than the canonical two', () => {
    const { ctx, fillTextCalls } = makeMockCtx();
    renderFrame(ctx, makeMockImg(), 5, 1920, 1080);

    // Only the two title words plus individual tagline characters should appear.
    // Title-word calls are single short tokens; filter to tokens ≤ 16 chars
    // (max word length) that match a full word (no spaces) drawn before tagline time.
    const wordLike = fillTextCalls
      .map(([t]) => t)
      .filter((t) => t.length <= 16 && !/\s/.test(t));
    // The two canonical words must both be present
    expect(wordLike).toContain(RENDERER_DEFAULTS.titleWords[0]);
    expect(wordLike).toContain(RENDERER_DEFAULTS.titleWords[1]);
    // No mystery third word (anything that isn't a tagline character or the two known words)
    const unknown = wordLike.filter(
      (t) => t !== RENDERER_DEFAULTS.titleWords[0] && t !== RENDERER_DEFAULTS.titleWords[1] && t.length > 1,
    );
    expect(unknown).toHaveLength(0);
  });
});
