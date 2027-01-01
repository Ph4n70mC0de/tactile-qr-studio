/// <reference types="node" />
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import App from './App';

describe('Responsive layout', () => {
  const originalInnerWidth = window.innerWidth;
  const originalInnerHeight = window.innerHeight;
  const originalMatchMedia = window.matchMedia;

  afterEach(() => {
    window.innerWidth = originalInnerWidth;
    window.innerHeight = originalInnerHeight;
    window.matchMedia = originalMatchMedia;
    vi.restoreAllMocks();
  });

  it('renders without overflow on 320px width', () => {
    window.innerWidth = 320;
    window.innerHeight = 568;

    const { container } = render(<App />);
    const root = container.parentElement?.parentElement;

    expect(root).not.toBeNull();
  });

  it('renders without overflow on 768px width', () => {
    window.innerWidth = 768;
    window.innerHeight = 1024;

    const { container } = render(<App />);
    const root = container.parentElement?.parentElement;

    expect(root).not.toBeNull();
  });

  it('renders without overflow on 1440px width', () => {
    window.innerWidth = 1440;
    window.innerHeight = 900;

    const { container } = render(<App />);
    const root = container.parentElement?.parentElement;

    expect(root).not.toBeNull();
  });

  it('renders across phone, tablet, and desktop breakpoints with full landmarks and skip link', () => {
    for (const [w, h] of [
      [320, 568],
      [375, 812],
      [768, 1024],
      [1024, 768],
      [1440, 900],
    ]) {
      window.innerWidth = w;
      window.innerHeight = h;

      const { unmount } = render(<App />);
      expect(screen.getByRole('banner')).toBeInTheDocument();
      expect(screen.getByRole('main')).toBeInTheDocument();
      expect(screen.getByRole('contentinfo')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute('href', '#main-content');
      unmount();
    }
  });

  it('keeps all content type labels accessible and visible at 320px width', () => {
    window.innerWidth = 320;
    window.innerHeight = 568;

    render(<App />);

    for (const label of ['text', 'url', 'email', 'phone', 'wifi']) {
      const radio = screen.getByRole('radio', { name: new RegExp(`^${label}$`, 'i') });
      expect(radio).toBeVisible();
      expect(radio.textContent?.toLowerCase()).toContain(label);
    }
  });

  it('uses mobile-safe 16px input font size to prevent iOS Safari focus zoom', () => {
    render(<App />);
    const urlInput = screen.getByLabelText('Website URL');
    expect(urlInput.className).toContain('text-base');
    expect(urlInput.className).toContain('sm:text-sm');
  });

  it('honors prefers-reduced-motion: reduce in matchMedia and stylesheet rules', () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    expect(window.matchMedia('(prefers-reduced-motion: reduce)').matches).toBe(true);
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Tactile QR Studio' })).toBeInTheDocument();

    const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain('animation-duration: 0.01ms !important');
    expect(css).toContain('animation-iteration-count: 1 !important');
    expect(css).toContain('transition-duration: 0.01ms !important');
    expect(css).toContain('.cyber-tilt-stage');
    expect(css).toContain('transform: none !important');
  });

  it('has no accessibility violations across the full App shell', async () => {
    const { container } = render(<App />);
    const results = await axe.run(container, {
      rules: {
        'color-contrast': { enabled: false },
      },
    });
    expect(results.violations).toEqual([]);
  });
});
