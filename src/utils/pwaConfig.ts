export interface PwaManifestIcon {
  src: string;
  sizes: string;
  type: string;
  purpose: 'any' | 'maskable';
}

export interface MeloraManifestConfig {
  id: string;
  name: string;
  short_name: string;
  description: string;
  theme_color: string;
  background_color: string;
  display: 'standalone';
  orientation: 'any';
  start_url: string;
  scope: string;
  categories: string[];
  icons: PwaManifestIcon[];
}

export const MELORA_MANIFEST: MeloraManifestConfig = {
  id: '/',
  name: 'MELORA',
  short_name: 'Melora',
  description:
    'MELORA — Feel Every Beat. A complete dark-luxury music streaming platform with persistent playback, queue, synchronized lyrics, and library.',
  theme_color: '#08080a',
  background_color: '#08080a',
  display: 'standalone',
  orientation: 'any',
  start_url: '/',
  scope: '/',
  categories: ['music', 'entertainment'],
  icons: [
    {
      src: '/pwa-192x192.png',
      sizes: '192x192',
      type: 'image/png',
      purpose: 'any',
    },
    {
      src: '/pwa-512x512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'any',
    },
    {
      src: '/pwa-maskable-512x512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'maskable',
    },
  ],
};

const AUDIO_FILE_EXT_RE = /\.(?:mp3|wav|aac|m4a|flac|ogg|opus|weba|webm)(?:$|\?)/i;
const STATIC_ASSET_EXT_RE = /\.(?:js|mjs|css|html|ico|png|svg|woff|woff2|webp|jpg|jpeg)(?:$|\?)/i;
const PRIVATE_API_PATH_RE = /^\/(?:api|__)(?:\/|$)/i;
const BACKBLAZE_HOST_RE = /(?:^|\.)backblazeb2\.com$/i;
const FIREBASE_PRIVATE_HOST_RE =
  /^(?:identitytoolkit|securetoken|firestore|firebase|firebaseinstallations)\.googleapis\.com$/i;
const GOOGLE_FONTS_HOST_RE = /^fonts\.(?:googleapis|gstatic)\.com$/i;

function parseUrlSafe(rawUrl: string): URL | null {
  try {
    if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
      return new URL(rawUrl);
    }
    return new URL(rawUrl, 'https://melora.local');
  } catch {
    return null;
  }
}

/**
 * Returns true if the URL points to private APIs, auth/database endpoints,
 * Backblaze B2 object storage, or audio stream payloads that MUST NEVER be
 * cached by the service worker.
 */
export function isPrivateOrMediaUrl(rawUrl: string, requestDestination?: string): boolean {
  if (requestDestination === 'audio' || requestDestination === 'video') {
    return true;
  }

  const parsed = parseUrlSafe(rawUrl);
  if (!parsed) {
    return true;
  }

  if (PRIVATE_API_PATH_RE.test(parsed.pathname)) {
    return true;
  }

  if (BACKBLAZE_HOST_RE.test(parsed.hostname)) {
    return true;
  }

  if (FIREBASE_PRIVATE_HOST_RE.test(parsed.hostname)) {
    return true;
  }

  if (AUDIO_FILE_EXT_RE.test(parsed.pathname)) {
    return true;
  }

  return false;
}

/**
 * Returns true only for essential static app-shell assets or Google Font files
 * eligible for service worker caching.
 */
export function isCacheableStaticAssetUrl(rawUrl: string, requestDestination?: string): boolean {
  if (isPrivateOrMediaUrl(rawUrl, requestDestination)) {
    return false;
  }

  const parsed = parseUrlSafe(rawUrl);
  if (!parsed) {
    return false;
  }

  if (GOOGLE_FONTS_HOST_RE.test(parsed.hostname)) {
    return true;
  }

  if (parsed.hostname === 'melora.local') {
    return (
      parsed.pathname === '/' ||
      parsed.pathname === '/manifest.json' ||
      STATIC_ASSET_EXT_RE.test(parsed.pathname)
    );
  }

  return false;
}
