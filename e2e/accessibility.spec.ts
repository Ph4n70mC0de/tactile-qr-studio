import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('Real-browser accessibility, contrast & reduced motion', () => {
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

  test('passes axe-core WITH color-contrast enabled across Content, Appearance, and Presets', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    // Content tab (empty error state)
    const contentEmpty = await new AxeBuilder({ page }).analyze();
    expect(contentEmpty.violations).toEqual([]);

    // Content tab (valid live QR state)
    await page.getByLabel('Website URL').fill('https://tactile-qr-studio.vercel.app');
    await expect(page.getByText('Signal Locked')).toBeVisible();
    const contentLive = await new AxeBuilder({ page }).analyze();
    expect(contentLive.violations).toEqual([]);

    // Appearance tab
    await page.getByRole('tab', { name: 'Appearance' }).click();
    const appearance = await new AxeBuilder({ page }).analyze();
    expect(appearance.violations).toEqual([]);

    // Presets tab
    await page.getByRole('tab', { name: 'Presets' }).click();
    const presets = await new AxeBuilder({ page }).analyze();
    expect(presets.violations).toEqual([]);
  });

  test('supports keyboard navigation, skip link, and visible focus indicators', async ({ page }) => {
    await page.goto('/');

    await page.keyboard.press('Tab');
    const skipLink = page.getByRole('link', { name: 'Skip to main content' });
    await expect(skipLink).toBeFocused();
    await expect(skipLink).toBeVisible();

    const contentTab = page.getByRole('tab', { name: 'Content' });
    await contentTab.focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: 'Appearance' })).toBeFocused();
    await expect(page.getByRole('tab', { name: 'Appearance' })).toHaveAttribute('aria-selected', 'true');

    await page.keyboard.press('End');
    await expect(page.getByRole('tab', { name: 'Presets' })).toBeFocused();

    await page.keyboard.press('Home');
    await expect(contentTab).toBeFocused();
  });

  test('disables CSS animations and 3D tilt when prefers-reduced-motion: reduce is emulated', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');

    const normalDuration = await page.evaluate(() => {
      const el = document.querySelector('.cyber-scanline-beam')!;
      return parseFloat(getComputedStyle(el).animationDuration);
    });
    expect(normalDuration).toBeGreaterThan(1);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    const reducedState = await page.evaluate(
      () =>
        new Promise<{ beamDuration: number; stageTransform: string }>((resolve) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              const beam = document.querySelector('.cyber-scanline-beam')!;
              const stage = document.querySelector('.cyber-tilt-stage')!;
              resolve({
                beamDuration: parseFloat(getComputedStyle(beam).animationDuration),
                stageTransform: getComputedStyle(stage).transform,
              });
            });
          });
        })
    );
    expect(reducedState.beamDuration).toBeLessThanOrEqual(0.01);
    expect(reducedState.stageTransform).toBe('none');
  });
});
