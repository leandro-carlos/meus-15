import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const envPath = fileURLToPath(new URL('../../../.env', import.meta.url));
if (existsSync(envPath)) process.loadEnvFile(envPath);

export function config() {
  const origin = process.env.APP_ORIGIN ?? 'http://localhost:5173';
  const secureCookie = process.env.COOKIE_SECURE === 'true';
  if (process.env.NODE_ENV === 'production' && (!secureCookie || !origin.startsWith('https://'))) {
    throw new Error('Produção exige COOKIE_SECURE=true e APP_ORIGIN HTTPS.');
  }
  if (!process.env.DATABASE_URL) throw new Error('Configure DATABASE_URL.');
  const projectRoot = fileURLToPath(new URL('../../../',import.meta.url));
  return { origin, secureCookie, databaseUrl: process.env.DATABASE_URL, storageDir: resolve(projectRoot,process.env.UPLOAD_DIR ?? '.data/uploads') };
}
