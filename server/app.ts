import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';
import { Readable } from 'stream';
import type { ReadableStream as NodeWebReadableStream } from 'stream/web';
import Busboy from 'busboy';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import {
  DeleteObjectCommand,
  GetBucketCorsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutBucketCorsCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  buildAllowedCorsOrigins,
  buildMeloraCorsRule,
  extractFileExtension,
  isCorsRuleSatisfied,
  isValidB2Key,
  MAX_AUDIO_BYTES,
  MAX_IMAGE_BYTES,
  normalizeB2Endpoint,
  validateMediaUpload,
  type MediaKind,
  type S3CorsRuleShape,
} from '../src/utils/b2Validation';

function resolveFirebaseProjectId(): string {
  const candidates = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(process.cwd(), '../firebase-applet-config.json'),
  ];
  for (const configPath of candidates) {
    if (fs.existsSync(configPath)) {
      try {
        const raw = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
        if (typeof raw?.projectId === 'string' && raw.projectId !== 'remixed-project-id') {
          return raw.projectId;
        }
      } catch (err) {
        console.error('Failed to read firebase-applet-config.json:', err);
      }
    }
  }
  return (
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.VITE_FIREBASE_PROJECT_ID?.trim() ||
    ''
  );
}

const firebaseProjectId = resolveFirebaseProjectId();

const adminApp = firebaseProjectId
  ? getApps().length > 0
    ? getApp()
    : initializeApp({ projectId: firebaseProjectId })
  : null;

const ADMIN_EMAILS = new Set(
  (process.env.ADMIN_EMAIL || 'dineshsaini5683@gmail.com')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
);

export function getB2Config() {
  const keyId = process.env.B2_KEY_ID?.trim() || '';
  const applicationKey = process.env.B2_APPLICATION_KEY?.trim() || '';
  const bucketName = process.env.B2_BUCKET_NAME?.trim() || '';
  const rawEndpoint = process.env.B2_ENDPOINT?.trim() || '';
  const endpoint = normalizeB2Endpoint(rawEndpoint);
  const region = process.env.B2_REGION?.trim() || '';

  const missingVars: string[] = [];
  if (!keyId) missingVars.push('B2_KEY_ID');
  if (!applicationKey) missingVars.push('B2_APPLICATION_KEY');
  if (!bucketName) missingVars.push('B2_BUCKET_NAME');
  if (!endpoint) missingVars.push('B2_ENDPOINT');
  if (!region) missingVars.push('B2_REGION');

  let endpointHost: string | null = null;
  if (endpoint) {
    try {
      endpointHost = new URL(endpoint).host;
    } catch {
      if (!missingVars.includes('B2_ENDPOINT')) {
        missingVars.push('B2_ENDPOINT (invalid URL)');
      }
    }
  }

  return {
    configured: missingVars.length === 0 && Boolean(endpointHost),
    keyId,
    applicationKey,
    bucketName,
    endpoint,
    endpointHost,
    region,
    missingVars,
  };
}

export function createB2Client(): S3Client | null {
  const cfg = getB2Config();
  if (!cfg.configured) return null;
  return new S3Client({
    region: cfg.region,
    endpoint: cfg.endpoint,
    forcePathStyle: true,
    // Prevent AWS SDK v3.900+ from injecting CRC32 checksum headers/query params
    // into presigned PutObject URLs, which Backblaze B2 browser PUT uploads reject.
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
    credentials: {
      accessKeyId: cfg.keyId,
      secretAccessKey: cfg.applicationKey,
    },
  });
}

export function getAllowedOriginsForServer(): string[] {
  return buildAllowedCorsOrigins({
    appUrl: process.env.APP_URL,
    extraOriginsEnv: process.env.ALLOWED_CORS_ORIGINS,
    includeLocalDev: process.env.NODE_ENV !== 'production',
  });
}

let verifiedCorsCacheKey = '';

function isS3NotFoundOrNoCorsError(err: unknown): boolean {
  const e = err as { name?: string; Code?: string; $metadata?: { httpStatusCode?: number } };
  return (
    e?.name === 'NoSuchCORSConfiguration' ||
    e?.Code === 'NoSuchCORSConfiguration' ||
    e?.$metadata?.httpStatusCode === 404
  );
}

function isS3AccessDeniedError(err: unknown): boolean {
  const e = err as { name?: string; Code?: string; $metadata?: { httpStatusCode?: number } };
  return (
    e?.name === 'AccessDenied' ||
    e?.Code === 'AccessDenied' ||
    e?.$metadata?.httpStatusCode === 403
  );
}

export async function inspectB2Cors(
  client: S3Client,
  bucketName: string,
  expectedOrigins: string[],
): Promise<{
  inSync: boolean;
  permissionError: boolean;
  expectedOrigins: string[];
  currentOrigins: string[];
  rules: S3CorsRuleShape[];
  error?: string;
}> {
  try {
    const res = await client.send(new GetBucketCorsCommand({ Bucket: bucketName }));
    const rules = (res.CORSRules || []) as S3CorsRuleShape[];
    const currentOrigins = Array.from(
      new Set(rules.flatMap((r) => r.AllowedOrigins || []).filter(Boolean)),
    );
    const inSync = isCorsRuleSatisfied(rules, expectedOrigins);
    return {
      inSync,
      permissionError: false,
      expectedOrigins,
      currentOrigins,
      rules,
    };
  } catch (err) {
    if (isS3NotFoundOrNoCorsError(err)) {
      return {
        inSync: false,
        permissionError: false,
        expectedOrigins,
        currentOrigins: [],
        rules: [],
        error: 'No S3 CORS rules are configured on the B2 bucket yet.',
      };
    }
    if (isS3AccessDeniedError(err)) {
      return {
        inSync: false,
        permissionError: true,
        expectedOrigins,
        currentOrigins: [],
        rules: [],
        error:
          'B2 Application Key lacks readBuckets/writeBuckets capability to inspect or update bucket CORS.',
      };
    }
    const msg = err instanceof Error ? err.message : 'Unable to read Backblaze B2 CORS rules.';
    return {
      inSync: false,
      permissionError: false,
      expectedOrigins,
      currentOrigins: [],
      rules: [],
      error: msg,
    };
  }
}

export async function applyB2Cors(
  client: S3Client,
  bucketName: string,
  expectedOrigins: string[],
  options?: { forceUpdate?: boolean },
): Promise<{
  ok: boolean;
  inSync: boolean;
  permissionError: boolean;
  expectedOrigins: string[];
  currentOrigins: string[];
  error?: string;
}> {
  const cacheKey = `${bucketName}|${expectedOrigins.join(',')}`;
  if (!options?.forceUpdate && verifiedCorsCacheKey === cacheKey) {
    return {
      ok: true,
      inSync: true,
      permissionError: false,
      expectedOrigins,
      currentOrigins: expectedOrigins,
    };
  }

  const inspection = await inspectB2Cors(client, bucketName, expectedOrigins);
  if (!options?.forceUpdate && inspection.inSync) {
    verifiedCorsCacheKey = cacheKey;
    return {
      ok: true,
      inSync: true,
      permissionError: false,
      expectedOrigins,
      currentOrigins: inspection.currentOrigins,
    };
  }

  try {
    const rule = buildMeloraCorsRule(expectedOrigins);
    await client.send(
      new PutBucketCorsCommand({
        Bucket: bucketName,
        CORSConfiguration: {
          CORSRules: [rule],
        },
      }),
    );
    verifiedCorsCacheKey = cacheKey;
    return {
      ok: true,
      inSync: true,
      permissionError: false,
      expectedOrigins,
      currentOrigins: rule.AllowedOrigins || expectedOrigins,
    };
  } catch (err) {
    if (isS3AccessDeniedError(err)) {
      return {
        ok: false,
        inSync: inspection.inSync,
        permissionError: true,
        expectedOrigins,
        currentOrigins: inspection.currentOrigins,
        error:
          'Backblaze B2 key lacks writeBuckets capability to update S3 bucket CORS automatically. Enable writeBuckets on the key or apply the CORS rule in Backblaze B2.',
      };
    }
    const msg = err instanceof Error ? err.message : 'Failed to apply Backblaze B2 CORS rules.';
    return {
      ok: false,
      inSync: inspection.inSync,
      permissionError: false,
      expectedOrigins,
      currentOrigins: inspection.currentOrigins,
      error: msg,
    };
  }
}

interface AuthenticatedRequest extends Request {
  user?: DecodedIdToken;
}

async function verifyAuthMiddleware(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (!adminApp) {
    res.status(503).json({ error: 'Firebase project is not configured on the server.' });
    return;
  }
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Authorization Bearer token.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Empty authentication token.' });
    return;
  }
  try {
    const decoded = await getAuth(adminApp).verifyIdToken(token);
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired Firebase ID token.' });
  }
}

function isUserAdmin(decoded?: DecodedIdToken): boolean {
  if (!decoded) return false;
  if (!decoded.email_verified) return false;
  const email = (decoded.email || '').trim().toLowerCase();
  return Boolean(email && ADMIN_EMAILS.has(email));
}

function verifyAdminMiddleware(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  if (!isUserAdmin(req.user)) {
    res.status(403).json({ error: 'Administrator privileges required.' });
    return;
  }
  next();
}

function normalizeKind(raw: unknown): MediaKind {
  return raw === 'artwork' || raw === 'artist' ? raw : 'audio';
}

function buildObjectKey(kind: MediaKind, fileName: string): string {
  const ext =
    extractFileExtension(fileName) || (kind === 'audio' ? '.mp3' : '.jpg');
  return `melora/${kind}/${Date.now()}-${randomUUID()}${ext}`;
}

export function createApiApp() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'melora-api', storage: 'backblaze-b2' });
  });

  app.get('/api/admin/verify', verifyAuthMiddleware, (req: AuthenticatedRequest, res) => {
    const admin = isUserAdmin(req.user);
    res.json({
      isAdmin: admin,
      uid: req.user?.uid || null,
      emailVerified: Boolean(req.user?.email_verified),
      adminConfigured: ADMIN_EMAILS.size > 0,
    });
  });

  app.get('/api/b2/status', verifyAuthMiddleware, verifyAdminMiddleware, async (_req, res) => {
    const cfg = getB2Config();
    const client = createB2Client();
    const expectedOrigins = getAllowedOriginsForServer();

    if (!cfg.configured || !client) {
      res.json({
        configured: false,
        bucketName: null,
        endpointHost: null,
        region: null,
        missingVars: cfg.missingVars,
        corsInSync: false,
        corsPermissionRequired: false,
        corsError: null,
        allowedOrigins: expectedOrigins,
      });
      return;
    }

    const corsInfo = await inspectB2Cors(client, cfg.bucketName, expectedOrigins);
    res.json({
      configured: true,
      bucketName: cfg.bucketName,
      endpointHost: cfg.endpointHost,
      region: cfg.region,
      missingVars: cfg.missingVars,
      corsInSync: corsInfo.inSync,
      corsPermissionRequired: corsInfo.permissionError,
      corsError: corsInfo.error || null,
      allowedOrigins: expectedOrigins,
    });
  });

  app.get('/api/b2/cors', verifyAuthMiddleware, verifyAdminMiddleware, async (_req, res) => {
    const cfg = getB2Config();
    const client = createB2Client();
    const expectedOrigins = getAllowedOriginsForServer();
    if (!cfg.configured || !client) {
      res.status(503).json({
        configured: false,
        inSync: false,
        permissionError: false,
        expectedOrigins,
        currentOrigins: [],
        error: 'Backblaze B2 is not configured on the server.',
      });
      return;
    }
    const inspection = await inspectB2Cors(client, cfg.bucketName, expectedOrigins);
    res.json({
      configured: true,
      inSync: inspection.inSync,
      permissionError: inspection.permissionError,
      expectedOrigins: inspection.expectedOrigins,
      currentOrigins: inspection.currentOrigins,
      ...(inspection.error ? { error: inspection.error } : {}),
    });
  });

  app.post('/api/b2/cors', verifyAuthMiddleware, verifyAdminMiddleware, async (_req, res) => {
    const cfg = getB2Config();
    const client = createB2Client();
    const expectedOrigins = getAllowedOriginsForServer();
    if (!cfg.configured || !client) {
      res.status(503).json({
        configured: false,
        inSync: false,
        permissionError: false,
        expectedOrigins,
        currentOrigins: [],
        error: 'Backblaze B2 is not configured on the server.',
      });
      return;
    }

    const applied = await applyB2Cors(client, cfg.bucketName, expectedOrigins, {
      forceUpdate: true,
    });
    if (!applied.ok) {
      res.status(applied.permissionError ? 403 : 502).json({
        configured: true,
        inSync: applied.inSync,
        permissionError: applied.permissionError,
        expectedOrigins: applied.expectedOrigins,
        currentOrigins: applied.currentOrigins,
        error: applied.error || 'Failed to configure Backblaze B2 CORS rules.',
      });
      return;
    }

    res.json({
      configured: true,
      inSync: true,
      permissionError: false,
      expectedOrigins: applied.expectedOrigins,
      currentOrigins: applied.currentOrigins,
    });
  });

  app.get('/api/b2/usage', verifyAuthMiddleware, verifyAdminMiddleware, async (_req, res) => {
    const cfg = getB2Config();
    const client = createB2Client();
    if (!cfg.configured || !client) {
      res.json({
        configured: false,
        totalObjects: 0,
        totalBytes: 0,
        audioObjects: 0,
        audioBytes: 0,
        artworkObjects: 0,
        artworkBytes: 0,
      });
      return;
    }

    try {
      let continuationToken: string | undefined;
      let totalObjects = 0;
      let totalBytes = 0;
      let audioObjects = 0;
      let audioBytes = 0;
      let artworkObjects = 0;
      let artworkBytes = 0;

      do {
        const result = await client.send(
          new ListObjectsV2Command({
            Bucket: cfg.bucketName,
            Prefix: 'melora/',
            ContinuationToken: continuationToken,
            MaxKeys: 1000,
          }),
        );
        for (const obj of result.Contents || []) {
          const size = obj.Size || 0;
          totalObjects += 1;
          totalBytes += size;
          if (obj.Key?.startsWith('melora/audio/')) {
            audioObjects += 1;
            audioBytes += size;
          } else {
            artworkObjects += 1;
            artworkBytes += size;
          }
        }
        continuationToken = result.IsTruncated ? result.NextContinuationToken : undefined;
      } while (continuationToken);

      res.json({
        configured: true,
        totalObjects,
        totalBytes,
        audioObjects,
        audioBytes,
        artworkObjects,
        artworkBytes,
      });
    } catch (err) {
      console.error('B2 usage error:', err);
      res.status(502).json({ error: 'Failed to read Backblaze B2 storage usage.' });
    }
  });

  app.post('/api/b2/presign-upload', verifyAuthMiddleware, verifyAdminMiddleware, async (req, res) => {
    const cfg = getB2Config();
    const client = createB2Client();
    if (!cfg.configured || !client) {
      res.status(503).json({
        error:
          'Backblaze B2 is not configured. Set B2_KEY_ID, B2_APPLICATION_KEY, B2_BUCKET_NAME, B2_ENDPOINT, and B2_REGION on the server.',
        missingVars: cfg.missingVars,
      });
      return;
    }

    const kind = normalizeKind(req.body?.kind);
    const fileName = String(req.body?.fileName || (kind === 'audio' ? 'track.mp3' : 'cover.jpg'));
    const contentType = String(req.body?.contentType || '');
    const fileSizeBytes = Number(req.body?.fileSizeBytes || 0);

    const validation = validateMediaUpload({
      kind,
      fileName,
      mimeType: contentType,
      fileSizeBytes,
    });
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const expectedOrigins = getAllowedOriginsForServer();
    const corsResult = await applyB2Cors(client, cfg.bucketName, expectedOrigins);

    const key = buildObjectKey(kind, fileName);

    try {
      const command = new PutObjectCommand({
        Bucket: cfg.bucketName,
        Key: key,
        ContentType: validation.mimeType,
      });
      const uploadUrl = await getSignedUrl(client, command, {
        expiresIn: 300,
        unhoistableHeaders: new Set(['content-type']),
      });
      const streamUrl = `/api/stream/${key}`;
      res.json({
        uploadUrl,
        key,
        url: streamUrl,
        streamUrl,
        mimeType: validation.mimeType,
        expiresIn: 300,
        corsInSync: corsResult.inSync,
        ...(corsResult.ok ? {} : { corsWarning: corsResult.error || 'B2 CORS sync incomplete.' }),
      });
    } catch (err) {
      console.error('B2 presign upload error:', err);
      res.status(502).json({ error: 'Failed to generate Backblaze B2 presigned upload URL.' });
    }
  });

  app.post('/api/b2/upload', verifyAuthMiddleware, verifyAdminMiddleware, async (req, res) => {
    const cfg = getB2Config();
    const client = createB2Client();
    if (!cfg.configured || !client) {
      res.status(503).json({
        error:
          'Backblaze B2 is not configured. Set B2_KEY_ID, B2_APPLICATION_KEY, B2_BUCKET_NAME, B2_ENDPOINT, and B2_REGION on the server.',
        missingVars: cfg.missingVars,
      });
      return;
    }

    const contentTypeHeader = req.headers['content-type'] || '';
    if (!contentTypeHeader.includes('multipart/form-data')) {
      res.status(400).json({ error: 'Expected multipart/form-data upload.' });
      return;
    }

    let kind: MediaKind = normalizeKind(req.query?.kind);
    let fileProcessed = false;
    let responded = false;

    const sendError = (status: number, message: string) => {
      if (responded) return;
      responded = true;
      res.status(status).json({ error: message });
    };

    try {
      const busboy = Busboy({
        headers: req.headers,
        limits: {
          files: 1,
          fields: 10,
          fileSize: MAX_AUDIO_BYTES,
        },
      });

      let uploadPromise: Promise<{
        key: string;
        sizeBytes: number;
        mimeType: string;
      }> | null = null;

      busboy.on('field', (fieldName, val) => {
        if (fieldName === 'kind') {
          kind = normalizeKind(val);
        }
      });

      busboy.on('file', (fieldName, fileStream, info) => {
        if (fieldName !== 'file') {
          fileStream.resume();
          return;
        }
        fileProcessed = true;

        const fileName = info.filename || (kind === 'audio' ? 'track.mp3' : 'cover.jpg');
        const declaredMime = info.mimeType || '';
        const validation = validateMediaUpload({
          kind,
          fileName,
          mimeType: declaredMime,
          fileSizeBytes: 1, // streamed size verified incrementally below
        });
        if (!validation.ok) {
          fileStream.resume();
          sendError(400, validation.error);
          return;
        }

        const maxBytes = kind === 'audio' ? MAX_AUDIO_BYTES : MAX_IMAGE_BYTES;
        let bytesReceived = 0;
        let limitExceeded = false;

        fileStream.on('data', (chunk: Buffer) => {
          bytesReceived += chunk.length;
          if (bytesReceived > maxBytes && !limitExceeded) {
            limitExceeded = true;
            fileStream.destroy(new Error('FILE_SIZE_LIMIT_EXCEEDED'));
          }
        });

        fileStream.on('limit', () => {
          limitExceeded = true;
          fileStream.destroy(new Error('FILE_SIZE_LIMIT_EXCEEDED'));
        });

        const key = buildObjectKey(kind, fileName);
        const s3Upload = new Upload({
          client,
          params: {
            Bucket: cfg.bucketName,
            Key: key,
            Body: fileStream,
            ContentType: validation.mimeType,
          },
          queueSize: 2,
          partSize: 5 * 1024 * 1024,
        });

        uploadPromise = s3Upload.done().then(() => {
          if (limitExceeded) {
            throw new Error('FILE_SIZE_LIMIT_EXCEEDED');
          }
          if (bytesReceived === 0) {
            throw new Error('EMPTY_FILE');
          }
          return {
            key,
            sizeBytes: bytesReceived,
            mimeType: validation.mimeType,
          };
        });
      });

      busboy.on('error', (err) => {
        console.error('B2 busboy stream error:', err);
        sendError(400, 'Malformed upload stream.');
      });

      busboy.on('finish', async () => {
        if (responded) return;
        if (!fileProcessed || !uploadPromise) {
          sendError(400, 'No media file provided.');
          return;
        }
        try {
          const uploaded = await uploadPromise;
          if (responded) return;
          responded = true;
          const streamUrl = `/api/stream/${uploaded.key}`;
          res.json({
            key: uploaded.key,
            url: streamUrl,
            streamUrl,
            sizeBytes: uploaded.sizeBytes,
            mimeType: uploaded.mimeType,
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : '';
          if (msg === 'FILE_SIZE_LIMIT_EXCEEDED') {
            sendError(
              413,
              kind === 'audio'
                ? 'Audio file exceeds the 100 MB upload limit.'
                : 'Image file exceeds the 15 MB upload limit.',
            );
            return;
          }
          if (msg === 'EMPTY_FILE') {
            sendError(400, 'Uploaded file is empty.');
            return;
          }
          console.error('B2 streaming upload error:', err);
          sendError(502, 'Failed to stream upload to Backblaze B2.');
        }
      });

      req.pipe(busboy);
    } catch (err) {
      console.error('B2 upload setup error:', err);
      sendError(500, 'Failed to process Backblaze B2 upload.');
    }
  });

  app.get('/api/b2/presign-read', async (req, res) => {
    const key = String(req.query?.key || '');
    if (!isValidB2Key(key)) {
      res.status(400).json({ error: 'Invalid Backblaze B2 object key.' });
      return;
    }

    const cfg = getB2Config();
    const client = createB2Client();
    if (!cfg.configured || !client) {
      res.status(503).json({
        error: 'Backblaze B2 is not configured on the server.',
      });
      return;
    }

    try {
      const command = new GetObjectCommand({
        Bucket: cfg.bucketName,
        Key: key,
      });
      const url = await getSignedUrl(client, command, { expiresIn: 900 });
      res.setHeader('Cache-Control', 'private, no-store');
      res.json({ url, key, expiresIn: 900 });
    } catch (err) {
      console.error('B2 presign read error:', err);
      res.status(502).json({ error: 'Failed to sign Backblaze B2 playback URL.' });
    }
  });

  app.delete('/api/b2/object', verifyAuthMiddleware, verifyAdminMiddleware, async (req, res) => {
    const key = String(req.body?.key || req.query?.key || '');
    if (!isValidB2Key(key)) {
      res.status(400).json({ error: 'Invalid Backblaze B2 object key.' });
      return;
    }

    const cfg = getB2Config();
    const client = createB2Client();
    if (!cfg.configured || !client) {
      res.status(503).json({ error: 'Backblaze B2 is not configured.' });
      return;
    }

    try {
      await client.send(
        new DeleteObjectCommand({
          Bucket: cfg.bucketName,
          Key: key,
        }),
      );
      res.json({ deleted: true, key });
    } catch (err) {
      console.error('B2 delete error:', err);
      res.status(502).json({ error: 'Failed to delete Backblaze B2 object.' });
    }
  });

  app.get('/api/stream/melora/:kind/:filename', async (req, res) => {
    const { kind, filename } = req.params;
    const key = `melora/${kind}/${filename}`;
    if (!isValidB2Key(key)) {
      res.status(400).json({ error: 'Invalid media key.' });
      return;
    }

    const cfg = getB2Config();
    const client = createB2Client();
    if (!cfg.configured || !client) {
      res.status(503).json({ error: 'Backblaze B2 is not configured.' });
      return;
    }

    // On Vercel serverless functions (4.5 MB response limit) or when redirect=1 is requested,
    // redirect to a short-lived presigned GetObject URL so the browser streams HTTP Range bytes
    // directly from Backblaze B2 without buffering through the serverless function.
    if (process.env.VERCEL === '1' || req.query.redirect === '1') {
      try {
        const command = new GetObjectCommand({
          Bucket: cfg.bucketName,
          Key: key,
        });
        const signedUrl = await getSignedUrl(client, command, { expiresIn: 300 });
        res.setHeader('Cache-Control', 'private, max-age=120');
        res.redirect(302, signedUrl);
        return;
      } catch (err) {
        console.error('B2 signed redirect error:', err);
        res.status(502).json({ error: 'Failed to create Backblaze B2 stream redirect.' });
        return;
      }
    }

    const rangeHeader = typeof req.headers.range === 'string' ? req.headers.range : undefined;

    try {
      const command = new GetObjectCommand({
        Bucket: cfg.bucketName,
        Key: key,
        ...(rangeHeader ? { Range: rangeHeader } : {}),
      });
      const b2Res = await client.send(command);

      if (b2Res.ContentType) {
        res.setHeader('Content-Type', b2Res.ContentType);
      }
      if (typeof b2Res.ContentLength === 'number') {
        res.setHeader('Content-Length', String(b2Res.ContentLength));
      }
      if (b2Res.ContentRange) {
        res.setHeader('Content-Range', b2Res.ContentRange);
      }
      res.setHeader('Accept-Ranges', b2Res.AcceptRanges || 'bytes');
      res.setHeader('Cache-Control', 'private, max-age=300');

      const status = rangeHeader && b2Res.ContentRange ? 206 : 200;
      res.status(status);

      let nodeStream: Readable | null = null;
      if (b2Res.Body instanceof Readable) {
        nodeStream = b2Res.Body;
      } else if (
        b2Res.Body &&
        typeof (b2Res.Body as { transformToWebStream?: () => unknown }).transformToWebStream ===
          'function'
      ) {
        const webStream = (
          b2Res.Body as { transformToWebStream: () => NodeWebReadableStream }
        ).transformToWebStream();
        nodeStream = Readable.fromWeb(webStream);
      }

      if (!nodeStream) {
        res.status(404).end();
        return;
      }

      const cleanup = () => {
        if (nodeStream && !nodeStream.destroyed) {
          nodeStream.destroy();
        }
      };

      res.on('close', cleanup);
      nodeStream.on('error', (streamErr) => {
        console.error('B2 stream pipe error:', streamErr);
        cleanup();
        if (!res.headersSent) {
          res.status(502).end();
        } else {
          res.end();
        }
      });

      nodeStream.pipe(res);
    } catch (err: unknown) {
      const statusCode = (err as { $metadata?: { httpStatusCode?: number } })?.$metadata
        ?.httpStatusCode;
      if (statusCode === 404 || statusCode === 416) {
        res.status(statusCode).json({ error: 'Media object not found or invalid range.' });
        return;
      }
      console.error('B2 stream error:', err);
      res.status(502).json({ error: 'Failed to stream media from Backblaze B2.' });
    }
  });

  return app;
}

const apiApp = createApiApp();
export default apiApp;
