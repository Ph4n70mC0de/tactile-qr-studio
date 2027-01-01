import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import jsQR from 'jsqr';

const VALID_PNG_BYTES = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGMAAQAABQABDQottAAAAABJRU5ErkJggg==',
  'base64'
);

async function mockGitHubApi(page: Page) {
  await page.route('https://api.github.com/**', (route) => {
    const url = route.request().url();
    if (url.includes('/stargazers')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([]),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ stargazers_count: 0 }),
    });
  });
}

test.describe('Tactile QR Studio critical user journeys', () => {
  test.beforeEach(async ({ page }) => {
    await mockGitHubApi(page);
  });

  test('covers all 5 content types, customization, presets, logo upload, real PNG/SVG decode, capacity block, and reset', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const failedSameOrigin: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('requestfailed', (req) => {
      if (req.url().startsWith('http://localhost:4173')) {
        failedSameOrigin.push(`${req.url()} (${req.failure()?.errorText ?? 'failed'})`);
      }
    });

    await page.goto('/');

    // 1. Initial standby state
    await expect(page.getByRole('heading', { name: 'Tactile QR Studio' })).toBeVisible();
    await expect(page.getByText('Enter content to preview', { exact: true })).toBeVisible();
    await expect(page.getByText('Awaiting Payload')).toBeVisible();
    await expect(page.getByRole('button', { name: 'PNG' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'SVG' })).toBeDisabled();

    // 2. All 5 content types (invalid then valid)
    await page.getByRole('radio', { name: /^text$/i }).click();
    await expect(page.getByText('Text content is required.')).toBeVisible();
    await page.getByLabel('Plain Text').fill('Hello E2E 🚀');
    await expect(page.getByText('Signal Locked')).toBeVisible();

    await page.getByRole('radio', { name: /^email$/i }).click();
    await page.getByLabel('Email Address').fill('bad-email');
    await expect(page.getByText('Please enter a valid email address.')).toBeVisible();
    await page.getByLabel('Email Address').fill('qa@example.com');
    await page.getByLabel('Subject (Optional)').fill('Hello & Welcome');
    await expect(page.getByText('Signal Locked')).toBeVisible();

    await page.getByRole('radio', { name: /^phone$/i }).click();
    await page.getByLabel('Phone Number').fill('123');
    await expect(page.getByText('Enter an 11-digit mobile number starting with 09.')).toBeVisible();
    await page.getByLabel('Phone Number').fill('09123456789');
    await expect(page.getByText('Signal Locked')).toBeVisible();

    await page.getByRole('radio', { name: /^wifi$/i }).click();
    await page.getByLabel('Network Name (SSID)').fill('StudioNet');
    await page.getByLabel('Password', { exact: true }).fill('Secret;Pass:123');
    await expect(page.getByText('Signal Locked')).toBeVisible();

    await page.getByRole('radio', { name: /^url$/i }).click();
    const urlInput = page.getByLabel('Website URL');
    await urlInput.fill('javascript:alert(1)');
    await expect(page.getByRole('alert').first()).toContainText('Unsupported protocol');
    await expect(page.getByRole('button', { name: 'PNG' })).toBeDisabled();

    const targetUrl = 'https://tactile-qr-studio.vercel.app';
    await urlInput.fill(targetUrl);
    await expect(page.getByText('Signal Locked')).toBeVisible();
    await expect(page.getByRole('button', { name: 'PNG' })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'SVG' })).toBeEnabled();

    // 3. Appearance customization
    await page.getByRole('tab', { name: 'Appearance' }).click();
    await page.getByRole('radio', { name: 'rounded' }).first().click();
    await page.getByRole('radio', { name: 'Rounded', exact: true }).click();
    await page.getByTitle('Level H').click();
    await page.getByLabel('QR Size').fill('512');
    await expect(page.getByText('512px', { exact: true })).toBeVisible();

    // 4. Center logo upload validation & removal
    const fileInput = page.locator('#logo-file');
    await fileInput.setInputFiles({
      name: 'bad.svg',
      mimeType: 'image/svg+xml',
      buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
    });
    await expect(page.getByRole('alert').filter({ hasText: /SVG logos are not permitted/i })).toBeVisible();

    await fileInput.setInputFiles({
      name: 'logo.png',
      mimeType: 'image/png',
      buffer: VALID_PNG_BYTES,
    });
    await expect(page.getByAltText('Logo preview')).toBeVisible();
    await expect(page.getByText('Logo Size', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Remove' }).click();
    await expect(page.getByAltText('Logo preview')).toHaveCount(0);

    // 5. Design preset application (Neon Violet)
    await page.getByRole('tab', { name: 'Presets' }).click();
    const neonPreset = page.getByRole('button', { name: /Neon Violet/i });
    await neonPreset.click();
    await expect(neonPreset).toHaveAttribute('aria-pressed', 'true');
    await expect(neonPreset.getByText('Active')).toBeVisible();

    // Switch to Classic (dark-on-light square) for strict real-file decode check
    await page.getByRole('button', { name: /Classic/i }).click();

    // 6. Export real PNG and decode actual downloaded PNG pixels in browser canvas
    const pngDownloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'PNG' }).click();
    const pngDownload = await pngDownloadPromise;
    expect(pngDownload.suggestedFilename()).toMatch(/\.png$/);
    expect(pngDownload.suggestedFilename()).not.toMatch(/\.png\.png$/);

    const pngPath = await pngDownload.path();
    expect(pngPath).toBeTruthy();
    const pngBytes = readFileSync(pngPath!);
    expect(pngBytes.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    expect(pngBytes.readUInt32BE(16)).toBe(512);
    expect(pngBytes.readUInt32BE(20)).toBe(512);

    const pngRgba = await page.evaluate(async (b64) => {
      const res = await fetch(`data:image/png;base64,${b64}`);
      const blob = await res.blob();
      const bmp = await createImageBitmap(blob);
      const canvas = document.createElement('canvas');
      canvas.width = bmp.width;
      canvas.height = bmp.height;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(bmp, 0, 0);
      bmp.close();
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      return { width: img.width, height: img.height, data: Array.from(img.data) };
    }, pngBytes.toString('base64'));

    const decodedPng = jsQR(new Uint8ClampedArray(pngRgba.data), pngRgba.width, pngRgba.height, {
      inversionAttempts: 'attemptBoth',
    });
    expect(decodedPng?.data).toBe(targetUrl);

    // 7. Export real SVG and verify extension, XML structure, and browser decode
    const svgDownloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'SVG' }).click();
    const svgDownload = await svgDownloadPromise;
    expect(svgDownload.suggestedFilename()).toMatch(/\.svg$/);
    expect(svgDownload.suggestedFilename()).not.toMatch(/\.svg\.svg$/);

    const svgPath = await svgDownload.path();
    const svgText = readFileSync(svgPath!, 'utf8');
    expect(svgText).toContain('<svg');
    expect(svgText).toContain('viewBox="0 0 512 512"');

    const svgRgba = await page.evaluate(async (svgMarkup) => {
      const blob = new Blob([svgMarkup], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(blob);
      try {
        const img = new Image();
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error('Failed to load exported SVG'));
          img.src = url;
        });
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, 512, 512);
        ctx.drawImage(img, 0, 0, 512, 512);
        const data = ctx.getImageData(0, 0, 512, 512);
        return { width: 512, height: 512, data: Array.from(data.data) };
      } finally {
        URL.revokeObjectURL(url);
      }
    }, svgText);

    const decodedSvg = jsQR(new Uint8ClampedArray(svgRgba.data), svgRgba.width, svgRgba.height, {
      inversionAttempts: 'attemptBoth',
    });
    expect(decodedSvg?.data).toBe(targetUrl);

    // 8. Oversized payload blocks export with no success message
    await page.getByRole('tab', { name: 'Appearance' }).click();
    await page.getByTitle('Level H').click();
    await page.getByRole('tab', { name: 'Content' }).click();
    await page.getByRole('radio', { name: /^text$/i }).click();
    await page.getByLabel('Plain Text').fill('X'.repeat(1300));
    await expect(page.getByText(/exceeds the 1273-byte limit/i)).toBeVisible();
    await expect(page.getByRole('button', { name: 'PNG' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'SVG' })).toBeDisabled();
    await expect(page.getByText('QR code exported successfully!')).toHaveCount(0);

    // 9. Reset editor
    await page.getByRole('button', { name: 'Reset' }).click();
    await expect(page.getByLabel('Website URL')).toHaveValue('');
    await expect(page.getByText('Awaiting Payload')).toBeVisible();
    await expect(page.getByText('Enter content to preview', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'PNG' })).toBeDisabled();

    // 10. Runtime errors & failed same-origin requests
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(failedSameOrigin).toEqual([]);
  });

  test('serves valid PWA manifest and all declared icon/OG assets', async ({ request }) => {
    const manifestRes = await request.get('/manifest.webmanifest');
    expect(manifestRes.status()).toBe(200);
    const manifest = (await manifestRes.json()) as {
      icons: Array<{ src: string; sizes: string; type: string }>;
    };
    expect(manifest.icons.length).toBeGreaterThanOrEqual(3);

    for (const assetPath of [
      '/icon-192.png',
      '/icon-512.png',
      '/apple-touch-icon.png',
      '/favicon.svg',
      '/og-image.png',
    ]) {
      const res = await request.get(assetPath);
      expect(res.status(), assetPath).toBe(200);
      expect((await res.body()).byteLength, assetPath).toBeGreaterThan(100);
    }
  });
});
