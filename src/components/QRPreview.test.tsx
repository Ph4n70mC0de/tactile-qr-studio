import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { QRPreview } from './QRPreview';
import { QRAppearance } from '../types';

const baseAppearance: QRAppearance = {
  size: 300,
  margin: 10,
  foregroundColor: '#d8b4fe',
  backgroundColor: '#121324',
  transparentBackground: false,
  moduleStyle: 'rounded',
  finderStyle: 'extra-rounded',
  errorCorrectionLevel: 'Q',
  logoFile: null,
  logoSize: 0.4,
};

describe('QRPreview', () => {
  it('renders standby empty state when data is empty', () => {
    render(<QRPreview data="" appearance={baseAppearance} />);

    expect(screen.getByText('Enter content to preview')).toBeInTheDocument();
    expect(screen.getByText('STANDBY')).toBeInTheDocument();
  });

  it('renders a live QR SVG, displays LOCKED telemetry, and invokes onInstanceReady', () => {
    const onInstanceReady = vi.fn();
    const { container } = render(
      <QRPreview data="https://example.com" appearance={baseAppearance} onInstanceReady={onInstanceReady} />
    );

    expect(screen.queryByText('Enter content to preview')).not.toBeInTheDocument();
    expect(screen.getByText('LOCKED')).toBeInTheDocument();
    expect(onInstanceReady).toHaveBeenCalledTimes(1);

    const qrSvgs = container.querySelectorAll('svg[viewBox="0 0 300 300"]');
    expect(qrSvgs).toHaveLength(1);
  });

  it('updates cleanly without leaving duplicate QR SVG nodes', () => {
    const { container, rerender } = render(
      <QRPreview data="https://example.com" appearance={baseAppearance} />
    );

    expect(container.querySelectorAll('svg[viewBox="0 0 300 300"]')).toHaveLength(1);

    rerender(
      <QRPreview data="https://tactile-qr-studio.vercel.app" appearance={baseAppearance} />
    );

    expect(container.querySelectorAll('svg[viewBox="0 0 300 300"]')).toHaveLength(1);
  });

  it('has no accessibility violations in empty or live state', async () => {
    const { container, rerender } = render(
      <QRPreview data="" appearance={baseAppearance} />
    );

    const emptyResults = await axe.run(container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(emptyResults.violations).toEqual([]);

    rerender(<QRPreview data="https://example.com" appearance={baseAppearance} />);

    const liveResults = await axe.run(container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(liveResults.violations).toEqual([]);
  });
});
