export type MediaKind = 'audio' | 'artwork' | 'artist';

export const MAX_AUDIO_BYTES = 100 * 1024 * 1024; // 100 MB
export const MAX_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB

export const SAFE_B2_KEY_REGEX = /^melora\/(audio|artwork|artist)\/[a-zA-Z0-9._-]+$/;

export const ALLOWED_AUDIO_MIMES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/aac',
  'audio/x-m4a',
  'audio/m4a',
  'audio/wav',
  'audio/x-wav',
  'audio/flac',
  'audio/x-flac',
  'audio/ogg',
  'audio/webm',
]);

export const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);

const AUDIO_EXT_MIME_MAP: Record<string, string> = {
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.mp4': 'audio/mp4',
  '.wav': 'audio/wav',
  '.flac': 'audio/flac',
  '.ogg': 'audio/ogg',
  '.webm': 'audio/webm',
};

const IMAGE_EXT_MIME_MAP: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
};

export function isValidB2Key(key: string): boolean {
  if (!key || key.includes('..') || key.length > 512) return false;
  return SAFE_B2_KEY_REGEX.test(key);
}

export function normalizeB2Endpoint(rawEndpoint: string): string {
  const trimmed = rawEndpoint.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export function extractFileExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  if (idx < 0) return '';
  return fileName.slice(idx).toLowerCase().replace(/[^a-z0-9.]/g, '');
}

export function resolveMediaMimeType(
  kind: MediaKind,
  fileName: string,
  declaredMime?: string,
): string {
  const normalized = (declaredMime || '').trim().toLowerCase().split(';')[0];
  const ext = extractFileExtension(fileName);

  if (normalized && normalized !== 'application/octet-stream') {
    return normalized;
  }
  if (kind === 'audio') {
    return AUDIO_EXT_MIME_MAP[ext] || normalized || '';
  }
  return IMAGE_EXT_MIME_MAP[ext] || normalized || '';
}

export function validateMediaUpload(params: {
  kind: MediaKind;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
}): { ok: true; mimeType: string } | { ok: false; error: string } {
  const { kind, fileName, fileSizeBytes } = params;
  const resolvedMime = resolveMediaMimeType(kind, fileName, params.mimeType);

  if (!Number.isFinite(fileSizeBytes) || fileSizeBytes <= 0) {
    return { ok: false, error: 'Selected file is empty or unreadable.' };
  }

  if (kind === 'audio') {
    if (!ALLOWED_AUDIO_MIMES.has(resolvedMime)) {
      return {
        ok: false,
        error: `Unsupported audio format${resolvedMime ? ` (${resolvedMime})` : ''}. Upload MP3, M4A, WAV, FLAC, OGG, or AAC.`,
      };
    }
    if (fileSizeBytes > MAX_AUDIO_BYTES) {
      return {
        ok: false,
        error: 'Audio file exceeds the 100 MB maximum upload size.',
      };
    }
    return { ok: true, mimeType: resolvedMime };
  }

  if (!ALLOWED_IMAGE_MIMES.has(resolvedMime)) {
    return {
      ok: false,
      error: `Unsupported image format${resolvedMime ? ` (${resolvedMime})` : ''}. Upload JPG, PNG, WebP, or AVIF.`,
    };
  }
  if (fileSizeBytes > MAX_IMAGE_BYTES) {
    return {
      ok: false,
      error: 'Artwork image exceeds the 15 MB maximum upload size.',
    };
  }
  return { ok: true, mimeType: resolvedMime };
}

export function extractB2KeyFromStreamUrl(urlOrKey?: string): string | null {
  if (!urlOrKey) return null;
  const trimmed = urlOrKey.trim();
  if (isValidB2Key(trimmed)) return trimmed;
  if (trimmed.startsWith('/api/stream/')) {
    const candidate = trimmed.slice('/api/stream/'.length).split('?')[0];
    return isValidB2Key(candidate) ? candidate : null;
  }
  return null;
}
