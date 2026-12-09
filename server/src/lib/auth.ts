import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import type { Request, Response, NextFunction } from 'express';
import { config } from '../config.js';
import { one } from '../db.js';
import { HttpError } from './errors.js';

export type JuryClaims = { role: 'jury'; sub: number; contestId: number; name: string };
export type AdminClaims = { role: 'admin'; sub: number; orgId: number | null; name: string };

export const hashPassword = (p: string) => bcrypt.hash(p, 10);
export const checkPassword = (p: string, h: string) => bcrypt.compare(p, h);

export function signJury(c: Omit<JuryClaims, 'role'>) {
  return jwt.sign({ ...c, role: 'jury' }, config.jwtSecret, { expiresIn: `${config.juryTokenHours}h` });
}
export function signAdmin(c: Omit<AdminClaims, 'role'>) {
  return jwt.sign({ ...c, role: 'admin' }, config.jwtSecret, { expiresIn: `${config.adminTokenHours}h` });
}

function readToken(req: Request): string | null {
  const h = req.headers.authorization;
  if (h?.startsWith('Bearer ')) return h.slice(7);
  // EventSource ne permet pas d'en-têtes : jeton en paramètre pour le flux SSE uniquement
  if (req.path.endsWith('/stream') && typeof req.query.token === 'string') return req.query.token;
  return null;
}

function verify(req: Request): any {
  const t = readToken(req);
  if (!t) throw new HttpError(401, 'NO_SESSION', 'Session requise.');
  try {
    return jwt.verify(t, config.jwtSecret);
  } catch {
    throw new HttpError(401, 'SESSION_EXPIRED', 'Session expirée. Veuillez vous reconnecter.');
  }
}

declare module 'express-serve-static-core' {
  interface Request {
    jury?: JuryClaims;
    admin?: AdminClaims;
  }
}

/**
 * Juré : le jeton est lié à UN concours. À chaque requête, le serveur revérifie
 * que le compte est actif ET toujours affecté à ce concours.
 */
export async function requireJury(req: Request, _res: Response, next: NextFunction) {
  try {
    const c = verify(req);
    if (c.role !== 'jury') throw new HttpError(403, 'FORBIDDEN', 'Accès réservé aux jurés.');
    const ok = await one(
      `SELECT 1 FROM jurors j JOIN assignments a ON a.juror_id=j.id
        WHERE j.id=$1 AND a.contest_id=$2 AND j.active`,
      [c.sub, c.contestId],
    );
    if (!ok) throw new HttpError(403, 'NOT_ASSIGNED', "Vous n'êtes pas autorisé à accéder à ce concours. Veuillez contacter l'administration.");
    req.jury = c;
    next();
  } catch (e) {
    next(e);
  }
}

export async function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  try {
    const c = verify(req);
    if (c.role !== 'admin') throw new HttpError(403, 'FORBIDDEN', 'Accès réservé à l’administration.');
    const ok = await one(`SELECT 1 FROM admins WHERE id=$1 AND active`, [c.sub]);
    if (!ok) throw new HttpError(401, 'NO_SESSION', 'Compte administrateur désactivé.');
    req.admin = c;
    next();
  } catch (e) {
    next(e);
  }
}

export function requireSuperAdmin(req: Request, _res: Response, next: NextFunction) {
  if (req.admin?.orgId !== null) return next(new HttpError(403, 'FORBIDDEN', 'Réservé au super-administrateur.'));
  next();
}
