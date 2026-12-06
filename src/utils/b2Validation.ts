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
    const candidate = decodeURIComponent(trimmed.slice('/api/stream/'.length).split('?')[0]);
    return isValidB2Key(candidate) ? candidate : null;
  }
  try {
    const parsed = new URL(trimmed);
    const pathParts = parsed.pathname.split('/').filter(Boolean);
    // Handle S3 endpoint URL: e.g. https://s3.us-west-004.backblazeb2.com/bucket/melora/audio/...
    // or virtual-hosted style /bucket/melora/... or path style /melora/...
    const meloraIdx = pathParts.indexOf('melora');
    if (meloraIdx >= 0) {
      const candidate = pathParts.slice(meloraIdx).join('/');
      return isValidB2Key(candidate) ? candidate : null;
    }
  } catch {
    // not a valid URL
  }
  return null;
}

export const DEFAULT_ALLOWED_ORIGINS = [
  'https://meloraa.vercel.app',
  'https://ais-dev-ghxnt6uf2kdufqrgqcodq3-549096429103.asia-east1.run.app',
  'https://ais-pre-ghxnt6uf2kdufqrgqcodq3-549096429103.asia-east1.run.app',
];

export const REQUIRED_B2_CORS_METHODS = ['PUT', 'GET', 'HEAD'] as const;
export const REQUIRED_B2_ALLOWED_HEADERS = [
  'content-type',
  'content-length',
  'range',
  'if-range',
  'authorization',
  'cache-control',
  'x-amz-date',
  'x-amz-content-sha256',
  'x-amz-security-token',
  'x-amz-user-agent',
] as const;

export const REQUIRED_B2_EXPOSE_HEADERS = [
  'ETag',
  'Content-Length',
  'Content-Range',
  'Accept-Ranges',
  'Content-Type',
  'x-amz-request-id',
] as const;

export function parseStrictOrigin(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '*' || trimmed.includes('*')) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export function buildAllowedCorsOrigins(options?: {
  appUrl?: string;
  extraOriginsEnv?: string;
  includeLocalDev?: boolean;
}): string[] {
  const originSet = new Set<string>(DEFAULT_ALLOWED_ORIGINS);

  if (options?.appUrl) {
    const appOrigin = parseStrictOrigin(options.appUrl);
    if (appOrigin) {
      originSet.add(appOrigin);
      if (appOrigin.includes('://ais-dev-')) {
        originSet.add(appOrigin.replace('://ais-dev-', '://ais-pre-'));
      }
    }
  }

  if (options?.extraOriginsEnv) {
    for (const part of options.extraOriginsEnv.split(',')) {
      const origin = parseStrictOrigin(part);
      if (origin) originSet.add(origin);
    }
  }

  if (options?.includeLocalDev) {
    originSet.add('http://localhost:3000');
  }

  return Array.from(originSet);
}

export interface S3CorsRuleShape {
  ID?: string;
  AllowedOrigins?: string[];
  AllowedMethods?: string[];
  AllowedHeaders?: string[];
  ExposeHeaders?: string[];
  MaxAgeSeconds?: number;
}

export interface StrictS3CorsRule {
  ID: string;
  AllowedOrigins: string[];
  AllowedMethods: string[];
  AllowedHeaders: string[];
  ExposeHeaders: string[];
  MaxAgeSeconds: number;
}

export function buildMeloraCorsRule(allowedOrigins: string[]): StrictS3CorsRule {
  const sanitizedOrigins = allowedOrigins
    .map(parseStrictOrigin)
    .filter((o): o is string => Boolean(o));

  if (sanitizedOrigins.length === 0) {
    throw new Error('At least one valid non-wildcard HTTPS origin is required for B2 CORS.');
  }

  return {
    ID: 'MeloraDirectUploadAndAudioStream',
    AllowedOrigins: Array.from(new Set(sanitizedOrigins)),
    AllowedMethods: [...REQUIRED_B2_CORS_METHODS],
    AllowedHeaders: [...REQUIRED_B2_ALLOWED_HEADERS],
    ExposeHeaders: [...REQUIRED_B2_EXPOSE_HEADERS],
    MaxAgeSeconds: 3600,
  };
}

export function isCorsRuleSatisfied(
  rules: S3CorsRuleShape[] | undefined,
  requiredOrigins: string[],
): boolean {
  if (!rules || rules.length === 0) return false;
  return rules.some((rule) => {
    const ruleOrigins = new Set((rule.AllowedOrigins || []).map((o) => o.trim()));
    if (ruleOrigins.has('*')) return false;

    const hasAllOrigins = requiredOrigins.every((origin) => ruleOrigins.has(origin));
    if (!hasAllOrigins) return false;

    const methods = new Set((rule.AllowedMethods || []).map((m) => m.toUpperCase()));
    const hasMethods = REQUIRED_B2_CORS_METHODS.every((m) => methods.has(m));
    if (!hasMethods) return false;

    const allowedHeaders = new Set((rule.AllowedHeaders || []).map((h) => h.toLowerCase()));
    const hasContentTypeAndRange =
      allowedHeaders.has('*') ||
      (allowedHeaders.has('content-type') && allowedHeaders.has('range'));
    if (!hasContentTypeAndRange) return false;

    const exposeHeaders = new Set((rule.ExposeHeaders || []).map((h) => h.toLowerCase()));
    const hasExpose =
      exposeHeaders.has('etag') &&
      exposeHeaders.has('content-range') &&
      exposeHeaders.has('accept-ranges') &&
      exposeHeaders.has('content-length');
    return hasExpose;
  });
}
