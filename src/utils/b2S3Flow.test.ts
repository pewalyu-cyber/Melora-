import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  buildAllowedCorsOrigins,
  buildMeloraCorsRule,
  isCorsRuleSatisfied,
  parseStrictOrigin,
} from './b2Validation';
import { applyB2Cors, inspectB2Cors } from '../../server/app';

test('allowed CORS origins reject wildcards and include Vercel + AI Studio preview origins', () => {
  const origins = buildAllowedCorsOrigins({
    appUrl: 'https://ais-dev-ghxnt6uf2kdufqrgqcodq3-549096429103.asia-east1.run.app',
    extraOriginsEnv: '*, https://evil.com/*, http://insecure.example.com, https://cdn.meloraa.vercel.app/path',
    includeLocalDev: false,
  });

  assert.equal(origins.includes('*'), false);
  assert.equal(origins.includes('https://meloraa.vercel.app'), true);
  assert.equal(
    origins.includes('https://ais-dev-ghxnt6uf2kdufqrgqcodq3-549096429103.asia-east1.run.app'),
    true,
  );
  assert.equal(
    origins.includes('https://ais-pre-ghxnt6uf2kdufqrgqcodq3-549096429103.asia-east1.run.app'),
    true,
  );
  assert.equal(origins.includes('https://cdn.meloraa.vercel.app'), true);
  assert.equal(origins.includes('http://insecure.example.com'), false);
  assert.equal(parseStrictOrigin('*'), null);

  assert.equal(
    isCorsRuleSatisfied(
      [
        {
          AllowedOrigins: ['*'],
          AllowedMethods: ['PUT', 'GET', 'HEAD'],
          AllowedHeaders: ['*'],
          ExposeHeaders: ['ETag', 'Content-Range', 'Accept-Ranges', 'Content-Length'],
        },
      ],
      origins,
    ),
    false,
  );

  const strictRule = buildMeloraCorsRule(origins);
  assert.equal(isCorsRuleSatisfied([strictRule], origins), true);
});

test('End-to-end S3 CORS sync, OPTIONS preflight, presigned PUT upload, and HTTP Range playback/seeking', async () => {
  const storedObjects = new Map<string, { body: Buffer; contentType: string; etag: string }>();
  let configuredCorsXml: string | null = null;
  let configuredRuleOrigins: string[] = [];
  let configuredRuleMethods: string[] = [];
  let configuredRuleAllowedHeaders: string[] = [];
  let configuredRuleExposeHeaders: string[] = [];

  const extractTags = (xml: string, tag: string): string[] => {
    const matches = Array.from(xml.matchAll(new RegExp(`<${tag}>([^<]+)</${tag}>`, 'g')));
    return matches.map((m) => m[1].trim());
  };

  const s3MockServer = http.createServer(async (req, res) => {
    try {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      const origin = typeof req.headers.origin === 'string' ? req.headers.origin : '';
      const originAllowed = Boolean(origin && configuredRuleOrigins.includes(origin));

      const applyCorsResponseHeaders = () => {
        if (!originAllowed) return;
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Access-Control-Allow-Methods', configuredRuleMethods.join(', '));
        res.setHeader('Access-Control-Allow-Headers', configuredRuleAllowedHeaders.join(', '));
        res.setHeader('Access-Control-Expose-Headers', configuredRuleExposeHeaders.join(', '));
        res.setHeader('Access-Control-Max-Age', '3600');
        res.setHeader('Vary', 'Origin');
      };

      if (req.method === 'OPTIONS') {
        const requestedMethod = String(req.headers['access-control-request-method'] || '').toUpperCase();
        const requestedHeaders = String(req.headers['access-control-request-headers'] || '')
          .split(',')
          .map((h) => h.trim().toLowerCase())
          .filter(Boolean);

        const methodOk = !requestedMethod || configuredRuleMethods.includes(requestedMethod);
        const headersOk = requestedHeaders.every(
          (h) =>
            configuredRuleAllowedHeaders.includes('*') ||
            configuredRuleAllowedHeaders.includes(h),
        );

        if (originAllowed && methodOk && headersOk) {
          applyCorsResponseHeaders();
          res.statusCode = 200;
          res.end();
        } else {
          res.statusCode = 403;
          res.end('CORS preflight rejected');
        }
        return;
      }

      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      const rawBody = Buffer.concat(chunks);

      if (reqUrl.searchParams.has('cors')) {
        if (req.method === 'GET') {
          if (!configuredCorsXml) {
            res.statusCode = 404;
            res.setHeader('Content-Type', 'application/xml');
            res.end('<Error><Code>NoSuchCORSConfiguration</Code></Error>');
            return;
          }
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/xml');
          res.end(configuredCorsXml);
          return;
        }
        if (req.method === 'PUT') {
          const xml = rawBody.toString('utf8');
          configuredCorsXml = xml;
          configuredRuleOrigins = extractTags(xml, 'AllowedOrigin');
          configuredRuleMethods = extractTags(xml, 'AllowedMethod').map((m) => m.toUpperCase());
          configuredRuleAllowedHeaders = extractTags(xml, 'AllowedHeader').map((h) => h.toLowerCase());
          configuredRuleExposeHeaders = extractTags(xml, 'ExposeHeader');
          res.statusCode = 200;
          res.end();
          return;
        }
      }

      const objectPath = reqUrl.pathname.replace(/^\/melora-private-bucket\//, '');
      if (req.method === 'PUT') {
        assert.equal(reqUrl.searchParams.has('X-Amz-Signature'), true);
        assert.equal(reqUrl.searchParams.get('X-Amz-SignedHeaders'), 'host');
        assert.equal(reqUrl.searchParams.has('x-amz-checksum-crc32'), false);
        assert.equal(req.headers['content-type'], 'audio/mpeg');
        applyCorsResponseHeaders();
        const etag = '"test-etag-123"';
        storedObjects.set(objectPath, {
          body: rawBody,
          contentType: String(req.headers['content-type'] || 'audio/mpeg'),
          etag,
        });
        res.statusCode = 200;
        res.setHeader('ETag', etag);
        res.end();
        return;
      }

    if (req.method === 'GET' || req.method === 'HEAD') {
      const obj = storedObjects.get(objectPath);
      if (!obj) {
        res.statusCode = 404;
        res.end('Not Found');
        return;
      }
      applyCorsResponseHeaders();
      res.setHeader('Content-Type', obj.contentType);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('ETag', obj.etag);

      const rangeHeader = typeof req.headers.range === 'string' ? req.headers.range : '';
      if (rangeHeader.startsWith('bytes=')) {
        const [startRaw, endRaw] = rangeHeader.slice('bytes='.length).split('-');
        const start = Number(startRaw) || 0;
        const end = endRaw ? Math.min(Number(endRaw), obj.body.length - 1) : obj.body.length - 1;
        const slice = obj.body.subarray(start, end + 1);
        res.statusCode = 206;
        res.setHeader('Content-Range', `bytes ${start}-${end}/${obj.body.length}`);
        res.setHeader('Content-Length', String(slice.length));
        res.end(req.method === 'HEAD' ? undefined : slice);
        return;
      }

      res.statusCode = 200;
      res.setHeader('Content-Length', String(obj.body.length));
      res.end(req.method === 'HEAD' ? undefined : obj.body);
      return;
    }

    res.statusCode = 405;
    res.end();
    } catch (err) {
      res.statusCode = 500;
      res.end(err instanceof Error ? err.message : String(err));
    }
  });

  await new Promise<void>((resolve) => s3MockServer.listen(0, '127.0.0.1', resolve));
  const addr = s3MockServer.address();
  assert.ok(addr && typeof addr === 'object');
  const endpoint = `http://127.0.0.1:${addr.port}`;

  try {
    const client = new S3Client({
      region: 'us-west-004',
      endpoint,
      forcePathStyle: true,
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
      credentials: {
        accessKeyId: 'test-key-id',
        secretAccessKey: 'test-app-key-secret',
      },
    });

    const origins = buildAllowedCorsOrigins({
      appUrl: 'https://ais-dev-ghxnt6uf2kdufqrgqcodq3-549096429103.asia-east1.run.app',
      includeLocalDev: false,
    });

    // 1. Before configuring CORS, inspect reports out of sync
    const before = await inspectB2Cors(client, 'melora-private-bucket', origins);
    assert.equal(before.inSync, false);

    // 2. Server-side applyB2Cors writes strict non-wildcard S3 CORS rules
    const applied = await applyB2Cors(client, 'melora-private-bucket', origins, {
      forceUpdate: true,
    });
    assert.equal(applied.ok, true);
    assert.equal(applied.inSync, true);

    const after = await inspectB2Cors(client, 'melora-private-bucket', origins);
    assert.equal(after.inSync, true);

    // 3. Sign presigned PUT URL (matching server/app.ts behavior)
    const objectKey = 'melora/audio/test-track.mp3';
    const presignedPutUrl = await getSignedUrl(
      client,
      new PutObjectCommand({
        Bucket: 'melora-private-bucket',
        Key: objectKey,
        ContentType: 'audio/mpeg',
      }),
      {
        expiresIn: 300,
        unhoistableHeaders: new Set(['content-type']),
      },
    );

    // 4. Verify OPTIONS preflight succeeds for meloraa.vercel.app & AI Studio preview origin, and blocks unknown origins
    for (const allowedOrigin of [
      'https://meloraa.vercel.app',
      'https://ais-dev-ghxnt6uf2kdufqrgqcodq3-549096429103.asia-east1.run.app',
    ]) {
      const preflight = await fetch(presignedPutUrl, {
        method: 'OPTIONS',
        headers: {
          Origin: allowedOrigin,
          'Access-Control-Request-Method': 'PUT',
          'Access-Control-Request-Headers': 'content-type',
        },
      });
      assert.equal(preflight.status, 200);
      assert.equal(preflight.headers.get('access-control-allow-origin'), allowedOrigin);
      assert.equal(
        preflight.headers.get('access-control-allow-methods')?.includes('PUT'),
        true,
      );
      assert.equal(
        preflight.headers.get('access-control-expose-headers')?.includes('Content-Range'),
        true,
      );
    }

    const blockedPreflight = await fetch(presignedPutUrl, {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://untrusted-site.example.com',
        'Access-Control-Request-Method': 'PUT',
        'Access-Control-Request-Headers': 'content-type',
      },
    });
    assert.equal(blockedPreflight.status, 403);
    assert.equal(blockedPreflight.headers.get('access-control-allow-origin'), null);

    // 5. Perform actual direct PUT upload using presigned URL with audio payload
    const audioBuffer = Buffer.alloc(1024, 0x41);
    audioBuffer.write('MP3_SEEK_TARGET', 256);

    const putRes = await fetch(presignedPutUrl, {
      method: 'PUT',
      headers: {
        Origin: 'https://meloraa.vercel.app',
        'Content-Type': 'audio/mpeg',
      },
      body: audioBuffer,
    });
    assert.equal(putRes.status, 200);
    assert.equal(putRes.headers.get('etag'), '"test-etag-123"');

    // 6. Sign presigned GET URL and test playback + HTTP Range seeking
    const presignedGetUrl = await getSignedUrl(
      client,
      new GetObjectCommand({
        Bucket: 'melora-private-bucket',
        Key: objectKey,
      }),
      { expiresIn: 900 },
    );

    const rangePreflight = await fetch(presignedGetUrl, {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://meloraa.vercel.app',
        'Access-Control-Request-Method': 'GET',
        'Access-Control-Request-Headers': 'range',
      },
    });
    assert.equal(rangePreflight.status, 200);

    const seekRes = await fetch(presignedGetUrl, {
      method: 'GET',
      headers: {
        Origin: 'https://meloraa.vercel.app',
        Range: 'bytes=256-270',
      },
    });
    assert.equal(seekRes.status, 206);
    assert.equal(seekRes.headers.get('content-range'), 'bytes 256-270/1024');
    assert.equal(seekRes.headers.get('accept-ranges'), 'bytes');
    const seekText = Buffer.from(await seekRes.arrayBuffer()).toString('utf8');
    assert.equal(seekText, 'MP3_SEEK_TARGET');
  } finally {
    await new Promise<void>((resolve) => s3MockServer.close(() => resolve()));
  }
});
