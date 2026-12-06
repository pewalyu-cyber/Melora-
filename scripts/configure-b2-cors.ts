import 'dotenv/config';
import {
  applyB2Cors,
  createB2Client,
  getAllowedOriginsForServer,
  getB2Config,
} from '../server/app';

async function main() {
  const cfg = getB2Config();
  const client = createB2Client();

  if (!cfg.configured || !client) {
    console.error(
      `Backblaze B2 is not configured. Missing server env vars: ${cfg.missingVars.join(', ')}`,
    );
    process.exit(1);
  }

  const origins = getAllowedOriginsForServer();
  console.log(`Configuring S3 CORS for private B2 bucket "${cfg.bucketName}" (${cfg.region})...`);
  console.log('Allowed origins (no wildcards):', origins);

  const result = await applyB2Cors(client, cfg.bucketName, origins, { forceUpdate: true });
  if (!result.ok) {
    console.error('Failed to apply B2 CORS configuration:', result.error);
    process.exit(1);
  }

  console.log('Backblaze B2 S3 CORS configuration verified and active.');
  console.log('Applied origins:', result.currentOrigins);
}

main().catch((err) => {
  console.error('Unexpected error configuring B2 CORS:', err);
  process.exit(1);
});
