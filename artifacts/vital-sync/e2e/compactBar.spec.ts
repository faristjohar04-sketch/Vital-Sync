/**
 * Compact-bar layout — viewport geometry tests
 *
 * Visits /video at 320×480 and 375×500 and asserts:
 *  1. The Export button is fully within the viewport (bounding box does not
 *     extend outside 0..width or 0..height).
 *  2. The Export button is enabled and interactable (not covered by another element).
 *  3. The chevron toggle is visible, within the viewport, and clickable.
 *
 * These tests catch any regression that positions the export panel outside the
 * viewport or lets the portrait thumbnail cover the export button.
 */

import { test, expect, Page, Locator } from '@playwright/test';

// ── Target viewport sizes ─────────────────────────────────────────────────────
const VIEWPORTS = [
  { width: 320, height: 480, label: '320×480' },
  { width: 375, height: 500, label: '375×500' },
] as const;

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Navigate to /video and wait for the export button to be visible.
 * Clears localStorage so tests start from a clean auto-collapse state.
 */
async function gotoVideoPage(page: Page) {
  // Load the page first so we have a browsing context with localStorage
  await page.goto('/video', { waitUntil: 'domcontentloaded' });
  // Clear the panel preference so auto-collapse is driven by viewport height alone
  await page.evaluate(() => {
    localStorage.removeItem('vsExportPanelCollapsed');
    localStorage.removeItem('vsBrandWord1');
    localStorage.removeItem('vsBrandWord2');
    localStorage.removeItem('vsBrandTagline');
  });
  // Reload so the cleared prefs take effect on mount
  await page.reload({ waitUntil: 'networkidle' });
}

/**
 * Assert that a locator's bounding box is fully within the current viewport.
 * Returns the bounding box for additional checks by the caller.
 */
async function assertWithinViewport(
  locator: Locator,
  viewportWidth: number,
  viewportHeight: number,
  label: string,
) {
  const box = await locator.boundingBox();
  expect(box, `${label}: bounding box should not be null (element must be rendered)`).not.toBeNull();
  if (!box) throw new Error('unreachable');

  expect(box.x, `${label}: left edge (${box.x}) must be >= 0`).toBeGreaterThanOrEqual(0);
  expect(box.y, `${label}: top edge (${box.y}) must be >= 0`).toBeGreaterThanOrEqual(0);
  expect(
    box.x + box.width,
    `${label}: right edge (${box.x + box.width}) must be <= viewport width (${viewportWidth})`,
  ).toBeLessThanOrEqual(viewportWidth + 1); // +1 pixel tolerance for sub-pixel rendering
  expect(
    box.y + box.height,
    `${label}: bottom edge (${box.y + box.height}) must be <= viewport height (${viewportHeight})`,
  ).toBeLessThanOrEqual(viewportHeight + 1);

  expect(box.width,  `${label}: element must have positive width`).toBeGreaterThan(0);
  expect(box.height, `${label}: element must have positive height`).toBeGreaterThan(0);

  return box;
}

// ── Tests ─────────────────────────────────────────────────────────────────────

// ── Expanded-panel helpers ────────────────────────────────────────────────────

/**
 * Navigate to /video with the branding panel force-expanded via localStorage,
 * then reload so the preference is active on mount.
 */
async function gotoVideoPageExpanded(page: Page) {
  await page.goto('/video', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    localStorage.setItem('vsExportPanelCollapsed', 'false');
    localStorage.removeItem('vsBrandWord1');
    localStorage.removeItem('vsBrandWord2');
    localStorage.removeItem('vsBrandTagline');
  });
  await page.reload({ waitUntil: 'networkidle' });
}

async function forceExportFailure(page: Page) {
  await page.addInitScript(() => {
    class SupportedMediaRecorder {
      static isTypeSupported() {
        return true;
      }
    }

    Object.defineProperty(window, 'MediaRecorder', {
      configurable: true,
      value: SupportedMediaRecorder,
    });
    Object.defineProperty(HTMLCanvasElement.prototype, 'captureStream', {
      configurable: true,
      value: () => {
        throw new Error('Forced export failure');
      },
    });
  });
}

// ═════════════════════════════════════════════════════════════════════════════
// Expanded-panel geometry tests — 320×480 with panelCollapsed=false
//
// The collapsed-state tests already cover the auto-collapse path.  These tests
// cover the explicit expand path: the user taps the chevron on a 320×480
// viewport, revealing branding inputs and the format selector, and the Export
// button must remain fully within the viewport.
// ═════════════════════════════════════════════════════════════════════════════
test.describe('320×480 — expanded panel (panelCollapsed=false)', () => {
  test.use({ viewport: { width: 320, height: 480 } });

  test('Export button bounding box is fully within the 320×480 viewport when panel is expanded', async ({ page }) => {
    await gotoVideoPageExpanded(page);

    const exportBtn = page.getByRole('button', { name: /export pulse animation/i });
    await expect(exportBtn).toBeVisible();
    await assertWithinViewport(exportBtn, 320, 480, 'Export button (expanded panel, 320×480)');
  });

  test('Export button is interactable (not covered) when panel is expanded at 320×480', async ({ page }) => {
    await gotoVideoPageExpanded(page);

    const exportBtn = page.getByRole('button', { name: /export pulse animation/i });
    await expect(exportBtn).toBeEnabled();
    // hit-test: fails if something overlaps the button
    await exportBtn.click({ trial: true });
  });

  test('branding inputs are visible and within viewport when panel is expanded at 320×480', async ({ page }) => {
    await gotoVideoPageExpanded(page);

    const brandingLabel = page.getByText(/app branding/i);
    await expect(brandingLabel).toBeVisible();
    await assertWithinViewport(brandingLabel, 320, 480, 'App Branding label');
  });

  test('collapse chevron stays within viewport when panel is expanded at 320×480', async ({ page }) => {
    await gotoVideoPageExpanded(page);

    const chevron = page.getByRole('button', { name: /collapse export options/i });
    await expect(chevron).toBeVisible();
    await assertWithinViewport(chevron, 320, 480, 'Collapse chevron');
  });

  test('Export button and collapse chevron remain on the same row when panel is expanded', async ({ page }) => {
    await gotoVideoPageExpanded(page);

    const exportBtn = page.getByRole('button', { name: /export pulse animation/i });
    const chevron   = page.getByRole('button', { name: /collapse export options/i });

    const [btnBox, chevBox] = await Promise.all([
      exportBtn.boundingBox(),
      chevron.boundingBox(),
    ]);

    expect(btnBox,  'Export button must have a bounding box').not.toBeNull();
    expect(chevBox, 'Chevron must have a bounding box').not.toBeNull();
    if (!btnBox || !chevBox) throw new Error('unreachable');

    const btnCentreY  = btnBox.y  + btnBox.height  / 2;
    const chevCentreY = chevBox.y + chevBox.height / 2;
    expect(
      Math.abs(btnCentreY - chevCentreY),
      'Export button and collapse chevron should be on the same horizontal row',
    ).toBeLessThanOrEqual(8);
  });
});

test.describe("320×480 — expanded panel with exportState='error'", () => {
  test.use({ viewport: { width: 320, height: 480 } });

  test('Export button and error message remain reachable after export fails', async ({ page }) => {
    await forceExportFailure(page);
    await gotoVideoPageExpanded(page);

    const exportBtn = page.getByRole('button', { name: /export pulse animation/i });
    await exportBtn.click();

    const errorMessage = page.getByText('Forced export failure');
    await expect(errorMessage).toBeVisible();
    await expect(exportBtn).toContainText(/failed — try again/i);

    await assertWithinViewport(exportBtn, 320, 480, 'Export button after failure');
    await assertWithinViewport(errorMessage, 320, 480, 'Error message after failure');
    await exportBtn.click({ trial: true });
  });
});

for (const vp of VIEWPORTS) {
  test.describe(`${vp.label} viewport`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test('Export button is fully within the viewport', async ({ page }) => {
      await gotoVideoPage(page);

      const exportBtn = page.getByRole('button', { name: /export pulse animation/i });
      await expect(exportBtn).toBeVisible();

      await assertWithinViewport(exportBtn, vp.width, vp.height, 'Export button');
    });

    test('countdown keeps the exporting panel and Export button within the short-window budget', async ({ page }) => {
      await gotoVideoPage(page);

      const exportBtn = page.getByRole('button', { name: /export pulse animation/i });
      await exportBtn.click();

      const countdown = page.getByTestId('export-countdown');
      const exportPanel = page.getByTestId('export-panel');
      await expect(countdown).toContainText(/remaining|finishing/i);
      await expect(exportBtn).toContainText(/rendering/i);

      const [panelBox] = await Promise.all([
        assertWithinViewport(exportPanel, vp.width, vp.height, 'Export panel with countdown'),
        assertWithinViewport(exportBtn, vp.width, vp.height, 'Export button with countdown'),
        assertWithinViewport(countdown, vp.width, vp.height, 'Export countdown'),
      ]);

      expect(
        panelBox.height,
        `Export panel (${panelBox.height}px) must fit within 60% of the ${vp.height}px viewport`,
      ).toBeLessThanOrEqual(vp.height * 0.6);
    });

    test('Export button is enabled and not covered by another element', async ({ page }) => {
      await gotoVideoPage(page);

      const exportBtn = page.getByRole('button', { name: /export pulse animation/i });
      await expect(exportBtn).toBeEnabled();

      // Verify the button is interactable by checking it is not covered.
      // page.locator.click() with { trial: true } does a hit-test: it fails if
      // the button is obscured by an overlapping element (e.g. the portrait thumbnail).
      await exportBtn.click({ trial: true });
    });

    test('chevron toggle is within the viewport', async ({ page }) => {
      await gotoVideoPage(page);

      const chevron = page.getByRole('button', {
        name: /expand export options|collapse export options/i,
      });
      await expect(chevron).toBeVisible();

      await assertWithinViewport(chevron, vp.width, vp.height, 'Chevron toggle');
    });

    test('chevron toggle is clickable (not covered)', async ({ page }) => {
      await gotoVideoPage(page);

      const chevron = page.getByRole('button', {
        name: /expand export options|collapse export options/i,
      });
      await expect(chevron).toBeEnabled();
      // hit-test: fails if something covers the chevron
      await chevron.click({ trial: true });
    });

    test('Export button and chevron are on the same horizontal row (not stacked vertically outside viewport)', async ({ page }) => {
      await gotoVideoPage(page);

      const exportBtn = page.getByRole('button', { name: /export pulse animation/i });
      const chevron   = page.getByRole('button', {
        name: /expand export options|collapse export options/i,
      });

      const [btnBox, chevBox] = await Promise.all([
        exportBtn.boundingBox(),
        chevron.boundingBox(),
      ]);

      expect(btnBox,  'Export button must have a bounding box').not.toBeNull();
      expect(chevBox, 'Chevron must have a bounding box').not.toBeNull();
      if (!btnBox || !chevBox) throw new Error('unreachable');

      // Both elements are on the same row — their vertical centres are within 8 px of each other
      const btnCentreY  = btnBox.y  + btnBox.height  / 2;
      const chevCentreY = chevBox.y + chevBox.height / 2;
      expect(
        Math.abs(btnCentreY - chevCentreY),
        'Export button and chevron should be on the same row',
      ).toBeLessThanOrEqual(8);
    });

    test('portrait thumbnail (when visible) does not overlap the Export button', async ({ page }) => {
      await gotoVideoPage(page);

      // At 320×480, the panel auto-collapses (height 480 < 500) so the format
      // selector (where the Portrait button lives) is hidden. Expand the panel
      // first using the chevron toggle, then switch to portrait format.
      const chevron = page.getByRole('button', {
        name: /expand export options|collapse export options/i,
      });
      if (await chevron.getAttribute('aria-label').then((l) => l?.includes('Expand'))) {
        await chevron.click();
        await page.waitForTimeout(150); // let the panel animate open
      }

      // Switch to portrait format so the thumbnail is visible
      const portraitBtn = page.getByRole('button', { name: /portrait/i });
      if (await portraitBtn.isVisible()) {
        await portraitBtn.click();
        // Wait for thumbnail canvas to appear
        await page.waitForTimeout(400);
      }

      const exportBtn = page.getByRole('button', { name: /export pulse animation/i });
      // Perform a hit-test — if the thumbnail covers the button this will fail
      await exportBtn.click({ trial: true });

      // Also verify the bounding box is still within the viewport after switching to portrait
      await assertWithinViewport(exportBtn, vp.width, vp.height, 'Export button (portrait mode)');
    });
  });
}
