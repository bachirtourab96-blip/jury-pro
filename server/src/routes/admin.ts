import { Router, type Request } from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { z } from 'zod';
import { q, one, tx } from '../db.js';
import { config } from '../config.js';
import { checkPassword, hashPassword, requireAdmin, requireSuperAdmin, signAdmin } from '../lib/auth.js';
import { HttpError, bad, conflict, forbidden, notFound } from '../lib/errors.js';
import { audit } from '../lib/audit.js';
import { publish, subscribe } from '../lib/realtime.js';
import { computeRanking, contestProgress, loadCriteria } from '../lib/views.js';
import { notify } from '../lib/notify.js';
import { parseJurorFile, parseParticipantFile } from '../lib/importer.js';
import { exportRouter } from './exports.js';

export const adminRouter = Router();

const loginLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: config.mode === 'test' ? 1000 : 20,
  message: { code: 'TOO_MANY_ATTEMPTS', message: 'Trop de tentatives. Réessayez dans quelques minutes.' },
});

adminRouter.post('/login', loginLimiter, async (req, res) => {
  const { username, password } = z.object({ username: z.string().min(1), password: z.string().min(1) }).parse(req.body);
  const a = await one(
    `SELECT a.* FROM admins a LEFT JOIN organizations o ON o.id=a.org_id
      WHERE lower(a.username)=lower($1) AND a.active AND (a.org_id IS NULL OR o.active)`, [username]);
  if (!a || !(await checkPassword(password, a.password_hash))) {
    await audit({ actorType: 'admin', actorName: username, action: 'admin.login_failed', ip: req.ip });
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'Identifiant ou mot de passe incorrect. Veuillez réessayer.');
  }
  await audit({ actorType: 'admin', actorId: a.id, actorName: a.username, orgId: a.org_id, action: 'admin.login', ip: req.ip });
  await q(`UPDATE admins SET last_login_at=now() WHERE id=$1`, [a.id]);
  res.json({ token: signAdmin({ sub: a.id, orgId: a.org_id, name: a.display_name }), admin: { id: a.id, display_name: a.display_name, org_id: a.org_id } });
});

adminRouter.use(requireAdmin);

// ---------- helpers ----------
const orgOf = (req: Request) => req.admin!.orgId;
const isSuper = (req: Request) => req.admin!.orgId === null;
const act = (req: Request, action: string, extra: { contestId?: number; orgId?: number | null; details?: any } = {}) =>
  audit({ actorType: 'admin', actorId: req.admin!.sub, actorName: req.admin!.name, ip: req.ip, action, orgId: extra.orgId ?? orgOf(req), contestId: extra.contestId, details: extra.details });

/** Concours accessible par cet administrateur (séparation stricte par organisation). */
export async function contestFor(req: Request, id: unknown) {
  const c = await one(`SELECT * FROM contests WHERE id=$1 AND ($2::int IS NULL OR org_id=$2)`, [Number(id), orgOf(req)]);
  if (!c) throw notFound('Concours introuvable.');
  return c;
}
async function jurorFor(req: Request, id: unknown) {
  const j = await one(`SELECT * FROM jurors WHERE id=$1 AND ($2::int IS NULL OR org_id=$2)`, [Number(id), orgOf(req)]);
  if (!j) throw notFound('Juré introuvable.');
  return j;
}
const evalCount = async (contestId: number) =>
  (await one<{ n: number }>(`SELECT count(*)::int n FROM evaluations WHERE contest_id=$1`, [contestId]))!.n;

function resolveOrg(req: Request, requested?: number | null) {
  if (!isSuper(req)) return orgOf(req)!;
  if (!requested) throw bad('ORG_REQUIRED', 'Organisation obligatoire.');
  return requested;
}

// ---------- temps réel ----------
adminRouter.get('/stream', (req, res) => subscribe(res, orgOf(req)));

adminRouter.get('/me', async (req, res) => {
  const a = await one(`SELECT a.id, a.username, a.display_name, a.org_id, a.role, a.last_login_at, o.name AS org_name, o.logo_url AS org_logo_url FROM admins a LEFT JOIN organizations o ON o.id=a.org_id WHERE a.id=$1`, [req.admin!.sub]);
  res.json({ ...a, access: req.admin!.access, mode: config.mode });
});

adminRouter.put('/me/password', async (req, res) => {
  const b = z.object({ current: z.string().min(1), password: z.string().min(10, 'Mot de passe : 10 caractères minimum') }).parse(req.body);
  const a = await one(`SELECT * FROM admins WHERE id=$1`, [req.admin!.sub]);
  if (!(await checkPassword(b.current, a.password_hash))) throw bad('INVALID_CREDENTIALS', 'Mot de passe actuel incorrect.');
  await q(`UPDATE admins SET password_hash=$2 WHERE id=$1`, [a.id, await hashPassword(b.password)]);
  await act(req, 'admin.password_changed');
  res.json({ ok: true });
});

// ---------- notifications ----------
adminRouter.get('/notifications', async (req, res) => {
  const rows = await q(
    `SELECT n.id, n.kind, n.title, n.body, n.link, n.contest_id, n.created_at, ($2 = ANY(n.read_by)) AS read
       FROM notifications n WHERE ($1::int IS NULL OR n.org_id=$1) ORDER BY n.id DESC LIMIT 40`, [orgOf(req), req.admin!.sub]);
  res.json({ unread: rows.filter((r) => !r.read).length, items: rows });
});
adminRouter.post('/notifications/read', async (req, res) => {
  await q(`UPDATE notifications SET read_by = array_append(read_by, $2)
            WHERE ($1::int IS NULL OR org_id=$1) AND NOT ($2 = ANY(read_by))`, [orgOf(req), req.admin!.sub]);
  res.json({ ok: true });
});

// ---------- A. tableau de bord (données réelles, filtres concours + période) ----------
adminRouter.get('/dashboard', async (req, res) => {
  const o = orgOf(req);
  const cid = req.query.contestId ? Number(req.query.contestId) : null;
  const year = req.query.year ? String(req.query.year) : null; // ex. "2026-2027" ou "2026"
  if (cid) await contestFor(req, cid);
  let from: string | null = null, to: string | null = null;
  const m = year && /^(\d{4})(?:-(\d{4}))?$/.exec(year);
  if (m) { from = `${m[1]}-${m[2] ? '09' : '01'}-01`; to = m[2] ? `${m[2]}-08-31` : `${m[1]}-12-31`; }
  // Concours retenus par les filtres (période : date de l'événement, à défaut date de création)
  const scope = await q(
    `SELECT c.id, c.name, c.status, c.logo_url, c.org_id, c.event_date, c.end_date
       FROM contests c
      WHERE ($1::int IS NULL OR c.org_id=$1) AND ($2::int IS NULL OR c.id=$2)
        AND ($3::date IS NULL OR coalesce(c.event_date, c.created_at::date) BETWEEN $3::date AND $4::date)
      ORDER BY c.created_at DESC`, [o, cid, from, to]);
  const ids = scope.map((c) => c.id);
  const s = await one(
    `SELECT
       (SELECT count(*) FROM participants p WHERE p.contest_id = ANY($1::int[]) AND p.active)::int AS participants,
       (SELECT count(DISTINCT a.juror_id) FROM assignments a WHERE a.contest_id = ANY($1::int[]))::int AS jurors,
       (SELECT count(*) FROM evaluations e WHERE e.contest_id = ANY($1::int[]) AND e.status='validated')::int AS evaluations,
       (SELECT count(*) FROM organizations WHERE $2::int IS NULL OR id=$2)::int AS organizations`, [ids, o]);
  const contests = [];
  let expected = 0, done = 0;
  for (const c of scope) {
    const p = await contestProgress(c.id);
    expected += p.expected; done += p.done;
    contests.push({ ...c, ...p });
  }
  const recent = await q(
    `SELECT e.id, e.total, e.max_total, e.received_at, e.status, c.name AS contest_name, c.id AS contest_id,
            p.code AS participant_code, p.full_name AS participant_name, c.display_mode, j.display_name AS juror_name
       FROM evaluations e JOIN contests c ON c.id=e.contest_id JOIN participants p ON p.id=e.participant_id JOIN jurors j ON j.id=e.juror_id
      WHERE e.contest_id = ANY($1::int[]) ORDER BY e.received_at DESC LIMIT 8`, [ids]);
  // Alertes importantes, toutes calculées à partir de l'état réel
  const alerts: { level: 'danger' | 'warn' | 'info'; text: string; link?: string }[] = [];
  const today = new Date().toISOString().slice(0, 10);
  for (const c of contests) {
    const link = `/admin/concours/${c.id}`;
    if (c.status === 'ongoing' && c.end_date && c.end_date < today && c.pending > 0)
      alerts.push({ level: 'danger', text: `${c.name} : date de fin dépassée, ${c.pending} évaluation(s) en attente.`, link: `${link}/evaluations` });
    if (c.status === 'closed' && c.pending > 0)
      alerts.push({ level: 'warn', text: `${c.name} : clôturé avec ${c.pending} évaluation(s) manquante(s).`, link: `${link}/evaluations` });
    if (c.status === 'upcoming' || c.status === 'draft') {
      const r = await one(`SELECT (SELECT count(*) FROM criteria WHERE contest_id=$1)::int k, (SELECT count(*) FROM participants WHERE contest_id=$1 AND active)::int p, (SELECT count(*) FROM assignments WHERE contest_id=$1)::int j`, [c.id]);
      const miss = [!r.k && 'grille de notation', !r.p && 'participants', !r.j && 'jurés'].filter(Boolean);
      if (miss.length) alerts.push({ level: 'info', text: `${c.name} : à compléter (${miss.join(', ')}).`, link });
    }
    if (c.status === 'ongoing' && c.expected > 0 && c.pending === 0)
      alerts.push({ level: 'info', text: `${c.name} : toutes les évaluations sont reçues, le concours peut être clôturé.`, link });
  }
  const reopened = await q(`SELECT c.id, c.name, count(*)::int n FROM evaluations e JOIN contests c ON c.id=e.contest_id WHERE e.status='reopened' AND e.contest_id = ANY($1::int[]) GROUP BY c.id`, [ids]);
  reopened.forEach((r) => alerts.push({ level: 'warn', text: `${r.name} : ${r.n} évaluation(s) rouverte(s) en attente de correction.`, link: `/admin/concours/${r.id}/evaluations` }));
  const inactiveJ = await q(
    `SELECT c.id, c.name, count(*)::int n FROM assignments a JOIN jurors j ON j.id=a.juror_id JOIN contests c ON c.id=a.contest_id
      WHERE NOT j.active AND c.status IN ('ongoing','upcoming') AND c.id = ANY($1::int[]) GROUP BY c.id`, [ids]);
  inactiveJ.forEach((r) => alerts.push({ level: 'warn', text: `${r.name} : ${r.n} juré(s) affecté(s) mais désactivé(s).`, link: `/admin/concours/${r.id}/jures` }));
  const years = await q(
    `SELECT DISTINCT extract(year FROM coalesce(event_date, created_at::date))::int y FROM contests WHERE $1::int IS NULL OR org_id=$1 ORDER BY 1 DESC`, [o]);
  res.json({
    stats: { contests: scope.length, ongoing: scope.filter((c) => c.status === 'ongoing').length, ...s,
             evaluations_done: done, evaluations_pending: expected - done, evaluations_expected: expected },
    contests, recent, alerts, years: years.map((y) => y.y),
  });
});

// ---------- organisations / administrateurs / paramètres ----------
const ORG_KINDS = ['ministere', 'institution', 'association', 'ong', 'ecole', 'universite', 'entreprise', 'agence', 'independant'] as const;
const OrgBody = z.object({
  name: z.string().trim().min(2).max(120),
  kind: z.enum(ORG_KINDS).default('association'),
  description: z.string().max(2000).default(''),
  logo_url: z.string().max(500).nullable().optional(),
  email: z.string().max(200).default(''),
  phone: z.string().max(50).default(''),
  active: z.boolean().optional(),
});
const dup = (msg: string) => (e: any) => { if (e.code === '23505') throw conflict('DUPLICATE', msg); throw e; };

adminRouter.get('/organizations', async (req, res) => {
  res.json(await q(
    `SELECT o.*, (SELECT count(*) FROM contests c WHERE c.org_id=o.id)::int AS contests,
            (SELECT count(*) FROM contests c WHERE c.org_id=o.id AND c.status='ongoing')::int AS ongoing,
            (SELECT count(*) FROM jurors j WHERE j.org_id=o.id)::int AS jurors,
            (SELECT count(*) FROM admins a WHERE a.org_id=o.id)::int AS admins
       FROM organizations o WHERE $1::int IS NULL OR id=$1 ORDER BY name`, [orgOf(req)]));
});
adminRouter.post('/organizations', requireSuperAdmin, async (req, res) => {
  const b = OrgBody.parse(req.body);
  const o = await one(`INSERT INTO organizations(name,kind,description,logo_url,email,phone,active) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [b.name, b.kind, b.description, b.logo_url ?? null, b.email, b.phone, b.active ?? true]).catch(dup('Cette organisation existe déjà.'));
  await act(req, 'organization.created', { orgId: o.id, details: { name: b.name } });
  res.status(201).json(o);
});
/** Un administrateur d'organisation modifie SA fiche ; seul le super-administrateur (dés)active. */
adminRouter.put('/organizations/:oid', async (req, res) => {
  const id = Number(req.params.oid);
  if (!isSuper(req) && orgOf(req) !== id) throw forbidden('FORBIDDEN', 'Organisation hors de votre périmètre.');
  const cur = await one(`SELECT * FROM organizations WHERE id=$1`, [id]);
  if (!cur) throw notFound('Organisation introuvable.');
  const b = OrgBody.partial().parse(req.body);
  const m = { ...cur, ...Object.fromEntries(Object.entries(b).filter(([, v]) => v !== undefined)) };
  if (!isSuper(req)) m.active = cur.active;
  const o = await one(`UPDATE organizations SET name=$2, kind=$3, description=$4, logo_url=$5, email=$6, phone=$7, active=$8 WHERE id=$1 RETURNING *`,
    [id, m.name, m.kind, m.description, m.logo_url ?? null, m.email, m.phone, m.active]).catch(dup('Cette organisation existe déjà.'));
  await act(req, m.active === cur.active ? 'organization.updated' : m.active ? 'organization.enabled' : 'organization.disabled', { orgId: id, details: { name: o.name } });
  res.json(o);
});

adminRouter.get('/admins', async (req, res) => {
  if (req.admin!.access === 'observer') throw forbidden('FORBIDDEN', 'Accès réservé aux administrateurs.');
  res.json(await q(`SELECT a.id, a.username, a.display_name, a.org_id, a.role, a.active, a.last_login_at, o.name org_name
                      FROM admins a LEFT JOIN organizations o ON o.id=a.org_id WHERE $1::int IS NULL OR a.org_id=$1 ORDER BY a.org_id NULLS FIRST, a.display_name`, [orgOf(req)]));
});
const AdminBody = z.object({
  username: z.string().trim().regex(/^[A-Za-z0-9._-]{3,50}$/, "Nom d'utilisateur : 3 à 50 caractères (lettres, chiffres, . _ -)"),
  display_name: z.string().trim().min(1).max(120),
  password: z.string().min(10, 'Mot de passe : 10 caractères minimum').optional(),
  org_id: z.number().int().nullable().optional(),
  role: z.enum(['admin', 'observer']).default('admin'),
  active: z.boolean().default(true),
});
/** Super-admin : tous comptes. Administrateur d'organisation : comptes de SON organisation uniquement. */
adminRouter.post('/admins', async (req, res) => {
  if (req.admin!.access === 'observer') throw forbidden('FORBIDDEN', 'Action réservée aux administrateurs.');
  const b = AdminBody.parse(req.body);
  if (!b.password) throw bad('PASSWORD_REQUIRED', 'Mot de passe initial obligatoire.');
  const orgId = isSuper(req) ? (b.org_id ?? null) : orgOf(req);
  const a = await one(`INSERT INTO admins(username,display_name,password_hash,org_id,role,active) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, username, display_name, org_id, role`,
    [b.username, b.display_name, await hashPassword(b.password), orgId, b.role, b.active]).catch(dup("Ce nom d'utilisateur existe déjà."));
  await act(req, 'admin.created', { orgId, details: { username: b.username, role: orgId === null ? 'super' : b.role } });
  res.status(201).json(a);
});
adminRouter.put('/admins/:aid', async (req, res) => {
  if (req.admin!.access === 'observer') throw forbidden('FORBIDDEN', 'Action réservée aux administrateurs.');
  const cur = await one(`SELECT * FROM admins WHERE id=$1 AND ($2::int IS NULL OR org_id=$2)`, [Number(req.params.aid), orgOf(req)]);
  if (!cur) throw notFound('Compte introuvable.');
  const b = AdminBody.parse({ ...cur, ...req.body });
  if (cur.id === req.admin!.sub && (!b.active || b.role !== cur.role)) throw bad('SELF', 'Vous ne pouvez pas modifier votre propre rôle ni désactiver votre compte.');
  const orgId = isSuper(req) ? (b.org_id === undefined ? cur.org_id : b.org_id) : cur.org_id;
  if (cur.org_id === null && orgId !== null) {
    const n = (await one(`SELECT count(*)::int n FROM admins WHERE org_id IS NULL AND active`))!.n;
    if (n <= 1) throw bad('LAST_SUPER', 'Il doit rester au moins un super-administrateur.');
  }
  await q(`UPDATE admins SET username=$2, display_name=$3, org_id=$4, role=$5, active=$6 WHERE id=$1`,
    [cur.id, b.username, b.display_name, orgId, b.role, b.active]).catch(dup("Ce nom d'utilisateur existe déjà."));
  if (req.body.password) await q(`UPDATE admins SET password_hash=$2 WHERE id=$1`, [cur.id, await hashPassword(z.string().min(10, 'Mot de passe : 10 caractères minimum').parse(req.body.password))]);
  await act(req, 'admin.updated', { orgId, details: { username: b.username, role: b.role, active: b.active, password_reset: !!req.body.password } });
  res.json({ ok: true });
});

adminRouter.get('/settings', async (_req, res) => res.json(await one(`SELECT * FROM settings WHERE id=1`)));
adminRouter.put('/settings', requireSuperAdmin, async (req, res) => {
  const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
  const cur = await one(`SELECT * FROM settings WHERE id=1`);
  const b = z.object({
    platform_name: z.string().trim().min(1).max(60), primary_color: color, accent_color: color, logo_url: z.string().nullable().optional(),
    default_lang: z.enum(['fr', 'en', 'ar']), enabled_langs: z.array(z.enum(['fr', 'en', 'ar'])).min(1),
    default_theme: z.enum(['light', 'dark']), about_text: z.string().max(3000),
    notify_password_requests: z.boolean(), notify_juror_finished: z.boolean(), notify_contest_complete: z.boolean(),
  }).parse({ ...cur, ...req.body });
  if (!b.enabled_langs.includes(b.default_lang)) b.enabled_langs.push(b.default_lang);
  const st = await one(
    `UPDATE settings SET platform_name=$1, primary_color=$2, accent_color=$3, logo_url=$4, default_lang=$5, enabled_langs=$6, default_theme=$7,
            about_text=$8, notify_password_requests=$9, notify_juror_finished=$10, notify_contest_complete=$11 WHERE id=1 RETURNING *`,
    [b.platform_name, b.primary_color, b.accent_color, b.logo_url ?? null, b.default_lang, b.enabled_langs, b.default_theme,
     b.about_text, b.notify_password_requests, b.notify_juror_finished, b.notify_contest_complete]);
  await act(req, 'settings.updated', { details: b });
  res.json(st);
});

// ---------- téléversement d'images ----------
fs.mkdirSync(config.uploadDir, { recursive: true });
const imageUpload = multer({
  storage: multer.diskStorage({
    destination: config.uploadDir,
    filename: (_r, f, cb) => cb(null, `${crypto.randomUUID()}${path.extname(f.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '')}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_r, f, cb) => cb(null, /^image\/(png|jpe?g|webp|gif|svg\+xml)$/.test(f.mimetype)),
});
adminRouter.post('/upload', imageUpload.single('file'), (req, res) => {
  if (!req.file) throw bad('INVALID_FILE', 'Image invalide (PNG, JPEG, WebP, GIF ou SVG, 5 Mo maximum).');
  res.status(201).json({ url: `/uploads/${req.file.filename}` });
});

// ---------- C. concours ----------
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional();
const ContestShape = z.object({
  org_id: z.number().int().nullable().optional(),
  name: z.string().trim().min(2).max(150),
  code_prefix: z.string().trim().regex(/^[A-Za-z0-9]{1,6}$/, 'Préfixe : 1 à 6 caractères alphanumériques').transform((s) => s.toUpperCase()).optional(),
  description: z.string().max(5000).default(''),
  organizer: z.string().max(150).default(''),
  category: z.string().max(100).default(''),
  event_date: date,
  end_date: date,
  location: z.string().max(200).default(''),
  status: z.enum(['draft', 'upcoming', 'ongoing', 'closed']).default('draft'),
  visible: z.boolean().default(true),
  logo_url: z.string().max(500).nullable().optional(),
  poster_url: z.string().max(500).nullable().optional(),
  display_mode: z.enum(['anonymous', 'named']).default('anonymous'),
  show_photos: z.boolean().default(false),
  allow_decimals: z.boolean().default(false),
  use_weights: z.boolean().default(false),
  max_jurors: z.number().int().positive().nullable().optional(),
  tiebreak_criteria: z.array(z.number().int()).max(10).default([]),
  final_requires_complete: z.boolean().default(true),
});
const ContestBody = ContestShape.refine((b) => !b.event_date || !b.end_date || b.end_date >= b.event_date, { message: 'La date de fin doit suivre la date de début.', path: ['end_date'] });

/** Préfixe par défaut tiré du nom : « DJIB'UP Comedy » → DJI */
const prefixFrom = (name: string) =>
  (name.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3) || 'P');

adminRouter.get('/contests', async (req, res) => {
  const org = req.query.org ? Number(req.query.org) : null;
  const rows = await q(
    `SELECT c.*, o.name AS org_name,
       (SELECT count(*) FROM participants p WHERE p.contest_id=c.id AND p.active)::int AS participants,
       (SELECT count(*) FROM assignments a WHERE a.contest_id=c.id)::int AS jurors,
       (SELECT count(*) FROM criteria k WHERE k.contest_id=c.id)::int AS criteria,
       (SELECT count(*) FROM evaluations e WHERE e.contest_id=c.id AND e.status='validated')::int AS evaluations,
       (SELECT count(*) FROM expected_pairs(c.id))::int AS expected
     FROM contests c JOIN organizations o ON o.id=c.org_id
     WHERE ($1::int IS NULL OR c.org_id=$1) AND ($2::int IS NULL OR c.org_id=$2) ORDER BY c.created_at DESC`, [orgOf(req), org]);
  res.json(rows.map(({ final_ranking, ...r }) => ({ ...r, finalized: !!final_ranking })));
});

adminRouter.post('/contests', async (req, res) => {
  const b = ContestBody.parse(req.body);
  const orgId = resolveOrg(req, b.org_id);
  if (b.status === 'ongoing' || b.status === 'closed') throw bad('INVALID_STATUS', 'Un nouveau concours doit être en brouillon ou à venir.');
  const org = await one(`SELECT name FROM organizations WHERE id=$1`, [orgId]);
  if (!org) throw notFound('Organisation introuvable.');
  const c = await one(
    `INSERT INTO contests(org_id,name,code_prefix,description,organizer,category,event_date,end_date,location,status,visible,logo_url,poster_url,
                          display_mode,show_photos,allow_decimals,use_weights,max_jurors,final_requires_complete)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19) RETURNING *`,
    [orgId, b.name, b.code_prefix ?? prefixFrom(b.name), b.description, b.organizer || org.name, b.category, b.event_date ?? null, b.end_date ?? null,
     b.location, b.status, b.visible, b.logo_url ?? null, b.poster_url ?? null, b.display_mode, b.show_photos, b.allow_decimals, b.use_weights,
     b.max_jurors ?? null, b.final_requires_complete],
  );
  await act(req, 'contest.created', { contestId: c.id, orgId, details: { name: c.name } });
  res.status(201).json(c);
});

adminRouter.get('/contests/:id', async (req, res) => {
  const c = await contestFor(req, req.params.id);
  const n = await evalCount(c.id);
  const counts = await one(`SELECT (SELECT count(*) FROM criteria WHERE contest_id=$1)::int criteria,
      (SELECT count(*) FROM participants WHERE contest_id=$1 AND active)::int participants,
      (SELECT count(*) FROM assignments WHERE contest_id=$1)::int jurors, (SELECT name FROM organizations WHERE id=$2) org_name`, [c.id, c.org_id]);
  res.json({ ...c, ...counts, evaluation_count: n, progress: await contestProgress(c.id), locks: locksFor(c, n) });
});

function locksFor(c: any, evals: number) {
  const started = c.status === 'ongoing' || c.status === 'closed' || evals > 0;
  return {
    display_mode: started,       // mode anonyme/nominatif verrouillé dès le début des évaluations
    criteria: evals > 0,         // grille figée dès la première évaluation reçue
    participants_delete: started,
    allow_decimals: evals > 0,
    use_weights: evals > 0,
  };
}

/** Modification : le corps peut être PARTIEL (seuls les champs envoyés changent). */
adminRouter.put('/contests/:id', async (req, res) => {
  const c = await contestFor(req, req.params.id);
  const keys = Object.keys(ContestShape.shape);
  // valeurs actuelles (null → absent, pour laisser les valeurs par défaut s'appliquer)
  const cur = Object.fromEntries(Object.entries(c).filter(([k, v]) => keys.includes(k) && v !== null));
  const b = ContestBody.parse({ ...cur, ...req.body, org_id: c.org_id });
  const n = await evalCount(c.id);
  const locks = locksFor(c, n);
  if (locks.display_mode && (b.display_mode !== c.display_mode || b.show_photos !== c.show_photos))
    throw conflict('MODE_LOCKED', "Le mode d'affichage est verrouillé : les évaluations ont commencé.");
  if (locks.allow_decimals && b.allow_decimals !== c.allow_decimals)
    throw conflict('LOCKED', 'Le type de notes est verrouillé : des évaluations ont été reçues.');
  if (locks.use_weights && b.use_weights !== c.use_weights)
    throw conflict('LOCKED', 'La pondération est verrouillée : des évaluations ont été reçues.');
  if (b.max_jurors) {
    const cnt = (await one(`SELECT count(*)::int n FROM assignments WHERE contest_id=$1`, [c.id]))!.n;
    if (cnt > b.max_jurors) throw bad('TOO_MANY_JURORS', `${cnt} jurés sont déjà affectés.`);
  }
  if (b.tiebreak_criteria.length) {
    const ok = (await one(`SELECT count(*)::int n FROM criteria WHERE contest_id=$1 AND id = ANY($2::int[])`, [c.id, b.tiebreak_criteria]))!.n;
    if (ok !== new Set(b.tiebreak_criteria).size) throw bad('INVALID', 'Critère de départage étranger à ce concours.');
    if (c.final_ranking && JSON.stringify(b.tiebreak_criteria) !== JSON.stringify(c.tiebreak_criteria))
      throw conflict('FINALIZED', 'Classement définitif établi : les règles de départage sont figées.');
  }
  if (c.status !== b.status) await checkTransition(c, b.status);
  const u = await tx(async (cl) => {
    const u = await one(
      `UPDATE contests SET name=$2, code_prefix=$3, description=$4, organizer=$5, category=$6, event_date=$7, location=$8, status=$9, visible=$10,
         logo_url=$11, poster_url=$12, display_mode=$13, show_photos=$14, allow_decimals=$15, max_jurors=$16, end_date=$17, use_weights=$18,
         tiebreak_criteria=$19, final_requires_complete=$20,
         closed_at = CASE WHEN $9='closed' AND status<>'closed' THEN now() WHEN $9<>'closed' THEN NULL ELSE closed_at END
       WHERE id=$1 RETURNING *`,
      [c.id, b.name, b.code_prefix ?? c.code_prefix, b.description, b.organizer, b.category, b.event_date ?? null, b.location, b.status, b.visible,
       b.logo_url ?? null, b.poster_url ?? null, b.display_mode, b.show_photos, b.allow_decimals, b.max_jurors ?? null, b.end_date ?? null, b.use_weights,
       b.tiebreak_criteria, b.final_requires_complete], cl);
    // Pondération désactivée : chaque critère compte pour sa note maximale
    if (!b.use_weights && c.use_weights) await cl.query(`UPDATE criteria SET weight=1 WHERE contest_id=$1`, [c.id]);
    return u;
  });
  await act(req, c.status !== b.status ? `contest.status.${b.status}` : 'contest.updated', { contestId: c.id, orgId: c.org_id, details: { from: c.status, to: b.status, fields: Object.keys(req.body) } });
  if (c.status !== b.status) publish(c.org_id, 'contest_status', { contestId: c.id, status: b.status });
  res.json(u);
});

async function checkTransition(c: any, to: string) {
  if (to === 'ongoing') {
    const k = (await one(`SELECT count(*)::int n FROM criteria WHERE contest_id=$1`, [c.id]))!.n;
    const p = (await one(`SELECT count(*)::int n FROM participants WHERE contest_id=$1 AND active`, [c.id]))!.n;
    const j = (await one(`SELECT count(*)::int n FROM assignments WHERE contest_id=$1`, [c.id]))!.n;
    if (!k || !p || !j) throw bad('NOT_READY', 'Pour ouvrir les évaluations, il faut au moins un critère, un participant et un juré.');
    const pairs = (await one(`SELECT count(*)::int n FROM expected_pairs($1)`, [c.id]))!.n;
    if (!pairs) throw bad('NOT_READY', "Répartition vide : aucun juré n'a de participant à évaluer.");
  }
  if (c.status === 'closed' && c.final_ranking) throw conflict('FINALIZED', 'Classement définitif établi : le concours ne peut plus être rouvert.');
  if (to === 'draft' || to === 'upcoming') {
    if ((await evalCount(c.id)) > 0) throw conflict('HAS_EVALUATIONS', 'Des évaluations existent déjà.');
  }
}

adminRouter.delete('/contests/:id', async (req, res) => {
  const c = await contestFor(req, req.params.id);
  if ((await evalCount(c.id)) > 0) throw conflict('HAS_EVALUATIONS', 'Impossible de supprimer un concours ayant des évaluations.');
  await q(`DELETE FROM contests WHERE id=$1`, [c.id]);
  await act(req, 'contest.deleted', { contestId: c.id, orgId: c.org_id, details: { name: c.name } });
  res.json({ deleted: true });
});

// ---------- E. critères ----------
const CriterionBody = z.object({
  id: z.number().int().optional(),
  label: z.string().trim().min(1).max(150),
  description: z.string().max(1000).default(''),
  max_score: z.number().positive().max(100000),
  weight: z.number().positive().max(100).default(1),
  score_type: z.enum(['points', 'yesno']).default('points'),
  required: z.boolean().default(true),
});

adminRouter.get('/contests/:id/criteria', async (req, res) => {
  const c = await contestFor(req, req.params.id);
  res.json(await loadCriteria(c.id));
});

async function replaceCriteria(contestId: number, items: z.infer<typeof CriterionBody>[], client: any) {
  const keep = items.filter((i) => i.id).map((i) => i.id);
  await client.query(`DELETE FROM criteria WHERE contest_id=$1 AND NOT (id = ANY($2::int[]))`, [contestId, keep]);
  for (const [pos, i] of items.entries()) {
    if (i.id) {
      const r = await client.query(
        `UPDATE criteria SET position=$3,label=$4,description=$5,max_score=$6,weight=$7,score_type=$8,required=$9 WHERE id=$1 AND contest_id=$2`,
        [i.id, contestId, pos, i.label, i.description, i.max_score, i.weight, i.score_type, i.required]);
      if (!r.rowCount) throw bad('INVALID', 'Critère étranger à ce concours.');
    } else {
      await client.query(
        `INSERT INTO criteria(contest_id,position,label,description,max_score,weight,score_type,required) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [contestId, pos, i.label, i.description, i.max_score, i.weight, i.score_type, i.required]);
    }
  }
}

adminRouter.put('/contests/:id/criteria', async (req, res) => {
  const c = await contestFor(req, req.params.id);
  if ((await evalCount(c.id)) > 0) throw conflict('CRITERIA_LOCKED', 'La grille est verrouillée : des évaluations ont déjà été reçues.');
  const items = z.array(CriterionBody).max(50).parse(req.body).map((i) => (c.use_weights ? i : { ...i, weight: 1 }));
  await tx((cl) => replaceCriteria(c.id, items, cl));
  await act(req, 'criteria.updated', { contestId: c.id, orgId: c.org_id, details: { count: items.length } });
  res.json(await loadCriteria(c.id));
});

adminRouter.get('/templates', async (req, res) => {
  res.json(await q(`SELECT * FROM grid_templates WHERE org_id IS NULL OR $1::int IS NULL OR org_id=$1 ORDER BY name`, [orgOf(req)]));
});
adminRouter.post('/templates', async (req, res) => {
  const b = z.object({ name: z.string().trim().min(2), description: z.string().default(''), contestId: z.number().int().optional(), criteria: z.array(CriterionBody).optional() }).parse(req.body);
  let crit: any[] = b.criteria ?? [];
  if (b.contestId) {
    const c = await contestFor(req, b.contestId);
    crit = (await loadCriteria(c.id)).map(({ id, position, ...rest }: any) => rest);
  }
  if (!crit.length) throw bad('EMPTY', 'Le modèle doit contenir au moins un critère.');
  const t = await one(`INSERT INTO grid_templates(org_id,name,description,criteria) VALUES ($1,$2,$3,$4) RETURNING *`,
    [orgOf(req), b.name, b.description, JSON.stringify(crit)]);
  await act(req, 'template.created', { details: { name: b.name } });
  res.status(201).json(t);
});
adminRouter.delete('/templates/:tid', async (req, res) => {
  const t = await one(`DELETE FROM grid_templates WHERE id=$1 AND ($2::int IS NULL OR org_id=$2) RETURNING id`, [Number(req.params.tid), orgOf(req)]);
  if (!t) throw notFound();
  res.json({ deleted: true });
});
adminRouter.post('/contests/:id/apply-template/:tid', async (req, res) => {
  const c = await contestFor(req, req.params.id);
  if ((await evalCount(c.id)) > 0) throw conflict('CRITERIA_LOCKED', 'La grille est verrouillée.');
  const t = await one(`SELECT * FROM grid_templates WHERE id=$1 AND (org_id IS NULL OR $2::int IS NULL OR org_id=$2)`, [Number(req.params.tid), orgOf(req)]);
  if (!t) throw notFound('Modèle introuvable.');
  // Copie indépendante : modifier ce concours ne modifie ni le modèle ni les autres concours.
  const items = z.array(CriterionBody).parse((t.criteria as any[]).map(({ id, ...r }) => (c.use_weights ? r : { ...r, weight: 1 })));
  await tx((cl) => replaceCriteria(c.id, items, cl));
  await act(req, 'criteria.template_applied', { contestId: c.id, orgId: c.org_id, details: { template: t.name } });
  res.json(await loadCriteria(c.id));
});

// ---------- D. participants ----------
const ParticipantBody = z.object({
  full_name: z.string().trim().max(200).default(''),
  order_no: z.number().int().positive().optional(),
  photo_url: z.string().max(500).nullable().optional(),
  notes: z.string().max(2000).default(''),
  code: z.string().trim().max(30).optional(),
  active: z.boolean().optional(),
});

const pad = (n: number) => String(n).padStart(3, '0');

adminRouter.get('/contests/:id/participants', async (req, res) => {
  const c = await contestFor(req, req.params.id);
  res.json(await q(
    `SELECT p.*, (SELECT count(*) FROM evaluations e WHERE e.participant_id=p.id AND e.status='validated')::int AS evaluations,
            (SELECT count(*) FROM expected_pairs($1) x WHERE x.participant_id=p.id)::int AS expected
       FROM participants p WHERE contest_id=$1 ORDER BY order_no, id`, [c.id]));
});

async function insertParticipants(c: any, list: z.infer<typeof ParticipantBody>[], client: any) {
  const base = await one(`SELECT coalesce(max(order_no),0)::int AS m FROM participants WHERE contest_id=$1`, [c.id], client);
  let next = base.m;
  const out = [];
  for (const p of list) {
    next = p.order_no ?? next + 1;
    let code = p.code || `${c.code_prefix}-${pad(next)}`;
    // Numérotation automatique sans collision
    let k = next;
    while (await one(`SELECT 1 FROM participants WHERE contest_id=$1 AND code=$2`, [c.id, code], client)) code = `${c.code_prefix}-${pad(++k)}`;
    out.push(await one(
      `INSERT INTO participants(contest_id,code,full_name,photo_url,order_no,notes) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [c.id, code, p.full_name, p.photo_url ?? null, next, p.notes], client));
  }
  return out;
}

function assertNotClosed(c: any) {
  if (c.status === 'closed') throw conflict('CONTEST_CLOSED', 'Concours clôturé.');
}

adminRouter.post('/contests/:id/participants', async (req, res) => {
  const c = await contestFor(req, req.params.id);
  assertNotClosed(c);
  const p = ParticipantBody.parse(req.body);
  const [row] = await tx((cl) => insertParticipants(c, [p], cl));
  await act(req, 'participant.created', { contestId: c.id, orgId: c.org_id, details: { code: row.code } });
  res.status(201).json(row);
});

const fileUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });
adminRouter.post('/contests/:id/participants/import', fileUpload.single('file'), async (req, res) => {
  const c = await contestFor(req, req.params.id);
  assertNotClosed(c);
  if (!req.file) throw bad('NO_FILE', 'Fichier manquant.');
  const rows = await parseParticipantFile(req.file.buffer, req.file.originalname);
  if (!rows.length) throw bad('EMPTY', 'Aucun participant trouvé. Colonnes attendues : nom, numéro de passage (facultatif), photo (facultatif).');
  const list = rows.map((r) => ParticipantBody.parse(r));
  const inserted = await tx((cl) => insertParticipants(c, list, cl));
  await act(req, 'participant.imported', { contestId: c.id, orgId: c.org_id, details: { count: inserted.length, file: req.file.originalname } });
  res.status(201).json({ imported: inserted.length, participants: inserted });
});

adminRouter.put('/contests/:id/participants/:pid', async (req, res) => {
  const c = await contestFor(req, req.params.id);
  assertNotClosed(c);
  const b = ParticipantBody.parse(req.body);
  const cur = await one(`SELECT * FROM participants WHERE id=$1 AND contest_id=$2`, [Number(req.params.pid), c.id]);
  if (!cur) throw notFound('Participant introuvable.');
  if (b.code && b.code !== cur.code && locksFor(c, await evalCount(c.id)).participants_delete)
    throw conflict('STARTED', 'Numéro figé : les évaluations ont commencé.');
  const p = await one(`UPDATE participants SET full_name=$3, photo_url=$4, order_no=$5, notes=$6, code=$7, active=$8 WHERE id=$1 AND contest_id=$2 RETURNING *`,
    [cur.id, c.id, b.full_name, b.photo_url ?? null, b.order_no ?? cur.order_no, b.notes, b.code || cur.code, b.active ?? cur.active]).catch((e) => {
    if (e.code === '23505') throw conflict('DUPLICATE', 'Ce numéro est déjà utilisé.');
    throw e;
  });
  await act(req, b.active !== undefined && b.active !== cur.active ? (b.active ? 'participant.enabled' : 'participant.disabled') : 'participant.updated',
    { contestId: c.id, orgId: c.org_id, details: { code: p.code } });
  res.json(p);
});

adminRouter.delete('/contests/:id/participants/:pid', async (req, res) => {
  const c = await contestFor(req, req.params.id);
  if (locksFor(c, await evalCount(c.id)).participants_delete)
    throw conflict('STARTED', 'Suppression impossible : les évaluations ont commencé.');
  const p = await one(`DELETE FROM participants WHERE id=$1 AND contest_id=$2 RETURNING code`, [Number(req.params.pid), c.id]);
  if (!p) throw notFound();
  await act(req, 'participant.deleted', { contestId: c.id, orgId: c.org_id, details: { code: p.code } });
  res.json({ deleted: true });
});

/** Ordre de passage : liste ordonnée d'identifiants (glisser / monter / descendre). Les numéros ne changent pas. */
adminRouter.post('/contests/:id/participants/reorder', async (req, res) => {
  const c = await contestFor(req, req.params.id);
  assertNotClosed(c);
  const ids = z.array(z.number().int()).parse(req.body.ids);
  await tx(async (cl) => {
    for (const [i, id] of ids.entries()) {
      const r = await cl.query(`UPDATE participants SET order_no=$3 WHERE id=$1 AND contest_id=$2`, [id, c.id, i + 1]);
      if (!r.rowCount) throw bad('INVALID', 'Participant étranger à ce concours.');
    }
  });
  await act(req, 'participant.reordered', { contestId: c.id, orgId: c.org_id });
  res.json({ ok: true });
});

adminRouter.post('/contests/:id/participants/renumber', async (req, res) => {
  const c = await contestFor(req, req.params.id);
  if (locksFor(c, await evalCount(c.id)).participants_delete) throw conflict('STARTED', 'Renumérotation impossible : les évaluations ont commencé.');
  await tx(async (cl) => {
    const ps = await q(`SELECT id FROM participants WHERE contest_id=$1 ORDER BY order_no, id`, [c.id], cl);
    await cl.query(`UPDATE participants SET code = 'tmp-' || id WHERE contest_id=$1`, [c.id]);
    for (const [i, p] of ps.entries())
      await cl.query(`UPDATE participants SET code=$2, order_no=$3 WHERE id=$1`, [p.id, `${c.code_prefix}-${pad(i + 1)}`, i + 1]);
  });
  await act(req, 'participant.renumbered', { contestId: c.id, orgId: c.org_id });
  res.json(await q(`SELECT * FROM participants WHERE contest_id=$1 ORDER BY order_no`, [c.id]));
});

// ---------- E. jurés ----------
const JurorBody = z.object({
  org_id: z.number().int().nullable().optional(),
  username: z.string().trim().regex(/^[A-Za-z0-9._-]{3,50}$/, "Nom d'utilisateur : 3 à 50 caractères (lettres, chiffres, . _ -)").optional().or(z.literal('').transform(() => undefined)),
  display_name: z.string().trim().min(1).max(120),
  email: z.string().max(200).default(''),
  phone: z.string().max(50).default(''),
  password: z.string().min(6, 'Mot de passe : 6 caractères minimum').max(200).optional().or(z.literal('').transform(() => undefined)),
  active: z.boolean().default(true),
  contestIds: z.array(z.number().int()).default([]),
});

const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
const genPassword = () => Array.from(crypto.randomBytes(10), (n) => ALPHA[n % ALPHA.length]).join('');
/** Identifiant automatique : « Amina Hassan Ali » → a.hassan (a.hassan2… si déjà pris). */
async function suggestUsername(name: string, client: any = undefined) {
  const parts = name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  let base = parts.length > 1 ? `${parts[0][0]}.${parts[1]}` : parts[0] ?? 'jury';
  if (base.length < 3) base = `jury.${base}`;
  base = base.slice(0, 40);
  for (let i = 1; ; i++) {
    const u = i === 1 ? base : `${base}${i}`;
    if (!(await one(`SELECT 1 FROM jurors WHERE lower(username)=lower($1)`, [u], client))) return u;
  }
}
adminRouter.get('/jurors/suggest-username', async (req, res) => {
  res.json({ username: await suggestUsername(String(req.query.name ?? '')), password: genPassword() });
});

adminRouter.get('/jurors', async (req, res) => {
  res.json(await q(
    `SELECT j.id, j.org_id, j.username, j.display_name, j.email, j.phone, j.active, j.created_at, o.name AS org_name,
       (SELECT count(*) FROM evaluations e WHERE e.juror_id=j.id AND e.status='validated')::int AS evaluations,
       (SELECT max(a2.last_seen_at) FROM assignments a2 WHERE a2.juror_id=j.id) AS last_seen_at,
       coalesce(json_agg(json_build_object('contest_id', c.id, 'name', c.name, 'status', c.status, 'finished_at', a.finished_at,
         'validated', (SELECT count(*) FROM evaluations e WHERE e.juror_id=j.id AND e.contest_id=c.id AND e.status='validated'),
         'total', (SELECT count(*) FROM expected_pairs(c.id) x WHERE x.juror_id=j.id)) ORDER BY c.id) FILTER (WHERE c.id IS NOT NULL), '[]') AS assignments
     FROM jurors j JOIN organizations o ON o.id=j.org_id
     LEFT JOIN assignments a ON a.juror_id=j.id LEFT JOIN contests c ON c.id=a.contest_id
     WHERE $1::int IS NULL OR j.org_id=$1 GROUP BY j.id, o.name ORDER BY j.display_name`, [orgOf(req)]));
});

async function addAssignment(req: Request, jurorId: number, contestId: number, client: any) {
  const c = await contestFor(req, contestId);
  // Un administrateur d'organisation ne voit que ses concours (contestFor) ; le super-administrateur peut
  // affecter un même compte juré à des concours de plusieurs organisations.
  if (c.status === 'closed') throw conflict('CONTEST_CLOSED', `« ${c.name} » est clôturé.`);
  if (c.max_jurors) {
    const n = (await one(`SELECT count(*)::int n FROM assignments WHERE contest_id=$1`, [contestId], client))!.n;
    if (n >= c.max_jurors) throw conflict('MAX_JURORS', `« ${c.name} » : nombre maximal de jurés atteint (${c.max_jurors}).`);
  }
  await client.query(`INSERT INTO assignments(juror_id,contest_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [jurorId, contestId]);
}
async function removeAssignment(jurorId: number, contestId: number, client: any) {
  const n = (await one(`SELECT count(*)::int n FROM evaluations WHERE juror_id=$1 AND contest_id=$2`, [jurorId, contestId], client))!.n;
  if (n > 0) throw conflict('HAS_EVALUATIONS', 'Impossible de retirer un juré ayant déjà transmis des évaluations pour ce concours. Désactivez plutôt son compte.');
  await client.query(`DELETE FROM assignments WHERE juror_id=$1 AND contest_id=$2`, [jurorId, contestId]);
  await client.query(`DELETE FROM drafts WHERE juror_id=$1 AND contest_id=$2`, [jurorId, contestId]);
  await client.query(`DELETE FROM juror_participants WHERE juror_id=$1 AND contest_id=$2`, [jurorId, contestId]);
}

async function setAssignments(req: Request, juror: any, contestIds: number[], client: any) {
  const current = (await q(`SELECT contest_id FROM assignments WHERE juror_id=$1`, [juror.id], client)).map((r) => r.contest_id);
  const toAdd = contestIds.filter((id) => !current.includes(id));
  // Seuls les concours visibles par cet administrateur peuvent être retirés
  const visible = new Set((await q(`SELECT id FROM contests WHERE $1::int IS NULL OR org_id=$1`, [orgOf(req)], client)).map((r) => r.id));
  const toRemove = current.filter((id: number) => !contestIds.includes(id) && visible.has(id));
  for (const id of toAdd) await addAssignment(req, juror.id, id, client);
  for (const id of toRemove) await removeAssignment(juror.id, id, client);
  return { toAdd, toRemove };
}

async function createJuror(req: Request, b: z.infer<typeof JurorBody>, orgId: number, cl: any) {
  const username = b.username ?? (await suggestUsername(b.display_name, cl));
  const password = b.password ?? genPassword();
  const j = await one(
    `INSERT INTO jurors(org_id,username,display_name,email,phone,password_hash,active) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [orgId, username, b.display_name, b.email, b.phone, await hashPassword(password), b.active], cl,
  ).catch(dup(`Le nom d'utilisateur « ${username} » existe déjà.`));
  await setAssignments(req, j, b.contestIds, cl);
  return { id: j.id, username, display_name: j.display_name, password };
}

/** Création : identifiant et mot de passe générés si absents ; le mot de passe n'est renvoyé qu'une fois. */
adminRouter.post('/jurors', async (req, res) => {
  const b = JurorBody.parse(req.body);
  const orgId = resolveOrg(req, b.org_id);
  const j = await tx((cl) => createJuror(req, b, orgId, cl));
  await act(req, 'juror.created', { orgId, details: { username: j.username, contests: b.contestIds } });
  res.status(201).json(j);
});

/** Import de plusieurs jurés (CSV / Excel) : colonnes Nom, Identifiant, E-mail, Téléphone, Mot de passe. */
adminRouter.post('/jurors/import', multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } }).single('file'), async (req, res) => {
  if (!req.file) throw bad('NO_FILE', 'Fichier manquant.');
  // Depuis la page d'un concours : l'organisation est celle du concours (après contrôle d'accès)
  const contest = req.body.contestId ? await contestFor(req, req.body.contestId) : null;
  const orgId = contest ? contest.org_id : resolveOrg(req, req.body.org_id ? Number(req.body.org_id) : null);
  const contestIds = contest ? [contest.id] : [];
  const rows = await parseJurorFile(req.file.buffer, req.file.originalname);
  if (!rows.length) throw bad('EMPTY', 'Aucun juré trouvé. Colonnes attendues : Nom, Identifiant (facultatif), E-mail, Téléphone, Mot de passe (facultatif).');
  const created = await tx(async (cl) => {
    const out = [];
    for (const r of rows) out.push(await createJuror(req, JurorBody.parse({ ...r, contestIds }), orgId, cl));
    return out;
  });
  await act(req, 'juror.imported', { orgId, details: { count: created.length, file: req.file.originalname } });
  res.status(201).json({ imported: created.length, jurors: created });
});

adminRouter.put('/jurors/:jid', async (req, res) => {
  const j = await jurorFor(req, req.params.jid);
  const b = JurorBody.omit({ password: true }).parse(req.body);
  const changes = await tx(async (cl) => {
    await cl.query(`UPDATE jurors SET username=$2, display_name=$3, email=$4, phone=$5, active=$6 WHERE id=$1`,
      [j.id, b.username ?? j.username, b.display_name, b.email, b.phone, b.active]).catch(dup("Ce nom d'utilisateur existe déjà."));
    return setAssignments(req, j, b.contestIds, cl);
  });
  await act(req, b.active === j.active ? 'juror.updated' : b.active ? 'juror.enabled' : 'juror.disabled', { orgId: j.org_id, details: { username: b.username ?? j.username, ...changes } });
  res.json({ ok: true });
});

adminRouter.delete('/jurors/:jid', async (req, res) => {
  const j = await jurorFor(req, req.params.jid);
  const n = (await one(`SELECT count(*)::int n FROM evaluations WHERE juror_id=$1`, [j.id]))!.n;
  if (n > 0) throw conflict('HAS_EVALUATIONS', 'Ce juré a transmis des évaluations : désactivez son compte au lieu de le supprimer.');
  await q(`DELETE FROM jurors WHERE id=$1`, [j.id]);
  await act(req, 'juror.deleted', { orgId: j.org_id, details: { username: j.username } });
  res.json({ deleted: true });
});

adminRouter.post('/jurors/:jid/reset-password', async (req, res) => {
  const j = await jurorFor(req, req.params.jid);
  const b = z.object({ password: z.string().min(6, 'Mot de passe : 6 caractères minimum').optional() }).parse(req.body ?? {});
  const password = b.password ?? genPassword();
  await q(`UPDATE jurors SET password_hash=$2 WHERE id=$1`, [j.id, await hashPassword(password)]);
  await act(req, 'juror.password_reset', { orgId: j.org_id, details: { username: j.username } });
  res.json({ ok: true, username: j.username, password });
});

adminRouter.get('/jurors/:jid/evaluations', async (req, res) => {
  const j = await jurorFor(req, req.params.jid);
  res.json(await q(
    `SELECT e.id, e.total, e.max_total, e.status, e.version, e.validated_at, e.received_at, e.receipt,
            c.id AS contest_id, c.name AS contest_name, p.code, p.full_name
       FROM evaluations e JOIN contests c ON c.id=e.contest_id JOIN participants p ON p.id=e.participant_id
      WHERE e.juror_id=$1 AND ($2::int IS NULL OR c.org_id=$2) ORDER BY e.received_at DESC`, [j.id, orgOf(req)]));
});

adminRouter.get('/contests/:id/jurors', async (req, res) => {
  const c = await contestFor(req, req.params.id);
  res.json(await jurorProgress(c.id));
});
/** Affecter des jurés existants au concours. */
adminRouter.post('/contests/:id/jurors', async (req, res) => {
  const c = await contestFor(req, req.params.id);
  const { jurorIds } = z.object({ jurorIds: z.array(z.number().int()).min(1) }).parse(req.body);
  await tx(async (cl) => { for (const id of jurorIds) { await jurorFor(req, id); await addAssignment(req, id, c.id, cl); } });
  await act(req, 'juror.assigned', { contestId: c.id, orgId: c.org_id, details: { jurorIds } });
  res.json(await jurorProgress(c.id));
});
/** Retirer un juré d'un concours (impossible s'il a déjà transmis des évaluations). */
adminRouter.delete('/contests/:id/jurors/:jid', async (req, res) => {
  const c = await contestFor(req, req.params.id);
  const j = await jurorFor(req, req.params.jid);
  await tx((cl) => removeAssignment(j.id, c.id, cl));
  await act(req, 'juror.unassigned', { contestId: c.id, orgId: c.org_id, details: { username: j.username } });
  res.json({ ok: true });
});

export async function jurorProgress(contestId: number) {
  return q(
    `SELECT j.id, j.username, j.display_name, j.active, a.assigned_at, a.finished_at, a.last_seen_at, a.last_login_at,
            (a.last_seen_at > now() - interval '2 minutes') AS connected,
            (SELECT count(*) FROM evaluations e WHERE e.juror_id=j.id AND e.contest_id=$1 AND e.status='validated')::int AS validated,
            (SELECT count(*) FROM evaluations e WHERE e.juror_id=j.id AND e.contest_id=$1 AND e.status='reopened')::int AS reopened,
            (SELECT count(*) FROM drafts d WHERE d.juror_id=j.id AND d.contest_id=$1)::int AS drafts,
            (SELECT count(*) FROM expected_pairs($1) x WHERE x.juror_id=j.id)::int AS total,
            (SELECT max(received_at) FROM evaluations e WHERE e.juror_id=j.id AND e.contest_id=$1) AS last_at
       FROM assignments a JOIN jurors j ON j.id=a.juror_id WHERE a.contest_id=$1 ORDER BY j.display_name`, [contestId]);
}

// ---------- G. répartition des participants entre les jurés ----------
type Pair = { juror_id: number; participant_id: number };
async function distributionBase(contestId: number) {
  const jurors = await q(`SELECT j.id, j.display_name, j.active FROM assignments a JOIN jurors j ON j.id=a.juror_id WHERE a.contest_id=$1 ORDER BY j.display_name, j.id`, [contestId]);
  const participants = await q(`SELECT id, code, full_name, order_no FROM participants WHERE contest_id=$1 AND active ORDER BY order_no, id`, [contestId]);
  const locked = await q<Pair>(`SELECT juror_id, participant_id FROM evaluations WHERE contest_id=$1`, [contestId]);
  return { jurors, participants, locked };
}
/** Répartition automatique équilibrée : k jurés par participant, charge la plus faible d'abord. */
function autoPairs(jurors: any[], participants: any[], k: number, locked: Pair[]): Pair[] {
  const active = jurors.filter((j) => j.active);
  const load = new Map(active.map((j) => [j.id, 0]));
  const out: Pair[] = [];
  const has = new Set(locked.map((p) => `${p.juror_id}:${p.participant_id}`));
  locked.forEach((p) => load.has(p.juror_id) && load.set(p.juror_id, load.get(p.juror_id)! + 1));
  let rot = 0;
  for (const p of participants) {
    const already = active.filter((j) => has.has(`${j.id}:${p.id}`)).map((j) => j.id);
    already.forEach((jid) => out.push({ juror_id: jid, participant_id: p.id }));
    const need = Math.max(0, Math.min(k, active.length) - already.length);
    const pool = active.filter((j) => !already.includes(j.id))
      .map((j, i) => ({ j, i }))
      .sort((a, b) => load.get(a.j.id)! - load.get(b.j.id)! || ((a.i - rot + active.length) % active.length) - ((b.i - rot + active.length) % active.length));
    for (const { j } of pool.slice(0, need)) { out.push({ juror_id: j.id, participant_id: p.id }); load.set(j.id, load.get(j.id)! + 1); }
    rot++;
  }
  // évaluations déjà reçues de jurés désactivés : conservées
  locked.filter((p) => !active.some((j) => j.id === p.juror_id)).forEach((p) => out.push(p));
  return out;
}
function summarize(jurors: any[], participants: any[], pairs: Pair[]) {
  return {
    perJuror: jurors.map((j) => ({ id: j.id, display_name: j.display_name, active: j.active, count: pairs.filter((p) => p.juror_id === j.id).length })),
    perParticipant: participants.map((p) => ({ id: p.id, code: p.code, full_name: p.full_name, count: pairs.filter((x) => x.participant_id === p.id).length })),
    total: pairs.length,
    uncovered: participants.filter((p) => !pairs.some((x) => x.participant_id === p.id)).length,
  };
}

adminRouter.get('/contests/:id/distribution', async (req, res) => {
  const c = await contestFor(req, req.params.id);
  const base = await distributionBase(c.id);
  const pairs = await q<Pair>(`SELECT juror_id, participant_id FROM expected_pairs($1)`, [c.id]);
  res.json({ mode: c.distribution_mode, k: c.jurors_per_participant, ...base, pairs, summary: summarize(base.jurors, base.participants, pairs) });
});

const DistBody = z.object({
  mode: z.enum(['all', 'auto', 'manual']),
  k: z.number().int().positive().max(100).nullable().optional(),
  pairs: z.array(z.object({ juror_id: z.number().int(), participant_id: z.number().int() })).optional(),
});
async function computeDistribution(c: any, b: z.infer<typeof DistBody>) {
  const base = await distributionBase(c.id);
  let pairs: Pair[];
  if (b.mode === 'all') pairs = base.jurors.filter((j) => j.active).flatMap((j) => base.participants.map((p) => ({ juror_id: j.id, participant_id: p.id })));
  else if (b.mode === 'auto') {
    if (!b.k) throw bad('K_REQUIRED', 'Indiquez le nombre de jurés par participant.');
    pairs = autoPairs(base.jurors, base.participants, b.k, base.locked);
  } else {
    const J = new Set(base.jurors.map((j) => j.id)), P = new Set(base.participants.map((p) => p.id));
    pairs = (b.pairs ?? []).filter((p) => J.has(p.juror_id) && P.has(p.participant_id));
    // une évaluation reçue ne peut pas être « dé-répartie »
    for (const l of base.locked) if (!pairs.some((p) => p.juror_id === l.juror_id && p.participant_id === l.participant_id)) pairs.push(l);
  }
  const uniq = [...new Map(pairs.map((p) => [`${p.juror_id}:${p.participant_id}`, p])).values()];
  return { base, pairs: uniq };
}
/** Aperçu (rien n'est enregistré) : récapitulatif avant validation. */
adminRouter.post('/contests/:id/distribution/preview', async (req, res) => {
  const c = await contestFor(req, req.params.id);
  const b = DistBody.parse(req.body);
  const { base, pairs } = await computeDistribution(c, b);
  res.json({ mode: b.mode, k: b.k ?? null, pairs, summary: summarize(base.jurors, base.participants, pairs) });
});
adminRouter.put('/contests/:id/distribution', async (req, res) => {
  const c = await contestFor(req, req.params.id);
  assertNotClosed(c);
  const b = DistBody.parse(req.body);
  const { base, pairs } = await computeDistribution(c, b);
  await tx(async (cl) => {
    await cl.query(`UPDATE contests SET distribution_mode=$2, jurors_per_participant=$3 WHERE id=$1`, [c.id, b.mode, b.mode === 'auto' ? b.k : null]);
    await cl.query(`DELETE FROM juror_participants WHERE contest_id=$1`, [c.id]);
    if (b.mode !== 'all')
      for (const p of pairs) await cl.query(`INSERT INTO juror_participants(contest_id,juror_id,participant_id) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`, [c.id, p.juror_id, p.participant_id]);
  });
  await act(req, 'distribution.saved', { contestId: c.id, orgId: c.org_id, details: { mode: b.mode, k: b.k, pairs: pairs.length } });
  res.json({ ok: true, summary: summarize(base.jurors, base.participants, pairs) });
});

// ---------- F. suivi des évaluations ----------
export async function contestEvaluations(contestId: number) {
  return q(
    `SELECT e.id, e.total, e.max_total, e.status, e.version, e.receipt, e.validated_at, e.received_at,
            p.id AS participant_id, p.code, p.full_name, p.order_no, j.id AS juror_id, j.display_name AS juror_name,
            (SELECT json_object_agg(s.criterion_id, s.score) FROM evaluation_scores s WHERE s.evaluation_id=e.id) AS scores
       FROM evaluations e JOIN participants p ON p.id=e.participant_id JOIN jurors j ON j.id=e.juror_id
      WHERE e.contest_id=$1 ORDER BY e.received_at DESC`, [contestId]);
}

/** H. Suivi en temps réel : présence des jurés, avancement, participants évalués / en attente. */
adminRouter.get('/contests/:id/tracking', async (req, res) => {
  const c = await contestFor(req, req.params.id);
  const jurors = await jurorProgress(c.id);
  const participants = await q(
    `SELECT p.id, p.code, p.full_name, p.order_no,
            (SELECT count(*) FROM expected_pairs($1) x WHERE x.participant_id=p.id)::int AS expected,
            (SELECT count(*) FROM evaluations e WHERE e.participant_id=p.id AND e.status='validated')::int AS done,
            coalesce((SELECT json_agg(j.display_name ORDER BY j.display_name) FROM expected_pairs($1) x JOIN jurors j ON j.id=x.juror_id
               WHERE x.participant_id=p.id AND NOT EXISTS (SELECT 1 FROM evaluations e WHERE e.juror_id=x.juror_id AND e.participant_id=p.id AND e.status='validated')), '[]') AS waiting_for
       FROM participants p WHERE p.contest_id=$1 AND p.active ORDER BY p.order_no, p.id`, [c.id]);
  const progress = await contestProgress(c.id);
  res.json({
    contest: { id: c.id, name: c.name, status: c.status, display_mode: c.display_mode },
    summary: {
      jurors: jurors.length,
      connected: jurors.filter((j) => j.connected).length,
      started: jurors.filter((j) => j.validated + j.drafts + j.reopened > 0 || j.last_login_at).length,
      finished: jurors.filter((j) => j.finished_at || (j.total > 0 && j.validated >= j.total)).length,
      participants: participants.length,
      participants_done: participants.filter((p) => p.expected > 0 && p.done >= p.expected).length,
      ...progress,
    },
    jurors, participants,
  });
});

adminRouter.get('/contests/:id/evaluations', async (req, res) => {
  const c = await contestFor(req, req.params.id);
  res.json({ criteria: await loadCriteria(c.id), evaluations: await contestEvaluations(c.id), jurors: await jurorProgress(c.id) });
});

/** Modification exceptionnelle : réouverture par un administrateur, avec justification et historique. */
adminRouter.post('/evaluations/:eid/reopen', async (req, res) => {
  const { reason } = z.object({ reason: z.string().trim().min(5, 'Justification obligatoire (5 caractères minimum).') }).parse(req.body);
  const ev = await one(`SELECT * FROM evaluations WHERE id=$1`, [Number(req.params.eid)]);
  if (!ev) throw notFound();
  const c = await contestFor(req, ev.contest_id);
  if (c.status !== 'ongoing') throw conflict('CONTEST_NOT_OPEN', 'Le concours doit être en cours pour rouvrir une évaluation.');
  if (ev.status !== 'validated') throw conflict('ALREADY_REOPENED', 'Évaluation déjà rouverte.');
  await tx(async (cl) => {
    const scores = await q(`SELECT criterion_id, score FROM evaluation_scores WHERE evaluation_id=$1`, [ev.id], cl);
    await cl.query(
      `INSERT INTO evaluation_history(evaluation_id,version,scores,total,validated_at,reopened_by,reason) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [ev.id, ev.version, JSON.stringify(Object.fromEntries(scores.map((s) => [s.criterion_id, s.score]))), ev.total, ev.validated_at, req.admin!.sub, reason]);
    await cl.query(`UPDATE evaluations SET status='reopened' WHERE id=$1`, [ev.id]);
    await cl.query(`UPDATE assignments SET finished_at=NULL WHERE juror_id=$1 AND contest_id=$2`, [ev.juror_id, ev.contest_id]);
  });
  await act(req, 'evaluation.reopened', { contestId: c.id, orgId: c.org_id, details: { evaluationId: ev.id, version: ev.version, reason } });
  await notify(c.org_id, { kind: 'evaluation_reopened', contestId: c.id, title: `Évaluation rouverte — ${c.name}`, body: `Motif : ${reason}`, link: `/admin/concours/${c.id}/evaluations` });
  publish(c.org_id, 'evaluation_reopened', { contestId: c.id, evaluationId: ev.id });
  res.json({ ok: true });
});

adminRouter.get('/evaluations/:eid/history', async (req, res) => {
  const ev = await one(`SELECT * FROM evaluations WHERE id=$1`, [Number(req.params.eid)]);
  if (!ev) throw notFound();
  await contestFor(req, ev.contest_id);
  res.json(await q(`SELECT h.*, a.display_name AS reopened_by_name FROM evaluation_history h LEFT JOIN admins a ON a.id=h.reopened_by WHERE evaluation_id=$1 ORDER BY version`, [ev.id]));
});

// ---------- G. résultats ----------
adminRouter.get('/contests/:id/results', async (req, res) => {
  const c = await contestFor(req, req.params.id);
  const ranking = await computeRanking(c.id);
  const jurors = await jurorProgress(c.id);
  const matrix = await q(`SELECT participant_id, juror_id, total, status FROM evaluations WHERE contest_id=$1`, [c.id]);
  res.json({
    contest: { id: c.id, name: c.name, status: c.status, results_published: c.results_published, final_ranking_at: c.final_ranking_at },
    provisional: ranking,
    final: c.final_ranking,
    jurors,
    matrix,
    rules: { tiebreak_criteria: c.tiebreak_criteria, final_requires_complete: c.final_requires_complete },
    criteria: await loadCriteria(c.id),
    canFinalize: c.status === 'closed' && (ranking.missing === 0 || !c.final_requires_complete) && !c.final_ranking && ranking.rows.length > 0,
  });
});

adminRouter.post('/contests/:id/finalize', async (req, res) => {
  const c = await contestFor(req, req.params.id);
  if (c.status !== 'closed') throw conflict('NOT_CLOSED', "Le concours doit d'abord être clôturé.");
  if (c.final_ranking) throw conflict('FINALIZED', 'Le classement définitif est déjà établi.');
  const reopened = (await one(`SELECT count(*)::int n FROM evaluations WHERE contest_id=$1 AND status<>'validated'`, [c.id]))!.n;
  const r = await computeRanking(c.id);
  if (reopened > 0) throw conflict('INCOMPLETE', `${reopened} évaluation(s) rouverte(s) en attente de correction.`);
  if (r.missing > 0 && c.final_requires_complete) throw conflict('INCOMPLETE', `${r.missing} évaluation(s) attendue(s) manquante(s).`);
  await q(`UPDATE contests SET final_ranking=$2, final_ranking_at=now() WHERE id=$1`, [c.id, JSON.stringify(r.rows)]);
  await act(req, 'results.finalized', { contestId: c.id, orgId: c.org_id, details: { ties: r.ties, missing: r.missing, tiebreak: r.tiebreak } });
  res.json({ ok: true });
});

adminRouter.post('/contests/:id/publish', async (req, res) => {
  const c = await contestFor(req, req.params.id);
  const { published } = z.object({ published: z.boolean() }).parse(req.body);
  if (published && !c.final_ranking) throw conflict('NOT_FINAL', "Établissez d'abord le classement définitif.");
  await q(`UPDATE contests SET results_published=$2 WHERE id=$1`, [c.id, published]);
  await act(req, published ? 'results.published' : 'results.unpublished', { contestId: c.id, orgId: c.org_id });
  res.json({ ok: true });
});

// ---------- historique des actions ----------
adminRouter.get('/audit', async (req, res) => {
  const contestId = req.query.contestId ? Number(req.query.contestId) : null;
  if (contestId) await contestFor(req, contestId);
  res.json(await q(
    `SELECT l.*, c.name AS contest_name FROM audit_log l LEFT JOIN contests c ON c.id=l.contest_id
      WHERE ($1::int IS NULL OR l.org_id=$1) AND ($2::int IS NULL OR l.contest_id=$2)
      ORDER BY l.id DESC LIMIT 500`, [orgOf(req), contestId]));
});

adminRouter.use('/contests/:id/export', exportRouter);
