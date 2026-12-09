import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { ZodError } from 'zod';
import { config } from './config.js';
import { HttpError } from './lib/errors.js';
import { publicRouter } from './routes/public.js';
import { juryRouter } from './routes/jury.js';
import { adminRouter } from './routes/admin.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(helmet({
    contentSecurityPolicy: {
      directives: { defaultSrc: ["'self'"], imgSrc: ["'self'", 'data:', 'blob:', 'https:'], styleSrc: ["'self'", "'unsafe-inline'"], scriptSrc: ["'self'"], connectSrc: ["'self'"],
        // Activé seulement derrière HTTPS (sinon les tablettes en réseau local seraient bloquées)
        upgradeInsecureRequests: process.env.FORCE_HTTPS === '1' ? [] : null },
    },
    crossOriginEmbedderPolicy: false,
  }));
  if (config.corsOrigin) app.use(cors({ origin: config.corsOrigin.split(',') }));
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => res.json({ ok: true, mode: config.mode }));
  app.use('/api/public', publicRouter);
  app.use('/api/jury', juryRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api', (_req, res) => res.status(404).json({ code: 'NOT_FOUND', message: 'Route inconnue.' }));

  app.use('/uploads', express.static(config.uploadDir, { maxAge: '7d', fallthrough: false }));

  // Application web (PWA) compilée
  if (fs.existsSync(config.webDist)) {
    app.use(express.static(config.webDist, { index: false, setHeaders: (res, p) => {
      if (p.endsWith('sw.js') || p.endsWith('index.html')) res.setHeader('Cache-Control', 'no-cache');
    } }));
    app.get(/^\/(?!api|uploads).*/, (_req, res) => res.sendFile(path.join(config.webDist, 'index.html')));
  }

  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err instanceof HttpError) return res.status(err.status).json({ code: err.code, message: err.message, ...err.extra });
    if (err instanceof ZodError) {
      const first = err.issues[0];
      return res.status(400).json({ code: 'VALIDATION', message: first ? `${first.path.join('.') || 'données'} : ${first.message}` : 'Données invalides.', issues: err.issues });
    }
    if (err?.type === 'entity.parse.failed') return res.status(400).json({ code: 'BAD_JSON', message: 'Requête invalide.' });
    if (err?.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ code: 'TOO_LARGE', message: 'Fichier trop volumineux.' });
    console.error(err);
    res.status(500).json({ code: 'SERVER_ERROR', message: 'Erreur interne du serveur. Veuillez réessayer.' });
  });
  return app;
}
