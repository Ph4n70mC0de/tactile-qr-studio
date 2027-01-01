import { describe, it, expect } from 'vitest';
import {
  validateLogoFile,
  MAX_LOGO_FILE_SIZE_BYTES,
  MAX_LOGO_DIMENSION,
  ALLOWED_LOGO_MIME_TYPES,
} from './logoValidation';

// Minimal valid 1x1 PNG (67 bytes)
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

// Minimal GIF89a 1x1 header
const VALID_GIF_BYTES = new Uint8Array([
  0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00,
  0x01, 0x00, 0x80, 0x00, 0x00, 0x00, 0x00, 0x00,
  0xff, 0xff, 0xff, 0x2c, 0x00, 0x00, 0x00, 0x00,
  0x01, 0x00, 0x01, 0x00, 0x00, 0x02, 0x02, 0x44,
  0x01, 0x00, 0x3b,
]);

// Minimal JPEG with SOF0 marker declaring 16x12
const VALID_JPEG_BYTES = new Uint8Array([
  0xff, 0xd8, 0xff, 0xc0, 0x00, 0x0b, 0x08,
  0x00, 0x0c, // height = 12
  0x00, 0x10, // width = 16
  0x01, 0x01, 0x11, 0x00,
  0xff, 0xd9,
]);

// Minimal WebP VP8X header declaring 20x10
const VALID_WEBP_BYTES = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x1a, 0x00, 0x00, 0x00,
  0x57, 0x45, 0x42, 0x50,
  0x56, 0x50, 0x38, 0x58, 0x0a, 0x00, 0x00, 0x00,
  0x00, 0x00, 0x00, 0x00,
  0x13, 0x00, 0x00, // width - 1 = 19 -> 20
  0x09, 0x00, 0x00, // height - 1 = 9 -> 10
]);

function makePngWithDimensions(width: number, height: number): Uint8Array {
  const buf = new Uint8Array(VALID_PNG_BYTES);
  const view = new DataView(buf.buffer);
  view.setUint32(16, width, false);
  view.setUint32(20, height, false);
  return buf;
}

describe('validateLogoFile', () => {
  it('exposes documented format and size constraints', () => {
    expect(MAX_LOGO_FILE_SIZE_BYTES).toBe(2 * 1024 * 1024);
    expect(MAX_LOGO_DIMENSION).toBe(4096);
    expect(ALLOWED_LOGO_MIME_TYPES).toEqual(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
  });

  it('accepts a valid PNG image', async () => {
    const file = new File([VALID_PNG_BYTES], 'logo.png', { type: 'image/png' });
    const result = await validateLogoFile(file);
    expect(result).toEqual({ valid: true, detectedType: 'image/png', width: 1, height: 1 });
  });

  it('accepts a valid GIF image', async () => {
    const file = new File([VALID_GIF_BYTES], 'logo.gif', { type: 'image/gif' });
    const result = await validateLogoFile(file);
    expect(result).toEqual({ valid: true, detectedType: 'image/gif', width: 1, height: 1 });
  });

  it('accepts a valid JPEG image', async () => {
    const file = new File([VALID_JPEG_BYTES], 'logo.jpg', { type: 'image/jpeg' });
    const result = await validateLogoFile(file);
    expect(result).toEqual({ valid: true, detectedType: 'image/jpeg', width: 16, height: 12 });
  });

  it('accepts a valid WebP image', async () => {
    const file = new File([VALID_WEBP_BYTES], 'logo.webp', { type: 'image/webp' });
    const result = await validateLogoFile(file);
    expect(result).toEqual({ valid: true, detectedType: 'image/webp', width: 20, height: 10 });
  });

  it('rejects empty files', async () => {
    const file = new File([], 'empty.png', { type: 'image/png' });
    const result = await validateLogoFile(file);
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.code).toBe('logo_empty');
  });

  it('rejects files larger than 2 MB', async () => {
    const oversized = new Uint8Array(MAX_LOGO_FILE_SIZE_BYTES + 1);
    const file = new File([oversized], 'huge.png', { type: 'image/png' });
    const result = await validateLogoFile(file);
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.code).toBe('logo_too_large');
  });

  it('rejects SVG files by MIME type', async () => {
    const file = new File(['<svg xmlns="http://www.w3.org/2000/svg"></svg>'], 'evil.svg', {
      type: 'image/svg+xml',
    });
    const result = await validateLogoFile(file);
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.code).toBe('logo_svg_blocked');
  });

  it('rejects SVG content disguised with image/png MIME type', async () => {
    const file = new File(
      ['<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'],
      'disguised.png',
      { type: 'image/png' }
    );
    const result = await validateLogoFile(file);
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.code).toBe('logo_svg_blocked');
  });

  it('rejects spoofed MIME text files that do not match image magic bytes', async () => {
    const file = new File(['not actually an image'], 'fake.png', { type: 'image/png' });
    const result = await validateLogoFile(file);
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.code).toBe('logo_invalid_signature');
  });

  it('rejects truncated/corrupted PNG files', async () => {
    const truncated = VALID_PNG_BYTES.slice(0, 12);
    const file = new File([truncated], 'broken.png', { type: 'image/png' });
    const result = await validateLogoFile(file);
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.code).toBe('logo_corrupt');
  });

  it('rejects images exceeding 4096x4096 pixels', async () => {
    const bomb = makePngWithDimensions(8192, 8192);
    const file = new File([bomb], 'bomb.png', { type: 'image/png' });
    const result = await validateLogoFile(file);
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.code).toBe('logo_dimensions_too_large');
  });
});
