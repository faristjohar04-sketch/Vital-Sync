// @vitest-environment jsdom

import { render } from '@testing-library/react';
import { motionValue } from 'framer-motion';
import { describe, expect, it } from 'vitest';
import { renderFrame } from '../../../lib/video/canvasExporter';
import { Scene1, taglineFontSize } from '../video_scenes/Scene1';

const MAX_LENGTH_TAGLINE = 'W'.repeat(40);
const GRADIENT_STUB = { addColorStop: () => {} };

function makeMeasuredCanvasContext() {
  let fontSize = 0;
  let fontValue = '';
  const taglineDraws: Array<{ text: string; x: number; width: number }> = [];
  const ctx = {
    get font() { return fontValue; },
    set font(value: string) {
      fontValue = value;
      const match = value.match(/^(?:500|900) (\d+)px/);
      fontSize = match ? Number(match[1]) : 0;
    },
    fillStyle: '' as string | CanvasGradient | CanvasPattern,
    globalAlpha: 1,
    globalCompositeOperation: 'source-over' as GlobalCompositeOperation,
    shadowColor: '',
    shadowBlur: 0,
    textAlign: 'center' as CanvasTextAlign,
    textBaseline: 'middle' as CanvasTextBaseline,
    fillRect: () => {},
    drawImage: () => {},
    save: () => {},
    restore: () => {},
    beginPath: () => {},
    rect: () => {},
    clip: () => {},
    createRadialGradient: () => GRADIENT_STUB as unknown as CanvasGradient,
    createLinearGradient: () => GRADIENT_STUB as unknown as CanvasGradient,
    measureText: (_text: string) => ({ width: fontSize * 0.9 }) as TextMetrics,
    fillText(text: string, x: number) {
      if (ctx.font.startsWith('500 ')) {
        taglineDraws.push({ text, x, width: ctx.measureText(text).width });
      }
    },
    _taglineDraws: taglineDraws,
  };

  return ctx as unknown as CanvasRenderingContext2D & {
    _taglineDraws: Array<{ text: string; x: number; width: number }>;
  };
}

describe('maximum-length tagline containment', () => {
  it.each([
    { orientation: 'landscape', width: 1920, height: 1080 },
    { orientation: 'portrait', width: 1080, height: 1920 },
  ])(
    'keeps every measured canvas glyph inside the $orientation frame',
    ({ width, height }) => {
      const ctx = makeMeasuredCanvasContext();
      const img = { naturalWidth: 1920, naturalHeight: 1080 } as HTMLImageElement;

      renderFrame(ctx, img, 5, width, height, ['Vital', 'Sync'], MAX_LENGTH_TAGLINE);

      expect(ctx._taglineDraws).toHaveLength(40);
      for (const draw of ctx._taglineDraws) {
        const left = draw.x - draw.width / 2;
        const right = draw.x + draw.width / 2;
        expect(left).toBeGreaterThanOrEqual(0);
        expect(right).toBeLessThanOrEqual(width);
      }
    },
  );

  it.each([
    { orientation: 'landscape', width: 1920 },
    { orientation: 'portrait', width: 1080 },
  ])(
    'keeps the live-preview text and tracking inside the $orientation frame',
    ({ width }) => {
      const fontSizePx = parseFloat(taglineFontSize(MAX_LENGTH_TAGLINE)) * width / 100;
      const conservativeGlyphWidth = fontSizePx;
      const letterSpacing = fontSizePx * 0.3;
      const renderedWidth =
        MAX_LENGTH_TAGLINE.length * conservativeGlyphWidth
        + (MAX_LENGTH_TAGLINE.length - 1) * letterSpacing;

      expect(renderedWidth).toBeLessThanOrEqual(width);
    },
  );

  it('keeps clipping on the live-preview tagline and scene boundaries as a backstop', () => {
    const { container } = render(
      <Scene1 animTime={motionValue(5)} tagline={MAX_LENGTH_TAGLINE} />,
    );

    expect(container.firstElementChild?.classList.contains('overflow-hidden')).toBe(true);
    const tagline = container.querySelector('p');
    expect(tagline?.classList.contains('max-w-full')).toBe(true);
    expect(tagline?.classList.contains('overflow-hidden')).toBe(true);
    expect(tagline?.classList.contains('whitespace-nowrap')).toBe(true);
  });
});