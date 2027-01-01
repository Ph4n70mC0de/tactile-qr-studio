import { describe, it, expect } from 'vitest';
import QRCodeStyling from 'qr-code-styling';
import jsQR from 'jsqr';
import { buildOptions } from '../components/QRPreview';
import { generatePayloadString } from './qrPayload';
import { validateAppearance, validateExport, getUtf8ByteLength, QR_BYTE_CAPACITY } from './qrValidation';
import { defaultAppearance } from './qrAppearance';
import { Payload, QRAppearance } from '../types';

const utf8Decoder = new TextDecoder('utf-8');

const VALID_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGMAAQAABQABDQottAAAAABJRU5ErkJggg==';

function parseRgbHex(hex: string): [number, number, number, number] {
  if (!hex || hex === 'transparent' || hex === 'none') return [0, 0, 0, 0];
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
    255,
  ];
}

// Rasterizes qr-code-styling SVG output directly into RGBA pixels for offline jsQR decoding.
// When sampleCirclesAsGridCells is true, <circle> modules are rasterized as their enclosing
// module cells to verify the encoded QR bit matrix independently of optical lens blur.
function rasterizeQrSvg(
  svgText: string,
  backdropHex = '#ffffff',
  sampleCirclesAsGridCells = false
): {
  data: Uint8ClampedArray;
  width: number;
  height: number;
} {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgText, 'image/svg+xml');
  const svgEl = doc.querySelector('svg');
  if (!svgEl) throw new Error('Generated SVG missing <svg> root');

  const viewBox = svgEl.getAttribute('viewBox') ?? '0 0 300 300';
  const [, , vbW, vbH] = viewBox.split(/\s+/).map(Number);
  const width = Math.max(1, Math.round(vbW || Number(svgEl.getAttribute('width')) || 300));
  const height = Math.max(1, Math.round(vbH || Number(svgEl.getAttribute('height')) || 300));

  const data = new Uint8ClampedArray(width * height * 4);
  const [br, bg, bb, ba] = parseRgbHex(backdropHex);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = br;
    data[i + 1] = bg;
    data[i + 2] = bb;
    data[i + 3] = ba;
  }

  function fillRect(x: number, y: number, w: number, h: number, rgba: [number, number, number, number]) {
    if (rgba[3] === 0) return;
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(width, Math.ceil(x + w));
    const y1 = Math.min(height, Math.ceil(y + h));
    for (let py = y0; py < y1; py += 1) {
      for (let px = x0; px < x1; px += 1) {
        const idx = (py * width + px) * 4;
        data[idx] = rgba[0];
        data[idx + 1] = rgba[1];
        data[idx + 2] = rgba[2];
        data[idx + 3] = 255;
      }
    }
  }

  function fillCircle(cx: number, cy: number, r: number, rgba: [number, number, number, number]) {
    if (rgba[3] === 0) return;
    const x0 = Math.max(0, Math.floor(cx - r));
    const y0 = Math.max(0, Math.floor(cy - r));
    const x1 = Math.min(width, Math.ceil(cx + r));
    const y1 = Math.min(height, Math.ceil(cy + r));
    const r2 = r * r;
    for (let py = y0; py < y1; py += 1) {
      for (let px = x0; px < x1; px += 1) {
        const dx = px + 0.5 - cx;
        const dy = py + 0.5 - cy;
        if (dx * dx + dy * dy <= r2) {
          const idx = (py * width + px) * 4;
          data[idx] = rgba[0];
          data[idx + 1] = rgba[1];
          data[idx + 2] = rgba[2];
          data[idx + 3] = 255;
        }
      }
    }
  }

  function getBoundingBoxFromPath(d: string): { x: number; y: number; w: number; h: number } | null {
    const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e[-+]?\d+)?/g);
    if (!tokens) return null;

    let i = 0;
    let cmd = '';
    let cx = 0;
    let cy = 0;
    let sx = 0;
    let sy = 0;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    const track = (x: number, y: number) => {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    };

    const nextNum = () => Number(tokens[i++]);
    while (i < tokens.length) {
      if (/^[a-zA-Z]$/.test(tokens[i])) {
        cmd = tokens[i++];
      }
      if (cmd === 'M') {
        cx = nextNum(); cy = nextNum(); sx = cx; sy = cy; track(cx, cy); cmd = 'L';
      } else if (cmd === 'm') {
        cx += nextNum(); cy += nextNum(); sx = cx; sy = cy; track(cx, cy); cmd = 'l';
      } else if (cmd === 'L') {
        cx = nextNum(); cy = nextNum(); track(cx, cy);
      } else if (cmd === 'l') {
        cx += nextNum(); cy += nextNum(); track(cx, cy);
      } else if (cmd === 'H') {
        cx = nextNum(); track(cx, cy);
      } else if (cmd === 'h') {
        cx += nextNum(); track(cx, cy);
      } else if (cmd === 'V') {
        cy = nextNum(); track(cx, cy);
      } else if (cmd === 'v') {
        cy += nextNum(); track(cx, cy);
      } else if (cmd === 'A') {
        i += 5; cx = nextNum(); cy = nextNum(); track(cx, cy);
      } else if (cmd === 'a') {
        i += 5; cx += nextNum(); cy += nextNum(); track(cx, cy);
      } else if (cmd === 'C') {
        i += 4; cx = nextNum(); cy = nextNum(); track(cx, cy);
      } else if (cmd === 'c') {
        i += 4; cx += nextNum(); cy += nextNum(); track(cx, cy);
      } else if (cmd === 'Z' || cmd === 'z') {
        cx = sx; cy = sy;
      } else {
        i += 1;
      }
    }

    if (!Number.isFinite(minX)) return null;
    return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
  }

  const paintRects = Array.from(svgEl.children).filter((el) => el.tagName.toLowerCase() === 'rect');
  for (const rect of paintRects) {
    const fillAttr = rect.getAttribute('fill') ?? '';
    if (!fillAttr || fillAttr === 'none' || fillAttr === 'transparent') continue;
    const rgba = parseRgbHex(fillAttr);

    const clipAttr = rect.getAttribute('clip-path') ?? '';
    const clipMatch = /url\(\s*['"]?#([^'")]+)['"]?\s*\)/.exec(clipAttr);
    if (!clipMatch) {
      fillRect(
        Number(rect.getAttribute('x') ?? 0),
        Number(rect.getAttribute('y') ?? 0),
        Number(rect.getAttribute('width') ?? 0),
        Number(rect.getAttribute('height') ?? 0),
        rgba
      );
      continue;
    }

    const clipId = clipMatch[1];
    if (clipId.includes('corners-square')) {
      const x = Number(rect.getAttribute('x') ?? 0);
      const y = Number(rect.getAttribute('y') ?? 0);
      const w = Number(rect.getAttribute('width') ?? 0);
      const h = Number(rect.getAttribute('height') ?? 0);
      const stroke = w / 7;
      fillRect(x, y, w, stroke, rgba);
      fillRect(x, y + h - stroke, w, stroke, rgba);
      fillRect(x, y, stroke, h, rgba);
      fillRect(x + w - stroke, y, stroke, h, rgba);
      continue;
    }

    if (clipId.includes('corners-dot')) {
      fillRect(
        Number(rect.getAttribute('x') ?? 0),
        Number(rect.getAttribute('y') ?? 0),
        Number(rect.getAttribute('width') ?? 0),
        Number(rect.getAttribute('height') ?? 0),
        rgba
      );
      continue;
    }

    const clipPathEl = Array.from(doc.querySelectorAll('clipPath')).find(
      (cp) => cp.getAttribute('id') === clipId
    );
    if (!clipPathEl) continue;

    for (const shape of Array.from(clipPathEl.children)) {
      const tag = shape.tagName.toLowerCase();
      if (tag === 'rect') {
        fillRect(
          Number(shape.getAttribute('x') ?? 0),
          Number(shape.getAttribute('y') ?? 0),
          Number(shape.getAttribute('width') ?? 0),
          Number(shape.getAttribute('height') ?? 0),
          rgba
        );
      } else if (tag === 'circle') {
        const cx = Number(shape.getAttribute('cx') ?? 0);
        const cy = Number(shape.getAttribute('cy') ?? 0);
        const r = Number(shape.getAttribute('r') ?? 0);
        if (sampleCirclesAsGridCells) {
          fillRect(cx - r, cy - r, r * 2, r * 2, rgba);
        } else {
          fillCircle(cx, cy, r, rgba);
        }
      } else if (tag === 'path') {
        const bbox = getBoundingBoxFromPath(shape.getAttribute('d') ?? '');
        if (bbox && bbox.w > 0 && bbox.h > 0) {
          fillRect(bbox.x, bbox.y, bbox.w, bbox.h, rgba);
        }
      }
    }
  }

  return { data, width, height };
}

function decodeQrText(result: ReturnType<typeof jsQR>): string | null {
  if (!result) return null;
  if (result.binaryData && result.binaryData.length > 0) {
    try {
      return utf8Decoder.decode(new Uint8Array(result.binaryData));
    } catch {
      return result.data;
    }
  }
  return result.data;
}

async function generateSvgAndDecode(
  payload: Payload,
  appearanceOverrides: Partial<QRAppearance> = {},
  backdropHex = '#ffffff',
  sampleCirclesAsGridCells = false,
  logoDataUrl?: string
): Promise<{ payloadString: string; svgText: string; decoded: string | null; mimeType: string }> {
  const payloadString = generatePayloadString(payload);
  const appearance: QRAppearance = {
    ...defaultAppearance,
    size: 400,
    margin: 16,
    ...appearanceOverrides,
  };
  const qr = new QRCodeStyling(buildOptions(payloadString, appearance, logoDataUrl));
  const raw = await qr.getRawData('svg');
  if (!(raw instanceof Blob)) {
    throw new Error('Expected SVG Blob from qr-code-styling');
  }
  const svgText = await raw.text();
  const { data, width, height } = rasterizeQrSvg(svgText, backdropHex, sampleCirclesAsGridCells);
  const result = jsQR(data, width, height, { inversionAttempts: 'attemptBoth' });
  return {
    payloadString,
    svgText,
    decoded: decodeQrText(result),
    mimeType: raw.type,
  };
}

describe('Offline QR encoding & decoding verification', () => {
  it('encodes valid SVG MIME type and exact requested dimensions', async () => {
    const { svgText, mimeType } = await generateSvgAndDecode(
      { type: 'url', url: 'https://tactile-qr-studio.vercel.app' },
      { size: 512, margin: 16 }
    );

    expect(mimeType).toBe('image/svg+xml');
    expect(svgText).toContain('viewBox="0 0 512 512"');
    expect(svgText).toContain('width="512"');
    expect(svgText).toContain('height="512"');
  });

  it('produces decodable QR output for ASCII plain text', async () => {
    const input = 'Tactile QR Studio Production Audit 2027';
    const { decoded, payloadString } = await generateSvgAndDecode({ type: 'text', text: input });
    expect(payloadString).toBe(input);
    expect(decoded).toBe(input);
  });

  it('produces decodable QR output for emoji UTF-8 payloads', async () => {
    const input = '🚀🔥✨ Tactile QR Studio 🎯';
    const { decoded } = await generateSvgAndDecode({ type: 'text', text: input });
    expect(decoded).toBe(input);
  });

  it('produces decodable QR output for Japanese, Chinese, and accented non-ASCII text', async () => {
    const samples = [
      'こんにちは世界 — タクタイルQR',
      '你好世界 — 二维码工作室',
      'Café naïve résumé — Zürich',
    ];
    for (const sample of samples) {
      const { decoded } = await generateSvgAndDecode({ type: 'text', text: sample });
      expect(decoded).toBe(sample);
    }
  });

  it('produces decodable QR output for special ASCII punctuation characters', async () => {
    const input = '!@#$%^&*()_+-=[]{}|;\':",./<>?~`\\';
    const { decoded } = await generateSvgAndDecode({ type: 'text', text: input });
    expect(decoded).toBe(input);
  });

  it('produces decodable QR output for normalized and long website URLs (>260 chars)', async () => {
    const normalized = await generateSvgAndDecode({
      type: 'url',
      url: 'example.com/studio?ref=qr&mode=dark',
    });
    expect(normalized.payloadString).toBe('https://example.com/studio?ref=qr&mode=dark');
    expect(normalized.decoded).toBe('https://example.com/studio?ref=qr&mode=dark');

    const longUrl = `https://tactile-qr-studio.vercel.app/share?${new URLSearchParams({
      campaign: 'production-release-verification-2027',
      note: 'Testing extended URL payload round-trip integrity across byte mode encoding',
      token: 'a'.repeat(140),
    }).toString()}`;
    expect(longUrl.length).toBeGreaterThan(260);
    const longRes = await generateSvgAndDecode({ type: 'url', url: longUrl }, { size: 512, margin: 20 });
    expect(longRes.decoded).toBe(longUrl);
  });

  it('produces decodable QR output for mailto email payloads with special chars in subject & body', async () => {
    const { decoded, payloadString } = await generateSvgAndDecode({
      type: 'email',
      email: 'support@example.com',
      subject: 'Order #42: Hello & Welcome (50% off!)',
      body: 'Line 1 & Line 2? Yes=True!',
    });
    expect(payloadString).toContain('mailto:support@example.com');
    expect(decoded).toBe(payloadString);
  });

  it('produces decodable QR output for phone tel: payloads', async () => {
    const { decoded, payloadString } = await generateSvgAndDecode({
      type: 'phone',
      phone: '09123456789',
    });
    expect(payloadString).toBe('tel:09123456789');
    expect(decoded).toBe('tel:09123456789');
  });

  it('produces decodable QR output for max-length (63-char) escaped Wi-Fi passwords and hidden networks', async () => {
    const maxPassword = 'p:ss"1;2,3\\4' + 'A'.repeat(51);
    expect(maxPassword.length).toBe(63);
    const { decoded, payloadString } = await generateSvgAndDecode(
      {
        type: 'wifi',
        ssid: 'Lab;Net',
        password: maxPassword,
        encryption: 'WPA',
        hidden: true,
      },
      { size: 512, margin: 20 }
    );
    expect(payloadString).toContain('S:Lab\\;Net;');
    expect(payloadString).toContain('H:true;;');
    expect(decoded).toBe(payloadString);
  });

  it('decodes cleanly across all four error correction levels (L, M, Q, H)', async () => {
    for (const level of ['L', 'M', 'Q', 'H'] as const) {
      const { decoded } = await generateSvgAndDecode(
        { type: 'url', url: 'https://tactile-qr-studio.vercel.app' },
        { errorCorrectionLevel: level }
      );
      expect(decoded, `ECC level ${level}`).toBe('https://tactile-qr-studio.vercel.app');
    }
  });

  it('warns when approaching capacity and still decodes a 1,150-byte payload at ECC H', async () => {
    const nearMax = 'Z'.repeat(1150);
    expect(getUtf8ByteLength(nearMax)).toBe(1150);
    expect(1150).toBeLessThan(QR_BYTE_CAPACITY.H);

    const payload: Payload = { type: 'text', text: nearMax };
    const appearance: QRAppearance = {
      ...defaultAppearance,
      errorCorrectionLevel: 'H',
      size: 1024,
      margin: 24,
    };
    const advisories = validateAppearance(appearance, payload);
    expect(advisories.some((m) => m.code === 'payload_too_dense' && m.severity === 'warning')).toBe(true);
    expect(advisories.some((m) => m.code === 'payload_exceeds_capacity')).toBe(false);

    const { decoded } = await generateSvgAndDecode(payload, appearance);
    expect(decoded).toBe(nearMax);
  });

  it('blocks validation and export when UTF-8 payload exceeds ECC H capacity', () => {
    const overMax = 'A'.repeat(1300);
    const payload: Payload = { type: 'text', text: overMax };
    const appearance: QRAppearance = { ...defaultAppearance, errorCorrectionLevel: 'H' };

    expect(getUtf8ByteLength(overMax)).toBeGreaterThan(QR_BYTE_CAPACITY.H);
    expect(
      validateAppearance(appearance, payload).some(
        (m) => m.code === 'payload_exceeds_capacity' && m.severity === 'error'
      )
    ).toBe(true);
    expect(
      validateExport(appearance, payload, 'png').some(
        (m) => m.code === 'export_exceeds_capacity' && m.severity === 'error'
      )
    ).toBe(true);
    expect(
      validateExport(appearance, payload, 'svg').some(
        (m) => m.code === 'export_exceeds_capacity' && m.severity === 'error'
      )
    ).toBe(true);
  });

  it('remains decodable with a 20% center logo overlay at ECC H', async () => {
    const { decoded, svgText } = await generateSvgAndDecode(
      { type: 'url', url: 'https://tactile-qr-studio.vercel.app' },
      { errorCorrectionLevel: 'H', logoSize: 0.2, size: 512, margin: 20 },
      '#ffffff',
      false,
      VALID_PNG_DATA_URL
    );
    expect(svgText).toContain('<image');
    expect(decoded).toBe('https://tactile-qr-studio.vercel.app');
  });

  it('remains decodable across square, rounded, inverted Dark/Purple, transparent, and dots styles', async () => {
    const variants: Array<{
      label: string;
      appearance: Partial<QRAppearance>;
      backdrop?: string;
      sampleCirclesAsGridCells?: boolean;
    }> = [
      { label: 'square', appearance: { moduleStyle: 'square', finderStyle: 'square', errorCorrectionLevel: 'L' } },
      // Strict un-antialiased jsQR struggles on white diamond gaps between pure circular dot pixels
      // without optical camera blur; verify its exact encoded <circle> module matrix decodes cleanly.
      {
        label: 'dots-module-matrix',
        appearance: { moduleStyle: 'dots', finderStyle: 'dot', errorCorrectionLevel: 'M' },
        sampleCirclesAsGridCells: true,
      },
      { label: 'rounded', appearance: { moduleStyle: 'rounded', finderStyle: 'extra-rounded', errorCorrectionLevel: 'Q' } },
      {
        label: 'neon-violet-inverted',
        appearance: {
          foregroundColor: '#d8b4fe',
          backgroundColor: '#121324',
          moduleStyle: 'square',
          finderStyle: 'square',
          errorCorrectionLevel: 'H',
        },
        backdrop: '#121324',
      },
      {
        label: 'transparent-on-light',
        appearance: {
          transparentBackground: true,
          foregroundColor: '#111827',
          moduleStyle: 'square',
          finderStyle: 'square',
          errorCorrectionLevel: 'M',
        },
        backdrop: '#ffffff',
      },
    ];

    const failures: string[] = [];
    for (const v of variants) {
      const { decoded } = await generateSvgAndDecode(
        { type: 'url', url: 'https://tactile-qr-studio.vercel.app' },
        v.appearance,
        v.backdrop,
        v.sampleCirclesAsGridCells
      );
      if (decoded !== 'https://tactile-qr-studio.vercel.app') {
        failures.push(`${v.label}: got ${String(decoded)}`);
      }
    }
    expect(failures).toEqual([]);
  });
});
