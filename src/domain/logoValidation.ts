export const MAX_LOGO_FILE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_LOGO_DIMENSION = 4096;

export const ALLOWED_LOGO_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
] as const;

export type AllowedLogoMimeType = (typeof ALLOWED_LOGO_MIME_TYPES)[number];

export const LOGO_FILE_ACCEPT = ALLOWED_LOGO_MIME_TYPES.join(',');

export type LogoValidationErrorCode =
  | 'logo_empty'
  | 'logo_too_large'
  | 'logo_svg_blocked'
  | 'logo_invalid_signature'
  | 'logo_corrupt'
  | 'logo_dimensions_too_large'
  | 'logo_decode_failed';

export type LogoValidationResult =
  | {
      valid: true;
      detectedType: AllowedLogoMimeType;
      width: number;
      height: number;
    }
  | {
      valid: false;
      code: LogoValidationErrorCode;
      message: string;
    };

function readUint24LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16);
}

function looksLikeSvgOrXml(bytes: Uint8Array): boolean {
  const sampleLength = Math.min(bytes.length, 512);
  let text = '';
  for (let i = 0; i < sampleLength; i += 1) {
    text += String.fromCharCode(bytes[i]);
  }
  const normalized = text.trimStart().toLowerCase();
  return (
    normalized.startsWith('<svg') ||
    normalized.startsWith('<?xml') ||
    normalized.includes('<svg')
  );
}

function detectMimeFromMagicBytes(bytes: Uint8Array): AllowedLogoMimeType | null {
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }

  // JPEG: FF D8 FF
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }

  // GIF: GIF87a or GIF89a
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return 'image/gif';
  }

  // WebP: RIFF????WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }

  return null;
}

function parsePngDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 24) return null;
  // IHDR chunk starts at byte 12 ("IHDR")
  if (bytes[12] !== 0x49 || bytes[13] !== 0x48 || bytes[14] !== 0x44 || bytes[15] !== 0x52) {
    return null;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return {
    width: view.getUint32(16, false),
    height: view.getUint32(20, false),
  };
}

function parseGifDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 10) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return {
    width: view.getUint16(6, true),
    height: view.getUint16(8, true),
  };
}

function parseJpegDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 9) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 2;

  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }

    while (offset < bytes.length && bytes[offset] === 0xff) {
      offset += 1;
    }

    if (offset >= bytes.length) break;
    const marker = bytes[offset];
    offset += 1;

    // Standalone markers without length field
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      continue;
    }

    if (offset + 2 > bytes.length) break;
    const segmentLength = view.getUint16(offset, false);
    if (segmentLength < 2 || offset + segmentLength > bytes.length) break;

    // SOF0..SOF3 contain frame dimensions
    if (marker >= 0xc0 && marker <= 0xc3) {
      if (segmentLength < 7) return null;
      return {
        height: view.getUint16(offset + 3, false),
        width: view.getUint16(offset + 5, false),
      };
    }

    offset += segmentLength;
  }

  return null;
}

function parseWebpDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 20) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunk = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);

  if (chunk === 'VP8X') {
    if (bytes.length < 30) return null;
    return {
      width: readUint24LE(bytes, 24) + 1,
      height: readUint24LE(bytes, 27) + 1,
    };
  }

  if (chunk === 'VP8L') {
    if (bytes.length < 25 || bytes[20] !== 0x2f) return null;
    const b1 = bytes[21];
    const b2 = bytes[22];
    const b3 = bytes[23];
    const b4 = bytes[24];
    const width = 1 + (((b2 & 0x3f) << 8) | b1);
    const height = 1 + (((b4 & 0x0f) << 10) | (b3 << 2) | ((b2 & 0xc0) >> 6));
    return { width, height };
  }

  if (chunk === 'VP8 ') {
    if (bytes.length < 30) return null;
    if (bytes[23] !== 0x9d || bytes[24] !== 0x01 || bytes[25] !== 0x2a) return null;
    return {
      width: view.getUint16(26, true) & 0x3fff,
      height: view.getUint16(28, true) & 0x3fff,
    };
  }

  return null;
}

function parseDimensions(
  bytes: Uint8Array,
  mime: AllowedLogoMimeType
): { width: number; height: number } | null {
  switch (mime) {
    case 'image/png':
      return parsePngDimensions(bytes);
    case 'image/gif':
      return parseGifDimensions(bytes);
    case 'image/jpeg':
      return parseJpegDimensions(bytes);
    case 'image/webp':
      return parseWebpDimensions(bytes);
  }
}

async function readFileBytes(file: File): Promise<Uint8Array> {
  if (typeof file.arrayBuffer === 'function') {
    return new Uint8Array(await file.arrayBuffer());
  }

  return new Promise<Uint8Array>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(new Uint8Array(reader.result));
      } else {
        reject(new Error('Failed to read file bytes.'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read file.'));
    reader.readAsArrayBuffer(file);
  });
}

export async function validateLogoFile(file: File): Promise<LogoValidationResult> {
  if (file.size === 0) {
    return {
      valid: false,
      code: 'logo_empty',
      message: 'Selected image file is empty. Please choose a valid PNG, JPG, WebP, or GIF image.',
    };
  }

  if (file.size > MAX_LOGO_FILE_SIZE_BYTES) {
    return {
      valid: false,
      code: 'logo_too_large',
      message: `Image exceeds the ${Math.round(MAX_LOGO_FILE_SIZE_BYTES / (1024 * 1024))} MB size limit. Please choose a smaller file.`,
    };
  }

  const normalizedMime = (file.type || '').toLowerCase();
  const normalizedName = (file.name || '').toLowerCase();

  if (normalizedMime === 'image/svg+xml' || normalizedName.endsWith('.svg') || normalizedName.endsWith('.svgz')) {
    return {
      valid: false,
      code: 'logo_svg_blocked',
      message: 'SVG logos are not permitted for security reasons. Please upload a PNG, JPG, WebP, or GIF image.',
    };
  }

  let bytes: Uint8Array;
  try {
    bytes = await readFileBytes(file);
  } catch {
    return {
      valid: false,
      code: 'logo_decode_failed',
      message: 'Could not read the selected image file. Please try another image.',
    };
  }

  if (looksLikeSvgOrXml(bytes)) {
    return {
      valid: false,
      code: 'logo_svg_blocked',
      message: 'SVG content is not permitted for security reasons. Please upload a PNG, JPG, WebP, or GIF image.',
    };
  }

  const detectedType = detectMimeFromMagicBytes(bytes);
  if (!detectedType) {
    return {
      valid: false,
      code: 'logo_invalid_signature',
      message: 'Unsupported or invalid image file. Only PNG, JPG, WebP, and GIF images are accepted.',
    };
  }

  const dimensions = parseDimensions(bytes, detectedType);
  if (!dimensions || dimensions.width < 1 || dimensions.height < 1) {
    return {
      valid: false,
      code: 'logo_corrupt',
      message: 'The image file appears corrupted or incomplete. Please try another image.',
    };
  }

  if (dimensions.width > MAX_LOGO_DIMENSION || dimensions.height > MAX_LOGO_DIMENSION) {
    return {
      valid: false,
      code: 'logo_dimensions_too_large',
      message: `Image dimensions (${dimensions.width}×${dimensions.height}px) exceed the maximum allowed ${MAX_LOGO_DIMENSION}×${MAX_LOGO_DIMENSION}px.`,
    };
  }

  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      bitmap.close();
    } catch (err) {
      // Some non-browser JS DOM shims expose a stub createImageBitmap that rejects native File objects with TypeError.
      // Real browser decode failures reject with EncodingError/InvalidStateError/DataError and must fail closed.
      const isRealmStubError =
        err instanceof TypeError && /not of type.*Blob/i.test(err.message);
      if (!isRealmStubError) {
        return {
          valid: false,
          code: 'logo_decode_failed',
          message: 'The image could not be decoded safely. Please choose a valid PNG, JPG, WebP, or GIF file.',
        };
      }
    }
  }

  return {
    valid: true,
    detectedType,
    width: dimensions.width,
    height: dimensions.height,
  };
}
