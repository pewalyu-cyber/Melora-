import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MELORA_MANIFEST,
  isCacheableStaticAssetUrl,
  isPrivateOrMediaUrl,
} from './pwaConfig';

test('MELORA manifest satisfies installability and brand requirements', () => {
  assert.equal(MELORA_MANIFEST.id, '/');
  assert.equal(MELORA_MANIFEST.name, 'MELORA');
  assert.equal(MELORA_MANIFEST.short_name, 'Melora');
  assert.ok(
    MELORA_MANIFEST.short_name.length <= 12,
    'short_name must be <= 12 characters'
  );
  assert.equal(MELORA_MANIFEST.display, 'standalone');
  assert.equal(MELORA_MANIFEST.start_url, '/');
  assert.equal(MELORA_MANIFEST.scope, '/');
  assert.equal(MELORA_MANIFEST.theme_color, '#08080a');
  assert.equal(MELORA_MANIFEST.background_color, '#08080a');

  const icon192 = MELORA_MANIFEST.icons.find(
    (icon) => icon.sizes === '192x192' && icon.purpose === 'any'
  );
  const icon512 = MELORA_MANIFEST.icons.find(
    (icon) => icon.sizes === '512x512' && icon.purpose === 'any'
  );
  const maskable512 = MELORA_MANIFEST.icons.find(
    (icon) => icon.sizes === '512x512' && icon.purpose === 'maskable'
  );

  assert.ok(icon192, 'Must include 192x192 any icon');
  assert.ok(icon512, 'Must include 512x512 any icon');
  assert.ok(maskable512, 'Must include separate 512x512 maskable icon');
  assert.notEqual(
    icon512.src,
    maskable512.src,
    'Maskable icon must be separate and padded from standard 512x512 icon'
  );
});

test('service worker never caches private user APIs, Firebase endpoints, B2 storage, or audio files', () => {
  const disallowedUrls = [
    '/api/media/stream?key=tracks/song.mp3',
    '/api/b2/presign-upload',
    '/api/health',
    '/__/auth/handler',
    'https://f005.backblazeb2.com/file/melora-bucket/audio/track.mp3',
    'https://s3.us-east-005.backblazeb2.com/melora/track.mp3?X-Amz-Signature=abc',
    'https://firestore.googleapis.com/v1/projects/demo/databases/(default)/documents/users/123',
    'https://identitytoolkit.googleapis.com/v1/accounts:lookup',
    'https://securetoken.googleapis.com/v1/token',
    '/audio/demo.mp3',
    'https://cdn.example.com/song.m4a',
  ];

  for (const url of disallowedUrls) {
    assert.equal(
      isPrivateOrMediaUrl(url),
      true,
      `Expected ${url} to be marked private/media`
    );
    assert.equal(
      isCacheableStaticAssetUrl(url),
      false,
      `Expected ${url} NOT to be cacheable`
    );
  }

  assert.equal(
    isPrivateOrMediaUrl('/stream-proxy/123', 'audio'),
    true,
    'Requests with audio destination must never be cached'
  );
  assert.equal(
    isCacheableStaticAssetUrl('/stream-proxy/123', 'audio'),
    false,
    'Audio destination requests must not be cacheable'
  );
});

test('essential app shell static assets and Google Fonts remain cacheable', () => {
  const allowedUrls = [
    '/',
    '/index.html',
    '/offline.html',
    '/manifest.json',
    '/assets/index-Abc123.js',
    '/assets/index-Abc123.css',
    '/pwa-192x192.png',
    '/pwa-512x512.png',
    '/melora-logo.png',
    'https://fonts.googleapis.com/css2?family=DM+Sans',
    'https://fonts.gstatic.com/s/dmsans/v14/font.woff2',
  ];

  for (const url of allowedUrls) {
    assert.equal(
      isCacheableStaticAssetUrl(url),
      true,
      `Expected static asset ${url} to be cacheable`
    );
  }
});
