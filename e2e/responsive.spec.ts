import { test, expect } from '@playwright/test';

const VIEWPORTS: Array<[number, number]> = [
  [320, 568],
  [360, 740],
  [375, 812],
  [390, 844],
  [430, 932],
  [768, 1024],
  [1024, 768],
  [1280, 720],
  [1440, 900],
  [1920, 1080],
];

const SCREENSHOT_WIDTHS = new Set([375, 768, 1440]);

test.describe('Responsive layout across 10 real viewports', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('https://api.github.com/**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: route.request().url().includes('/stargazers')
          ? '[]'
          : JSON.stringify({ stargazers_count: 0 }),
      })
    );
  });

  for (const [width, height] of VIEWPORTS) {
    test(`renders cleanly without horizontal overflow at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto('/');

      await expect(page.getByRole('heading', { name: 'Tactile QR Studio' })).toBeVisible();
      await expect(page.getByLabel('Website URL')).toBeVisible();
      await expect(page.getByRole('button', { name: 'PNG' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'SVG' })).toBeVisible();
      await expect(page.getByRole('contentinfo')).toBeVisible();

      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(
        overflow.scrollWidth,
        `scrollWidth (${overflow.scrollWidth}) exceeded innerWidth (${overflow.innerWidth}) at ${width}x${height}`
      ).toBeLessThanOrEqual(overflow.innerWidth);

      if (SCREENSHOT_WIDTHS.has(width)) {
        await page.screenshot({
          path: `test-results/screenshots/standby-${width}x${height}.png`,
          fullPage: true,
        });
        await page.getByLabel('Website URL').fill('https://tactile-qr-studio.vercel.app');
        await expect(page.getByText('Signal Locked')).toBeVisible();
        await page.screenshot({
          path: `test-results/screenshots/live-${width}x${height}.png`,
          fullPage: true,
        });
      }
    });
  }
});
