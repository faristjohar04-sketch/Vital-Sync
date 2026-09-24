import { expect, test } from '@playwright/test';

const MAX_LENGTH_TAGLINE = 'W'.repeat(40);

for (const viewport of [
  { name: 'landscape', width: 1920, height: 1080 },
  { name: 'portrait', width: 1080, height: 1920 },
]) {
  test.describe(`${viewport.name} video frame`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test('a 40-character tagline is fully inside the live preview without clipping', async ({ page }) => {
      await page.addInitScript((tagline) => {
        localStorage.setItem('vsBrandTagline', tagline);
      }, MAX_LENGTH_TAGLINE);
      await page.goto('/video', { waitUntil: 'domcontentloaded' });

      const frame = page.getByTestId('scene1-frame');
      const tagline = page.getByTestId('scene1-tagline');
      await expect(frame).toHaveCount(1);
      await expect(tagline).toHaveText(MAX_LENGTH_TAGLINE);

      const frameBox = await frame.boundingBox();
      const taglineBox = await tagline.boundingBox();
      expect(frameBox).not.toBeNull();
      expect(taglineBox).not.toBeNull();
      if (!frameBox || !taglineBox) throw new Error('Scene1 geometry was unavailable');

      expect(taglineBox.x).toBeGreaterThanOrEqual(frameBox.x);
      expect(taglineBox.x + taglineBox.width).toBeLessThanOrEqual(
        frameBox.x + frameBox.width + 1,
      );

      const isClipped = await tagline.evaluate(
        (element) => element.scrollWidth > element.clientWidth + 1,
      );
      expect(isClipped).toBe(false);
    });
  });
}