import path from 'node:path';

export type AppMode = 'demo' | 'production' | 'test';

const mode = (process.env.APP_MODE ?? 'demo') as AppMode;
if (!['demo', 'production', 'test'].includes(mode)) {
  throw new Error(`APP_MODE invalide : ${mode}`);
}

const defaultDb: Record<AppMode, string> = {
  demo: 'postgres://postgres:postgres@localhost:5432/jurypro_demo',
  production: '',
  test: 'postgres://postgres:postgres@localhost:5432/jurypro_test',
};

const databaseUrl = process.env.DATABASE_URL ?? defaultDb[mode];
if (!databaseUrl) throw new Error('DATABASE_URL est obligatoire en production.');

const jwtSecret = process.env.JWT_SECRET ?? (mode === 'production' ? '' : 'dev-only-secret-change-me');
if (!jwtSecret || (mode === 'production' && jwtSecret.length < 32)) {
  throw new Error('JWT_SECRET (32 caractères minimum) est obligatoire en production.');
}

export const config = {
  mode,
  databaseUrl,
  jwtSecret,
  port: Number(process.env.PORT ?? 4000),
  uploadDir: path.resolve(process.env.UPLOAD_DIR ?? path.join(process.cwd(), 'uploads', mode)),
  webDist: path.resolve(process.env.WEB_DIST ?? path.join(process.cwd(), '..', 'web', 'dist')),
  juryTokenHours: 12,
  adminTokenHours: 8,
  corsOrigin: process.env.CORS_ORIGIN ?? '',
};
