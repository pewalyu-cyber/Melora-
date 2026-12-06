import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';
import { fileURLToPath } from 'url';
import { Readable } from 'stream';
import multer from 'multer';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
let firebaseProjectId = '';
if (fs.existsSync(firebaseConfigPath)) {
  try {
    const raw = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8'));
    if (typeof raw?.projectId === 'string' && raw.projectId !== 'remixed-project-id') {
      firebaseProjectId = raw.projectId;
    }
  } catch (err) {
    console.error('Failed to read firebase-applet-config.json:', err);
  }
}

const adminApp = firebaseProjectId
  ? getApps().length > 0
    ? getApp()
    : initializeApp({ projectId: firebaseProjectId })
  : null;

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'dineshsaini5683@gmail.com').trim().toLowerCase();

function getR2Config() {
  const accountId = process.env.R2_ACCOUNT_ID?.trim() || '';
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() || '';
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim() || '';
  const bucketName = process.env.R2_BUCKET_NAME?.trim() || '';
  const publicUrl = process.env.R2_PUBLIC_URL?.trim().replace(/\/+$/, '') || '';

  const missingVars: string[] = [];
  if (!accountId) missingVars.push('R2_ACCOUNT_ID');
  if (!accessKeyId) missingVars.push('R2_ACCESS_KEY_ID');
  if (!secretAccessKey) missingVars.push('R2_SECRET_ACCESS_KEY');
  if (!bucketName) missingVars.push('R2_BUCKET_NAME');

  return {
    configured: missingVars.length === 0,
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketName,
    publicUrl,
    missingVars,
  };
}

function createR2Client() {
  const cfg = getR2Config();
  if (!cfg.configured) return null;
  return new S3Client({
    region: 'auto',
    endpoint: `https://${cfg.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
    },
  });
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
  return Boolean(email && email === ADMIN_EMAIL);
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

const SAFE_KEY_REGEX = /^melora\/(audio|artwork|artist)\/[a-zA-Z0-9._-]+$/;

function isValidR2Key(key: string): boolean {
  if (!key || key.includes('..') || key.length > 512) return false;
  return SAFE_KEY_REGEX.test(key);
}

const ALLOWED_AUDIO_MIMES = new Set([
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

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 100 * 1024 * 1024,
  },
});

function buildStreamUrl(key: string, publicUrl: string): string {
  if (publicUrl) {
    return `${publicUrl}/${key}`;
  }
  return `/api/stream/${key}`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'melora-api' });
  });

  app.get('/api/admin/verify', verifyAuthMiddleware, (req: AuthenticatedRequest, res) => {
    const admin = isUserAdmin(req.user);
    res.json({
      isAdmin: admin,
      uid: req.user?.uid || null,
      emailVerified: Boolean(req.user?.email_verified),
      adminConfigured: Boolean(ADMIN_EMAIL),
    });
  });

  app.get('/api/r2/status', verifyAuthMiddleware, verifyAdminMiddleware, (_req, res) => {
    const cfg = getR2Config();
    res.json({
      configured: cfg.configured,
      bucketName: cfg.configured ? cfg.bucketName : null,
      hasPublicUrl: Boolean(cfg.publicUrl),
      missingVars: cfg.missingVars,
    });
  });

  app.get('/api/r2/usage', verifyAuthMiddleware, verifyAdminMiddleware, async (_req, res) => {
    const cfg = getR2Config();
    const client = createR2Client();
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
      console.error('R2 usage error:', err);
      res.status(502).json({ error: 'Failed to read Cloudflare R2 storage usage.' });
    }
  });

  app.post(
    '/api/r2/upload',
    verifyAuthMiddleware,
    verifyAdminMiddleware,
    upload.single('file'),
    async (req: AuthenticatedRequest, res) => {
      const cfg = getR2Config();
      const client = createR2Client();
      if (!cfg.configured || !client) {
        res.status(503).json({
          error:
            'Cloudflare R2 is not configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET_NAME in environment secrets.',
          missingVars: cfg.missingVars,
        });
        return;
      }

      const file = req.file;
      const kindRaw = String(req.body?.kind || 'audio');
      const kind = kindRaw === 'artwork' || kindRaw === 'artist' ? kindRaw : 'audio';

      if (!file) {
        res.status(400).json({ error: 'No file provided.' });
        return;
      }

      const mime = file.mimetype.toLowerCase();
      if (kind === 'audio' && !ALLOWED_AUDIO_MIMES.has(mime)) {
        res.status(400).json({ error: `Unsupported audio format: ${mime}` });
        return;
      }
      if ((kind === 'artwork' || kind === 'artist') && !ALLOWED_IMAGE_MIMES.has(mime)) {
        res.status(400).json({ error: `Unsupported image format: ${mime}` });
        return;
      }

      const extRaw = path.extname(file.originalname || '').toLowerCase().replace(/[^a-z0-9.]/g, '');
      const ext = extRaw || (kind === 'audio' ? '.mp3' : '.jpg');
      const key = `melora/${kind}/${Date.now()}-${randomUUID()}${ext}`;

      try {
        await client.send(
          new PutObjectCommand({
            Bucket: cfg.bucketName,
            Key: key,
            Body: file.buffer,
            ContentType: mime,
            ContentLength: file.size,
          }),
        );

        res.json({
          key,
          url: buildStreamUrl(key, cfg.publicUrl),
          streamUrl: `/api/stream/${key}`,
          sizeBytes: file.size,
          mimeType: mime,
        });
      } catch (err) {
        console.error('R2 upload error:', err);
        res.status(502).json({ error: 'Failed to upload asset to Cloudflare R2.' });
      }
    },
  );

  app.post('/api/r2/presign', verifyAuthMiddleware, verifyAdminMiddleware, async (req, res) => {
    const cfg = getR2Config();
    const client = createR2Client();
    if (!cfg.configured || !client) {
      res.status(503).json({
        error: 'Cloudflare R2 is not configured.',
        missingVars: cfg.missingVars,
      });
      return;
    }

    const kindRaw = String(req.body?.kind || 'audio');
    const kind = kindRaw === 'artwork' || kindRaw === 'artist' ? kindRaw : 'audio';
    const contentType = String(req.body?.contentType || '').toLowerCase();
    const fileName = String(req.body?.fileName || 'track.mp3');

    if (kind === 'audio' && !ALLOWED_AUDIO_MIMES.has(contentType)) {
      res.status(400).json({ error: 'Unsupported audio MIME type.' });
      return;
    }
    if ((kind === 'artwork' || kind === 'artist') && !ALLOWED_IMAGE_MIMES.has(contentType)) {
      res.status(400).json({ error: 'Unsupported image MIME type.' });
      return;
    }

    const ext =
      path.extname(fileName).toLowerCase().replace(/[^a-z0-9.]/g, '') ||
      (kind === 'audio' ? '.mp3' : '.jpg');
    const key = `melora/${kind}/${Date.now()}-${randomUUID()}${ext}`;

    try {
      const command = new PutObjectCommand({
        Bucket: cfg.bucketName,
        Key: key,
        ContentType: contentType,
      });
      const uploadUrl = await getSignedUrl(client, command, { expiresIn: 900 });
      res.json({
        uploadUrl,
        key,
        url: buildStreamUrl(key, cfg.publicUrl),
        streamUrl: `/api/stream/${key}`,
      });
    } catch (err) {
      console.error('R2 presign error:', err);
      res.status(502).json({ error: 'Failed to generate presigned R2 URL.' });
    }
  });

  app.delete('/api/r2/object', verifyAuthMiddleware, verifyAdminMiddleware, async (req, res) => {
    const key = String(req.body?.key || req.query?.key || '');
    if (!isValidR2Key(key)) {
      res.status(400).json({ error: 'Invalid R2 object key.' });
      return;
    }
    const cfg = getR2Config();
    const client = createR2Client();
    if (!cfg.configured || !client) {
      res.status(503).json({ error: 'Cloudflare R2 is not configured.' });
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
      console.error('R2 delete error:', err);
      res.status(502).json({ error: 'Failed to delete R2 object.' });
    }
  });

  app.get('/api/stream/melora/:kind/:filename', async (req, res) => {
    const { kind, filename } = req.params;
    const key = `melora/${kind}/${filename}`;
    if (!isValidR2Key(key)) {
      res.status(400).json({ error: 'Invalid media key.' });
      return;
    }

    const cfg = getR2Config();
    const client = createR2Client();
    if (!cfg.configured || !client) {
      res.status(503).json({ error: 'Cloudflare R2 is not configured.' });
      return;
    }

    const rangeHeader = typeof req.headers.range === 'string' ? req.headers.range : undefined;

    try {
      const command = new GetObjectCommand({
        Bucket: cfg.bucketName,
        Key: key,
        ...(rangeHeader ? { Range: rangeHeader } : {}),
      });
      const r2Res = await client.send(command);

      if (r2Res.ContentType) {
        res.setHeader('Content-Type', r2Res.ContentType);
      }
      if (typeof r2Res.ContentLength === 'number') {
        res.setHeader('Content-Length', String(r2Res.ContentLength));
      }
      if (r2Res.ContentRange) {
        res.setHeader('Content-Range', r2Res.ContentRange);
      }
      res.setHeader('Accept-Ranges', r2Res.AcceptRanges || 'bytes');
      res.setHeader('Cache-Control', 'public, max-age=3600');

      const status = rangeHeader && r2Res.ContentRange ? 206 : 200;
      res.status(status);

      if (r2Res.Body instanceof Readable) {
        r2Res.Body.pipe(res);
      } else if (
        r2Res.Body &&
        typeof (r2Res.Body as { transformToByteArray?: () => Promise<Uint8Array> })
          .transformToByteArray === 'function'
      ) {
        const bytes = await r2Res.Body.transformToByteArray();
        res.end(Buffer.from(bytes));
      } else {
        res.status(404).end();
      }
    } catch (err: unknown) {
      const statusCode = (err as { $metadata?: { httpStatusCode?: number } })?.$metadata
        ?.httpStatusCode;
      if (statusCode === 404 || statusCode === 416) {
        res.status(statusCode).json({ error: 'Media object not found or invalid range.' });
        return;
      }
      console.error('R2 stream error:', err);
      res.status(502).json({ error: 'Failed to stream media from Cloudflare R2.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`MELORA server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
