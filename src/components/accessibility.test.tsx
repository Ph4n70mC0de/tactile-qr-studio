import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import axe from 'axe-core';

import { QRContentForm } from './QRContentForm';
import { QRAppearanceForm } from './QRAppearanceForm';
import App from '../App';
import { Payload, QRAppearance } from '../types';
import { getContrastRatio } from '../lib/utils';
import { PRESETS } from '../lib/presets';

const textPayload: Payload = { type: 'text', text: 'Hello World' };
const urlPayload: Payload = { type: 'url', url: 'https://example.com' };
const wifiPayload: Payload = {
  type: 'wifi',
  ssid: 'MyNetwork',
  password: 'secret123',
  encryption: 'WPA',
  hidden: false,
};

const VALID_PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41,
  0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00,
  0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
  0x42, 0x60, 0x82,
]);

const baseAppearance: QRAppearance = {
  size: 300,
  margin: 10,
  foregroundColor: '#000000',
  backgroundColor: '#ffffff',
  transparentBackground: false,
  moduleStyle: 'square',
  finderStyle: 'square',
  errorCorrectionLevel: 'M',
  logoFile: null,
  logoSize: 0.4,
};

// Note: happy-dom does not compute stylesheet visual colors, so axe's color-contrast rule
// is disabled here and verified programmatically below via getContrastRatio().
async function checkAxe(node: HTMLElement) {
  return axe.run(node, {
    rules: {
      'color-contrast': { enabled: false },
    },
  });
}

describe('QRContentForm accessibility', () => {
  it('has no accessibility violations with text payload', async () => {
    const { container } = render(<QRContentForm payload={textPayload} onChange={vi.fn()} />);
    const results = await checkAxe(container);
    expect(results.violations).toEqual([]);
  });

  it('has no accessibility violations with url payload', async () => {
    const { container } = render(<QRContentForm payload={urlPayload} onChange={vi.fn()} />);
    const results = await checkAxe(container);
    expect(results.violations).toEqual([]);
  });

  it('has no accessibility violations with wifi payload', async () => {
    const { container } = render(<QRContentForm payload={wifiPayload} onChange={vi.fn()} />);
    const results = await checkAxe(container);
    expect(results.violations).toEqual([]);
  });

  it('has no accessibility violations with empty text payload', async () => {
    const { container } = render(<QRContentForm payload={{ type: 'text', text: '' }} onChange={vi.fn()} />);
    const results = await checkAxe(container);
    expect(results.violations).toEqual([]);
  });

  it('has no accessibility violations with unsupported URL protocol', async () => {
    const { container } = render(
      <QRContentForm payload={{ type: 'url', url: 'javascript:alert(1)' }} onChange={vi.fn()} />
    );
    const results = await checkAxe(container);
    expect(results.violations).toEqual([]);
  });
});

describe('QRAppearanceForm accessibility', () => {
  it('has no accessibility violations with default appearance', async () => {
    const { container } = render(<QRAppearanceForm appearance={baseAppearance} onChange={vi.fn()} />);
    const results = await checkAxe(container);
    expect(results.violations).toEqual([]);
  });

  it('has no accessibility violations with transparent background', async () => {
    const transparentAppearance: QRAppearance = { ...baseAppearance, transparentBackground: true };
    const { container } = render(<QRAppearanceForm appearance={transparentAppearance} onChange={vi.fn()} />);
    const results = await checkAxe(container);
    expect(results.violations).toEqual([]);
  });

  it('has no accessibility violations with valid logo file', async () => {
    const withLogo: QRAppearance = {
      ...baseAppearance,
      logoFile: new File([VALID_PNG_BYTES], 'logo.png', { type: 'image/png' }),
    };
    const { container } = render(<QRAppearanceForm appearance={withLogo} onChange={vi.fn()} />);
    const results = await checkAxe(container);
    expect(results.violations).toEqual([]);
  });
});

describe('Dark/Purple WCAG color contrast audit', () => {
  const themePairs: Array<[string, string, string, number]> = [
    ['primary text on canvas', '#e6e9f7', '#11121f', 4.5],
    ['primary text on card surface', '#e6e9f7', '#1d1f33', 4.5],
    ['muted text on canvas', '#8f96b8', '#11121f', 4.5],
    ['muted text on card surface', '#8f96b8', '#1d1f33', 4.5],
    ['active tab lavender on recessed tab well', '#d8b4fe', '#141625', 4.5],
    ['error banner text on crimson surface', '#fca5a5', '#3a1825', 4.5],
    ['warning banner text on amber surface', '#fde68a', '#3b2416', 4.5],
  ];

  for (const [label, fg, bg, minRatio] of themePairs) {
    it(`meets >= ${minRatio}:1 for ${label}`, () => {
      expect(getContrastRatio(fg, bg)).toBeGreaterThanOrEqual(minRatio);
    });
  }

  it('ensures all Dark/Purple presets exceed 7:1 AAA contrast', () => {
    for (const id of ['neon-violet', 'cyber-amethyst', 'midnight-pulse']) {
      const preset = PRESETS.find((p) => p.id === id);
      expect(preset).toBeDefined();
      const fg = preset?.appearance.foregroundColor ?? '#000000';
      const bg = preset?.appearance.backgroundColor ?? '#ffffff';
      expect(getContrastRatio(fg, bg)).toBeGreaterThanOrEqual(7);
    }
  });
});

describe('WAI-ARIA keyboard navigation and Reset', () => {
  it('supports ArrowRight, ArrowLeft, Home, and End across tabs', () => {
    render(<App />);

    const contentTab = screen.getByRole('tab', { name: 'Content' });
    const appearanceTab = screen.getByRole('tab', { name: 'Appearance' });
    const presetsTab = screen.getByRole('tab', { name: 'Presets' });

    contentTab.focus();
    fireEvent.keyDown(contentTab, { key: 'ArrowRight' });
    expect(appearanceTab).toHaveAttribute('aria-selected', 'true');
    expect(appearanceTab).toHaveFocus();

    fireEvent.keyDown(appearanceTab, { key: 'End' });
    expect(presetsTab).toHaveAttribute('aria-selected', 'true');
    expect(presetsTab).toHaveFocus();

    fireEvent.keyDown(presetsTab, { key: 'Home' });
    expect(contentTab).toHaveAttribute('aria-selected', 'true');
    expect(contentTab).toHaveFocus();

    fireEvent.keyDown(contentTab, { key: 'ArrowLeft' });
    expect(presetsTab).toHaveAttribute('aria-selected', 'true');
    expect(presetsTab).toHaveFocus();
  });

  it('resets payload and status cleanly when Reset is clicked', () => {
    render(<App />);

    const urlInput = screen.getByLabelText('Website URL') as HTMLInputElement;
    fireEvent.change(urlInput, { target: { value: 'https://example.com' } });
    expect(urlInput.value).toBe('https://example.com');
    expect(screen.getByText('Signal Locked')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(urlInput.value).toBe('');
    expect(screen.getByText('Awaiting Payload')).toBeInTheDocument();
  });
});
