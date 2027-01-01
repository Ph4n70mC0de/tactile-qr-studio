import { Payload } from '../types';

const SCHEME_REGEX = /^([a-z][a-z0-9+.-]*):/i;
export const HOST_PORT_REGEX = /^(localhost|[^/\s:]+\.[^/\s:]+):\d+(?:[/?#]|$)/i;

export function hasControlCharacters(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

export function isValidHttpUrl(candidate: string): boolean {
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    const hostname = parsed.hostname;
    if (!hostname) return false;
    if (hostname === 'localhost') return true;
    // Basic domain / IPv4 / bracketed IPv6 check without accepting bare words like "hello"
    return hostname.includes('.') || hostname.startsWith('[');
  } catch {
    return false;
  }
}

export function normalizeUrl(url: string): string {
  if (!url || !url.trim()) return '';
  const trimmed = url.trim();

  if (hasControlCharacters(trimmed) || /\s/.test(trimmed)) {
    return '';
  }

  const isHostPort = HOST_PORT_REGEX.test(trimmed);
  const schemeMatch = isHostPort ? null : SCHEME_REGEX.exec(trimmed);
  if (schemeMatch) {
    const scheme = schemeMatch[1].toLowerCase();
    if (scheme !== 'http' && scheme !== 'https') {
      return '';
    }
    return isValidHttpUrl(trimmed) ? trimmed : '';
  }

  const candidate = `https://${trimmed}`;
  return isValidHttpUrl(candidate) ? candidate : '';
}

const utf8Encoder = new TextEncoder();

// Converts a JS UTF-16 string into a Latin-1 binary string of raw UTF-8 bytes
// because qrcode-generator (bundled inside qr-code-styling) encodes Byte mode using
// `charCodeAt(i) & 0xff`, which otherwise truncates emoji and non-ASCII characters.
export function encodeUtf8BinaryString(value: string): string {
  const bytes = utf8Encoder.encode(value);
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

export function escapeWifiValue(str: string): string {
  return str.replace(/([\\;,":])/g, '\\$1');
}

export function generatePayloadString(payload: Payload): string {
  switch (payload.type) {
    case 'text':
      return payload.text;
    case 'url': {
      return normalizeUrl(payload.url);
    }
    case 'email': {
      const trimmedEmail = payload.email.trim();
      if (!trimmedEmail) return '';
      let mailto = `mailto:${trimmedEmail}`;
      const params = new URLSearchParams();
      if (payload.subject) params.append('subject', payload.subject);
      if (payload.body) params.append('body', payload.body);
      const queryString = params.toString();
      if (queryString) mailto += `?${queryString}`;
      return mailto;
    }
    case 'phone':
      return payload.phone ? `tel:${payload.phone}` : '';
    case 'wifi': {
      if (!payload.ssid) return '';
      return `WIFI:S:${escapeWifiValue(payload.ssid)};T:${payload.encryption};P:${payload.password ? escapeWifiValue(payload.password) : ''};H:${payload.hidden ? 'true' : 'false'};;`;
    }
    default:
      return '';
  }
}
