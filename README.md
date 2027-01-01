# Tactile QR Studio

Design and generate custom QR codes with a futuristic animated Dark/Purple cyber-tactile editor.

## Overview

Tactile QR Studio is a client-side React application for creating, customizing, and exporting QR codes. It runs entirely in the browser: no server, no API keys, and no external backend dependencies for QR generation.

## Features

### Content Types
Five supported payload types rendered in real time with `qr-code-styling`:
- **Text**: Plain text messages with character count tracking (up to 4,296 characters).
- **URL**: Automatic `https://` normalization when no protocol is provided, with HTTP/HTTPS protocol guard.
- **Email**: Address validation with optional subject (≤ 255 chars) and body (≤ 1,000 chars).
- **Phone**: 11-digit mobile number starting with `09` (non-digits stripped automatically).
- **Wi-Fi**: SSID, optional password with show/hide toggle, encryption (`WPA/WPA2`, `WEP`, `None`), and hidden network flag.

### Futuristic Dark/Purple Animated Interface
- Midnight obsidian-indigo architectural HUD grid canvas with drifting ambient violet plasma orbs and a subtle diagonal aurora sweep.
- Pointer-tracking neon-purple glass spotlights on tactile cards (zero React re-renders via CSS custom properties).
- Traveling neon violet/fuchsia edge-light beam tracers along active panels and the export card.
- Diagonal holographic hover sheen sweeps on tactile buttons, glowing recessed inputs, and animated plasma-flow sliders.
- Live header telemetry badge (`Signal Locked` / `Awaiting Payload`) with animated sonar LED, glowing active tab indicator, and one-click `Reset` control.

### Holographic QR Scanner Preview
- Interactive 3D perspective tactile tilt viewport (`±4°`) with pointer-leave reset.
- Three counter-rotating concentric orbital SVG radar rings (outer 36-tick compass ring, middle segmented lavender arc ring, inner dashed energy ring).
- Glowing neon viewfinder corner brackets with lock-on micro-contraction and a signal-lock perimeter ripple when QR content or styles update.
- Dual-layer animated horizontal magenta-violet laser scanline beam (subtle and paused on hover when a live QR code is rendered for uninterrupted scanning).
- Standby blueprint targeting reticle with rotating inner ring, 12 staggered drifting micro-particles, and live HUD telemetry strips (`OPTICAL MATRIX`, `LOCKED`/`STANDBY`, QR size, ECC level, and module style).

### Appearance & Center Logo
- Foreground and background hex color pickers with transparent background option.
- Pixel styles: `square`, `dots`, `rounded`.
- Corner/finder styles: `square`, `dot`, `extra-rounded`.
- Error correction levels: `L`, `M`, `Q`, `H`.
- Custom QR size from `128px` to `1024px` (preview SVG scales responsively without clipping while preserving full export resolution).
- Quiet zone margin control (`0`–`20` modules in UI).
- Optional drag-and-drop or file-picker center logo upload with adjustable logo size.

### Design Presets
Nine one-click appearance themes displayed with mini-QR visual swatches and live active-preset highlighting:
- Core presets: **Classic**, **Soft**, **High Contrast**, **Minimal**, **Dark Mode**, **Accent**.
- Dark/Purple futuristic presets (>10:1 WCAG contrast): **Neon Violet**, **Cyber Amethyst**, **Midnight Pulse**.

### Validation & Export
- Per-type input validation, WCAG `4.5:1` minimum contrast checking, quiet-zone guidance, logo size/error-correction advisories, and payload density warnings.
- Client-side **PNG** and **SVG** export with auto-generated safe filenames and live plasma shimmer export status feedback.

### Accessibility & Motion Safety
- Full `prefers-reduced-motion: reduce` support (disables all animations, transitions, button sheen sweeps, and 3D tilt transforms).
- WAI-ARIA tablist keyboard navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`), labeled inputs, live region announcements, and visible focus rings.
- Responsive layout tested for mobile, tablet, and desktop viewports, with automated `axe-core` accessibility tests.

## Getting Started

### Prerequisites

- Node.js 18+ (tested with Node.js 22+)
- npm 10+

### Installation

```bash
npm install
```

### Development

Start the development server:

```bash
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000) to view the app in your browser.

### Build

Create a production build:

```bash
npm run build
```

### Preview

Preview the production build locally:

```bash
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
| `npm run test` | Run tests once (`vitest run`) |
| `npm run test:watch` | Run tests in watch mode |
| `npm run test:ui` | Run tests with the Vitest UI |
| `npm run clean` | Remove the build output directory (`dist/`) |

## Quality Gates

Every pull request should pass all four gates:

```bash
npm run typecheck  # TypeScript type checking (0 errors)
npm run lint       # ESLint (0 errors)
npm run test       # Vitest (170 tests)
npm run build      # Vite production build
```

## Architecture

```
src/
├── App.tsx                    # Studio shell, telemetry header, tabs, presets, and export card
├── main.tsx                   # React entry point
├── index.css                  # Dark/Purple theme tokens, cyber-tactile utilities, and keyframes
├── types.ts                   # Domain type definitions
├── domain/                    # Business logic layer
│   ├── qrPayload.ts           # QR payload string generation
│   ├── qrValidation.ts        # Input and scan-reliability validation
│   ├── qrAppearance.ts        # Appearance defaults and constraints
│   └── qrExport.ts            # Export format and filename utilities
├── hooks/
│   └── useQREditor.ts         # Editor state management (including reset)
├── lib/
│   ├── presets.ts             # 9 design presets (including Dark/Purple themes)
│   └── utils.ts               # Shared utilities (class merging, contrast ratio)
└── components/
    ├── QRPreview.tsx          # Holographic animated QR scanner HUD & live QR preview
    ├── QRContentForm.tsx      # Content type input forms
    ├── QRAppearanceForm.tsx   # Appearance customization & logo upload controls
    └── ui/                    # Reusable tactile UI primitives
        ├── Button.tsx
        ├── Card.tsx           # Pointer spotlight & optional traveling edge-beam glow
        ├── Input.tsx
        ├── Label.tsx
        ├── Slider.tsx         # Plasma-flow track & LED thumb
        └── Textarea.tsx
```

## Domain Model

### Content Types

| Type | Fields | Validation |
|------|--------|------------|
| `text` | `text: string` | Non-empty, warns on payloads > 4296 chars |
| `url` | `url: string` | Non-empty, HTTP/HTTPS only, auto-adds `https://` |
| `email` | `email`, `subject?`, `body?` | Valid email format, subject ≤ 255 chars |
| `phone` | `phone: string` | 11-digit mobile number starting with `09` (non-digits stripped) |
| `wifi` | `ssid`, `password?`, `encryption`, `hidden` | SSID required, password required for encrypted networks |

### Appearance

| Property | Range | Default |
|----------|-------|---------|
| `size` | `128` – `1024` | `300` |
| `margin` | `0` – `20` in UI (`0` – `40` domain clamp) | `10` |
| `foregroundColor` | Any hex color | `#000000` |
| `backgroundColor` | Any hex color | `#ffffff` |
| `transparentBackground` | `boolean` | `false` |
| `moduleStyle` | `square` \| `dots` \| `rounded` | `square` |
| `finderStyle` | `square` \| `dot` \| `extra-rounded` | `square` |
| `errorCorrectionLevel` | `L` \| `M` \| `Q` \| `H` | `M` |
| `logoFile` | `File \| null` | `null` |
| `logoSize` | `0` – `0.8` | `0.4` |

## Technology Stack

- **React 19** — UI framework
- **TypeScript 5.8** — Type safety
- **Vite 6** — Build tooling and dev server
- **Tailwind CSS 4** — Utility-first styling and theme tokens
- **qr-code-styling** — Client-side QR code rendering and PNG/SVG export
- **Lucide React** — Icons
- **ESLint 9** — Flat-config linting with `jsx-a11y`
- **Vitest 5 & happy-dom** — Unit, responsive, and integration testing
- **@testing-library/react** — Component testing
- **axe-core** — Automated accessibility auditing

## License

[MIT](./LICENSE)
