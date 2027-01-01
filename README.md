# Tactile QR Studio

Design and generate custom QR codes with a futuristic animated Dark/Purple cyber-tactile editor.

## Overview

Tactile QR Studio is a client-side React application for creating, customizing, and exporting QR codes. It runs entirely in the browser: no server, no API keys, and no external backend dependencies for QR generation.

## Features

### Content Types
Five supported payload types rendered in real time with `qr-code-styling`:
- **Text**: Plain text messages with character count tracking.
- **URL**: Strict HTTP/HTTPS validation, automatic `https://` normalization for valid domain names, and rejection of unsupported schemes, spaces, control characters, or malformed hostnames.
- **Email**: Address validation with optional subject (≤ 255 chars) and body (≤ 1,000 chars), properly encoded with `URLSearchParams`.
- **Phone**: 11-digit mobile number starting with `09` (non-digits stripped automatically).
- **Wi-Fi**: SSID, optional password with show/hide toggle, encryption (`WPA/WPA2`, `WEP`, `None`), special-character escaping (`\ ; , " :`), control-character rejection, and hidden network flag.

### Futuristic Dark/Purple Animated Interface
- Midnight obsidian-indigo architectural HUD grid canvas with GPU-composited radial ambient violet glows and a diagonal aurora sweep.
- Pointer-tracking neon-purple glass spotlights on tactile cards (`requestAnimationFrame`-coalesced, mouse-only so touch never freezes).
- Traveling neon violet/fuchsia edge-light beam tracers along active panels.
- Diagonal holographic hover sheen sweeps on tactile buttons (desktop pointer devices only), glowing recessed inputs, and GPU-composited plasma-flow sliders.
- Live header telemetry badge (`Signal Locked` / `Awaiting Payload`), **GitHub Star & Stargazers** widget (with 5-minute `sessionStorage` cache and graceful offline fallback), glowing active tab indicator, and one-click `Reset` control.

### Holographic QR Scanner Preview
- Interactive 3D perspective tactile tilt viewport (`±4°`, mouse-only, `requestAnimationFrame`-coalesced).
- Three counter-rotating concentric orbital SVG radar rings (outer 36-tick compass ring, middle segmented lavender arc ring, inner dashed energy ring).
- Glowing neon viewfinder corner brackets with lock-on micro-contraction and a signal-lock perimeter ripple when locking on or changing styles.
- Dual-layer animated horizontal magenta-violet laser scanline beam (subtle and paused on hover when a live QR code is rendered for uninterrupted scanning).
- Standby blueprint targeting reticle with rotating inner ring, 12 drifting micro-particles, live HUD telemetry strips (`OPTICAL MATRIX`, `LOCKED`/`STANDBY`, QR size, ECC level, and module style), accessible encode error fallback, and `sr-only` polite live-region announcements.

### Appearance, Center Logo & Upload Security
- Foreground and background hex color pickers with transparent background option.
- Pixel styles: `square`, `dots`, `rounded`.
- Corner/finder styles: `square`, `dot`, `extra-rounded`.
- Error correction levels: `L`, `M`, `Q`, `H`.
- Custom QR size from `128px` to `1024px` (preview SVG scales responsively without clipping while preserving full export resolution).
- Quiet zone margin control (`0`–`20` modules in UI).
- Optional drag-and-drop or file-picker center logo upload with adjustable logo size, backed by a shared validator (`src/domain/logoValidation.ts`):
  - **Allowed formats**: PNG, JPEG, WebP, and GIF (verified via binary magic bytes, not only MIME/extension).
  - **SVG uploads blocked** (both MIME and `<svg` / `<?xml` content inspection) to prevent embedded script risks.
  - **Size limit**: `2 MB` maximum.
  - **Dimension limit**: `4096 × 4096 px` maximum (parsed from headers before decoding to guard against decompression bombs).
  - **Full decode check**: verified via `createImageBitmap` in supporting browsers, with immediate `bitmap.close()` cleanup and object-URL revocation on change/unmount.

### Design Presets
Nine one-click appearance themes displayed with mini-QR visual swatches and live active-preset highlighting:
- Core presets: **Classic**, **Soft**, **High Contrast**, **Minimal**, **Dark Mode**, **Accent**.
- Dark/Purple futuristic presets (>7:1 WCAG AAA contrast): **Neon Violet**, **Cyber Amethyst**, **Midnight Pulse**.

### QR Reliability & Capacity Limits
Byte-mode UTF-8 payload limits (ISO/IEC 18004 Version 40) enforced in validation and export:

| Error Correction Level | Max UTF-8 Bytes | Dense Warning Threshold (65%) |
|------------------------|-----------------|-------------------------------|
| `L` (~7% recovery) | `2,953` | `1,919` |
| `M` (~15% recovery) | `2,331` | `1,515` |
| `Q` (~25% recovery) | `1,663` | `1,080` |
| `H` (~30% recovery) | `1,273` | `827` |

Validation also checks WCAG `4.5:1` minimum contrast, quiet-zone margin (`≥ 4` modules recommended), logo error-correction (`H` recommended) and logo ratio (`≤ 30%` recommended), and inverted light-on-dark scanner advisories.

### Export
- Client-side **PNG** and **SVG** export using sanitized, length-capped, timestamped filename stems (`qr-code-YYYY-MM-DDTHH-mm-ss.png` / `.svg`) with no double extensions.
- Synchronously flushes latest options before export so rapid edits never produce stale downloads.

### Cross-Device, PWA & Accessibility
- Responsive across narrow phones (`320px`+), notched iOS/Android devices (`viewport-fit=cover` + safe-area insets), tablets, and desktops (`320px`–`1920px` verified in real Chromium via Playwright).
- `16px` mobile input font sizing prevents iOS Safari auto-zoom; `44px` minimum touch targets on sliders, toggles, tabs, and style controls.
- Installable Web App Manifest (`public/manifest.webmanifest`) with `192×192` and `512×512` PNG icons, `180×180` Apple touch icon (`public/apple-touch-icon.png`), SVG favicon (`public/favicon.svg`), and branded `1200×630` Open Graph image (`public/og-image.png`). Note: no service worker is installed, so full offline caching is not claimed.
- Full `prefers-reduced-motion: reduce` support, skip-to-main-content link, semantic `<header>` / `<main>` / `<footer>` landmarks, WAI-ARIA tablist keyboard navigation, live region announcements, and automated `axe-core` tests (including real-browser color contrast checks).

## Getting Started

### Prerequisites

- Node.js 18+ (CI uses Node.js 22)
- npm 10+

### Installation

```bash
npm ci
```

### Development

Start the development server:

```bash
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000) to view the app in your browser.

### Build & Preview

```bash
npm run build
npm run preview
```

## Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start the development server (port 3000) |
| `npm run build` | Build for production |
| `npm run preview` | Preview the production build |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run lint` | Run ESLint |
| `npm run lint:fix` | Run ESLint with auto-fix |
| `npm run test` | Run Vitest unit, integration, QR-decode, responsive, and accessibility tests |
| `npm run test:e2e` | Run Playwright real-browser E2E, 10-viewport responsive, and contrast/a11y tests |
| `npm run test:watch` | Run tests in watch mode |
| `npm run test:ui` | Run tests with the Vitest UI |
| `npm run clean` | Remove the build output directory (`dist/`) |

## Quality Gates & CI/CD

GitHub Actions (`.github/workflows/ci.yml`) runs on pushes and pull requests to `main`:

```bash
npm ci
npm run typecheck
npm run lint
npm run test
npm run build
npm run test:e2e
npm audit --omit=dev --audit-level=high
```

## Security & Deployment Configuration

`vercel.json` configures HTTP security and caching headers:
- `Content-Security-Policy` restricting scripts, frames, base URIs, objects, and form actions (`frame-ancestors 'none'`, `object-src 'none'`, `img-src 'self' data: blob: https://avatars.githubusercontent.com`, `connect-src 'self' https://api.github.com`).
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`
- Immutable long-term caching (`public, max-age=31536000, immutable`) on hashed `/assets/*` bundles.

## Architecture

```
src/
├── App.tsx                    # Studio shell, landmarks, telemetry header, tabs, presets, export & footer
├── main.tsx                   # React entry point
├── index.css                  # Dark/Purple theme tokens, GPU-composited utilities & keyframes
├── types.ts                   # Domain type definitions
├── domain/                    # Pure business logic & validation layer
│   ├── logoValidation.ts      # Binary magic-byte, SVG-block, size, dimension & decode validator
│   ├── qrAppearance.ts        # Appearance defaults and constraints
│   ├── qrExport.ts            # Filename sanitization, capped stems & export helpers
│   ├── qrPayload.ts           # Strict URL normalization, mailto/tel/Wi-Fi payload builders
│   └── qrValidation.ts        # Input rules, UTF-8 byte-mode capacity & reliability advisories
├── hooks/
│   └── useQREditor.ts         # Editor state management (including reset)
├── lib/
│   ├── presets.ts             # 9 design presets (including 3 Dark/Purple AAA themes)
│   └── utils.ts               # Class merging & WCAG contrast ratio helper
└── components/
    ├── GitHubStarBadge.tsx    # Cached live GitHub star count & stargazer avatars
    ├── QRPreview.tsx          # Holographic scanner HUD, deferred SVG preview & error fallback
    ├── QRContentForm.tsx      # Content type input forms
    ├── QRAppearanceForm.tsx   # Appearance customization & validated logo upload controls
    └── ui/                    # Reusable cyber-tactile UI primitives
```

## License

[MIT](./LICENSE)
