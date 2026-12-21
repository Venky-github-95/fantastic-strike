import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../../..');

dotenv.config({ path: path.join(rootDir, '.env') });

const rawCors = process.env.CORS_ORIGIN || '';
const corsOrigins = rawCors
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

export const env = Object.freeze({
  PORT: Number(process.env.PORT) || 3001,
  HOST: process.env.HOST || '0.0.0.0',
  NODE_ENV: process.env.NODE_ENV || 'development',
  IS_PROD: process.env.NODE_ENV === 'production',
  CORS_ORIGINS: corsOrigins,
  ROOT_DIR: rootDir,
  CLIENT_DIST: path.join(rootDir, 'client', 'dist')
});
