export type QRExportFormat = 'png' | 'svg';

export interface QRExportOptions {
  format: QRExportFormat;
  filename: string;
}

export type QRExportStatus = 'idle' | 'exporting' | 'success' | 'error';

export interface QRExportState {
  status: QRExportStatus;
  error: string | null;
  filename: string | null;
}

const MAX_FILENAME_BASE_LENGTH = 64;

export function sanitizeFilename(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9-_]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
}

export function generateSafeFilenameStem(base: string): string {
  const sanitized = sanitizeFilename(base || '')
    .slice(0, MAX_FILENAME_BASE_LENGTH)
    .replace(/-+$/g, '');
  const safeBase = sanitized || 'qr-code';
  const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
  return `${safeBase}-${timestamp}`;
}

export function generateSafeFilename(base: string, format: QRExportFormat): string {
  return `${generateSafeFilenameStem(base)}.${format}`;
}

export function getExportLabel(status: QRExportStatus): string {
  switch (status) {
    case 'idle': return 'Export';
    case 'exporting': return 'Exporting...';
    case 'success': return 'Export Complete';
    case 'error': return 'Export Failed';
    default: return 'Export';
  }
}
