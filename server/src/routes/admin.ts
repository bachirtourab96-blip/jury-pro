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
import { computeRanking, loadCriteria } from '../lib/views.js';
import { parseParticipantFile } from '../lib/importer.js';
import { exportRouter } from './exports.js';

export const adminRouter = Router();

const loginLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: config.mode === 'test' ? 1000 : 20,
  message: { code: 'TOO_MANY_ATTEMPTS', message: 'Trop de tentatives. Réessayez dans quelques minutes.' },
});

adminRouter.post('/login', loginLimiter, async (req, res) => {
  const { username, password } = z.object({ username: z.string().min(1), password: z.string().min(1) }).parse(req.body);
  const a = await one(`SELECT * FROM admins WHERE lower(username)=lower($1) AND active`, [username]);
  if (!a || !(await checkPassword(password, a.password_hash))) {
    await audit({ actorType: 'admin', actorName: username, action: 'admin.login_failed', ip: req.ip });
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'Identifiant ou mot de passe incorrect. Veuillez réessayer.');
  }
  await audit({ actorType: 'admin', actorId: a.id, actorName: a.username, orgId: a.org_id, action: 'admin.login', ip: req.ip });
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
  const a = await one(`SELECT a.id, a.username, a.display_name, a.org_id, o.name AS org_name FROM admins a LEFT JOIN organizations o ON o.id=a.org_id WHERE a.id=$1`, [req.admin!.sub]);
  res.json({ ...a, mode: config.mode });
});

// ---------- A. tableau de bord ----------
adminRouter.get('/dashboard', async (req, res) => {
  const o = orgOf(req);
  const s = await one(
    `SELECT
       (SELECT count(*) FROM contests WHERE $1::int IS NULL OR org_id=$1)::int AS contests,
       (SELECT count(*) FROM contests WHERE status='ongoing' AND ($1::int IS NULL OR org_id=$1))::int AS ongoing,
       (SELECT count(*) FROM contests WHERE status IN ('upcoming','draft') AND ($1::int IS NULL OR org_id=$1))::int AS upcoming,
       (SELECT count(*) FROM contests WHERE status='closed' AND ($1::int IS NULL OR org_id=$1))::int AS closed,
       (SELECT count(*) FROM organizations WHERE $1::int IS NULL OR id=$1)::int AS organizations,
       (SELECT count(*) FROM jurors WHERE $1::int IS NULL OR org_id=$1)::int AS jurors,
       (SELECT count(*) FROM participants p JOIN contests c ON c.id=p.contest_id WHERE $1::int IS NULL OR c.org_id=$1)::int AS participants,
       (SELECT count(*) FROM evaluations e JOIN contests c ON c.id=e.contest_id WHERE e.status='validated' AND ($1::int IS NULL OR c.org_id=$1))::int AS evaluations`,
    [o],
  );
  const recent = await q(
    `SELECT e.id, e.total, e.max_total, e.received_at, c.name AS contest_name, c.id AS contest_id, p.code AS participant_code, j.display_name AS juror_name
       FROM evaluations e JOIN contests c ON c.id=e.contest_id JOIN participants p ON p.id=e.participant_id JOIN jurors j ON j.id=e.juror_id
      WHERE e.status='validated' AND ($1::int IS NULL OR c.org_id=$1) ORDER BY e.received_at DESC LIMIT 10`,
    [o],
  );
  res.json({ stats: s, recent });
});

// ---------- organisations / administrateurs / identité visuelle ----------
adminRouter.get('/organizations', async (req, res) => {
  res.json(await q(`SELECT o.*, (SELECT count(*) FROM contests c WHERE c.org_id=o.id)::int AS contests FROM organizations o WHERE $1::int IS NULL OR id=$1 ORDER BY name`, [orgOf(req)]));
});
adminRouter.post('/organizations', requireSuperAdmin, async (req, res) => {
  const { name } = z.object({ name: z.string().trim().min(2).max(120) }).parse(req.body);
  const o = await one(`INSERT INTO organizations(name) VALUES ($1) RETURNING *`, [name]).catch((e) => {
    if (e.code === '23505') throw conflict('DUPLICATE', 'Cette organisation existe déjà.');
    throw e;
  });
  await act(req, 'organization.created', { orgId: o.id, details: { name } });
  res.status(201).json(o);
});
adminRouter.get('/admins', requireSuperAdmin, async (_req, res) => {
  res.json(await q(`SELECT a.id, a.username, a.display_name, a.org_id, a.active, o.name org_name FROM admins a LEFT JOIN organizations o ON o.id=a.org_id ORDER BY a.id`));
});
adminRouter.post('/admins', requireSuperAdmin, async (req, res) => {
  const b = z.object({ username: z.string().trim().min(3), display_name: z.string().trim().min(1), password: z.string().min(8), org_id: z.number().int().nullable() }).parse(req.body);
  const a = await one(`INSERT INTO admins(username,display_name,password_hash,org_id) VALUES ($1,$2,$3,$4) RETURNING id, username, display_name, org_id`,
    [b.username, b.display_name, await hashPassword(b.password), b.org_id]).catch((e) => {
    if (e.code === '23505') throw conflict('DUPLICATE', "Ce nom d'utilisateur existe déjà.");
    throw e;
  });
  await act(req, 'admin.created', { details: { username: b.username, org_id: b.org_id } });
  res.status(201).json(a);
});
adminRouter.get('/settings', async (_req, res) => res.json(await one(`SELECT * FROM settings WHERE id=1`)));
adminRouter.put('/settings', requireSuperAdmin, async (req, res) => {
  const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
  const b = z.object({ platform_name: z.string().trim().min(1).max(60), primary_color: color, accent_color: color, logo_url: z.string().nullable().optional() }).parse(req.body);
  const s = await one(`UPDATE settings SET platform_name=$1, primary_color=$2, accent_color=$3, logo_url=$4 WHERE id=1 RETURNING *`,
    [b.platform_name, b.primary_color, b.accent_color, b.logo_url ?? null]);
  await act(req, 'settings.updated', { details: b });
  res.json(s);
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

// ---------- B. concours ----------
const ContestBody = z.object({
  org_id: z.number().int().nullable().optional(),
  name: z.string().trim().min(2).max(150),
  code_prefix: z.string().trim().regex(/^[A-Za-z0-9]{1,6}$/, 'Préfixe : 1 à 6 caractères alphanumériques').transform((s) => s.toUpperCase()).default('P'),
  description: z.string().max(5000).default(''),
  organizer: z.string().max(150).default(''),
  category: z.string().max(100).default(''),
  event_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  location: z.string().max(200).default(''),
  status: z.enum(['draft', 'upcoming', 'ongoing', 'closed']).default('draft'),
  visible: z.boolean().default(true),
  logo_url: z.string().max(500).nullable().optional(),
  poster_url: z.string().max(500).nullable().optional(),
  display_mode: z.enum(['anonymous', 'named']).default('anonymous'),
  show_photos: z.boolean().default(false),
  allow_decimals: z.boolean().default(false),
  max_jurors: z.number().int().positive().nullable().optional(),
});

adminRouter.get('/contests', async (req, res) => {
  res.json(await q(
    `SELECT c.*, o.name AS org_name,
       (SELECT count(*) FROM participants p WHERE p.contest_id=c.id)::int AS participants,
       (SELECT count(*) FROM assignments a WHERE a.contest_id=c.id)::int AS jurors,
       (SELECT count(*) FROM criteria k WHERE k.contest_id=c.id)::int AS criteria,
       (SELECT count(*) FROM evaluations e WHERE e.contest_id=c.id AND e.status='validated')::int AS evaluations
     FROM contests c JOIN organizations o ON o.id=c.org_id
     WHERE $1::int IS NULL OR c.org_id=$1 ORDER BY c.created_at DESC`, [orgOf(req)]));
});

adminRouter.post('/contests', async (req, res) => {
  const b = ContestBody.parse(req.body);
  const orgId = resolveOrg(req, b.org_id);
  if (b.status === 'ongoing' || b.status === 'closed') throw bad('INVALID_STATUS', 'Un nouveau concours doit être en brouillon ou à venir.');
  const c = await one(
    `INSERT INTO contests(org_id,name,code_prefix,description,organizer,category,event_date,location,status,visible,logo_url,poster_url,display_mode,show_photos,allow_decimals,max_jurors)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING *`,
    [orgId, b.name, b.code_prefix, b.description, b.organizer, b.category, b.event_date ?? null, b.location, b.status, b.visible,
     b.logo_url ?? null, b.poster_url ?? null, b.display_mode, b.show_photos, b.allow_decimals, b.max_jurors ?? null],
  );
  await act(req, 'contest.created', { contestId: c.id, orgId, details: { name: c.name } });
  res.status(201).json(c);
});

adminRouter.get('/contests/:id', async (req, res) => {
  const c = await contestFor(req, req.params.id);
  const n = await evalCount(c.id);
  res.json({ ...c, evaluation_count: n, locks: locksFor(c, n) });
});

function locksFor(c: any, evals: number) {
  const started = c.status === 'ongoing' || c.status === 'closed' || evals > 0;
  return {
    display_mode: started,       // mode anonyme/nominatif verrouillé dès le début des évaluations
    criteria: evals > 0,         // grille figée dès la première évaluation reçue
    participants_delete: started,
    allow_decimals: evals > 0,
  };
}

adminRouter.put('/contests/:id', async (req, res) => {
  const c = await contestFor(req, req.params.id);
  const b = ContestBody.parse(req.body);
  const n = await evalCount(c.id);
  const locks = locksFor(c, n);
  if (locks.display_mode && (b.display_mode !== c.display_mode || b.show_photos !== c.show_photos))
    throw conflict('MODE_LOCKED', "Le mode d'affichage est verrouillé : les évaluations ont commencé.");
  if (locks.allow_decimals && b.allow_decimals !== c.allow_decimals)
    throw conflict('LOCKED', 'Le type de notes est verrouillé : des évaluations ont été reçues.');
  if (b.max_jurors) {
    const cnt = (await one(`SELECT count(*)::int n FROM assignments WHERE contest_id=$1`, [c.id]))!.n;
    if (cnt > b.max_jurors) throw bad('TOO_MANY_JURORS', `${cnt} jurés sont déjà affectés.`);
  }
  if (c.status !== b.status) await checkTransition(c, b.status);
  const u = await one(
    `UPDATE contests SET name=$2, code_prefix=$3, description=$4, organizer=$5, category=$6, event_date=$7, location=$8, status=$9, visible=$10,
       logo_url=$11, poster_url=$12, display_mode=$13, show_photos=$14, allow_decimals=$15, max_jurors=$16,
       closed_at = CASE WHEN $9='closed' AND status<>'closed' THEN now() WHEN $9<>'closed' THEN NULL ELSE closed_at END
     WHERE id=$1 RETURNING *`,
    [c.id, b.name, b.code_prefix, b.description, b.organizer, b.category, b.event_date ?? null, b.location, b.status, b.visible,
     b.logo_url ?? null, b.poster_url ?? null, b.display_mode, b.show_photos, b.allow_decimals, b.max_jurors ?? null],
  );
  await act(req, c.status !== b.status ? `contest.status.${b.status}` : 'contest.updated', { contestId: c.id, orgId: c.org_id, details: { from: c.status, to: b.status } });
  if (c.status !== b.status) publish(c.org_id, 'contest_status', { contestId: c.id, status: b.status });
  res.json(u);
});

async function checkTransition(c: any, to: string) {
  if (to === 'ongoing') {
    const k = (await one(`SELECT count(*)::int n FROM criteria WHERE contest_id=$1`, [c.id]))!.n;
    const p = (await one(`SELECT count(*)::int n FROM participants WHERE contest_id=$1`, [c.id]))!.n;
    const j = (await one(`SELECT count(*)::int n FROM assignments WHERE contest_id=$1`, [c.id]))!.n;
    if (!k || !p || !j) throw bad('NOT_READY', 'Pour ouvrir les évaluations, il faut au moins un critère, un participant et un juré.');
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
  const items = z.array(CriterionBody).max(50).parse(req.body);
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
  const items = z.array(CriterionBody).parse((t.criteria as any[]).map(({ id, ...r }) => r));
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
});

const pad = (n: number) => String(n).padStart(3, '0');

adminRouter.get('/contests/:id/participants', async (req, res) => {
  const c = await contestFor(req, req.params.id);
  res.json(await q(
    `SELECT p.*, (SELECT count(*) FROM evaluations e WHERE e.participant_id=p.id AND e.status='validated')::int AS evaluations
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
  const p = await one(`UPDATE participants SET full_name=$3, photo_url=$4, order_no=$5, notes=$6, code=$7 WHERE id=$1 AND contest_id=$2 RETURNING *`,
    [cur.id, c.id, b.full_name, b.photo_url ?? null, b.order_no ?? cur.order_no, b.notes, b.code || cur.code]).catch((e) => {
    if (e.code === '23505') throw conflict('DUPLICATE', 'Ce numéro est déjà utilisé.');
    throw e;
  });
  await act(req, 'participant.updated', { contestId: c.id, orgId: c.org_id, details: { code: p.code } });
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

// ---------- C. jurés ----------
const JurorBody = z.object({
  org_id: z.number().int().nullable().optional(),
  username: z.string().trim().regex(/^[A-Za-z0-9._-]{3,50}$/, "Nom d'utilisateur : 3 à 50 caractères (lettres, chiffres, . _ -)"),
  display_name: z.string().trim().min(1).max(120),
  email: z.string().max(200).default(''),
  phone: z.string().max(50).default(''),
  password: z.string().min(6, 'Mot de passe : 6 caractères minimum').max(200).optional(),
  active: z.boolean().default(true),
  contestIds: z.array(z.number().int()).default([]),
});

adminRouter.get('/jurors', async (req, res) => {
  res.json(await q(
    `SELECT j.id, j.org_id, j.username, j.display_name, j.email, j.phone, j.active, j.created_at, o.name AS org_name,
       coalesce(json_agg(json_build_object('contest_id', c.id, 'name', c.name, 'finished_at', a.finished_at,
         'validated', (SELECT count(*) FROM evaluations e WHERE e.juror_id=j.id AND e.contest_id=c.id AND e.status='validated'),
         'total', (SELECT count(*) FROM participants p WHERE p.contest_id=c.id)) ORDER BY c.id) FILTER (WHERE c.id IS NOT NULL), '[]') AS assignments
     FROM jurors j JOIN organizations o ON o.id=j.org_id
     LEFT JOIN assignments a ON a.juror_id=j.id LEFT JOIN contests c ON c.id=a.contest_id
     WHERE $1::int IS NULL OR j.org_id=$1 GROUP BY j.id, o.name ORDER BY j.display_name`, [orgOf(req)]));
});

async function setAssignments(req: Request, juror: any, contestIds: number[], client: any) {
  const current = (await q(`SELECT contest_id FROM assignments WHERE juror_id=$1`, [juror.id], client)).map((r) => r.contest_id);
  const toAdd = contestIds.filter((id) => !current.includes(id));
  const toRemove = current.filter((id: number) => !contestIds.includes(id));
  for (const id of toAdd) {
    const c = await contestFor(req, id);
    // Un administrateur d'organisation ne voit que ses concours (contestFor) ; le super-administrateur peut
    // affecter un même compte juré à des concours de plusieurs organisations.
    if (c.status === 'closed') throw conflict('CONTEST_CLOSED', `« ${c.name} » est clôturé.`);
    if (c.max_jurors) {
      const n = (await one(`SELECT count(*)::int n FROM assignments WHERE contest_id=$1`, [id], client))!.n;
      if (n >= c.max_jurors) throw conflict('MAX_JURORS', `« ${c.name} » : nombre maximal de jurés atteint (${c.max_jurors}).`);
    }
    await client.query(`INSERT INTO assignments(juror_id,contest_id) VALUES ($1,$2)`, [juror.id, id]);
  }
  for (const id of toRemove) {
    const n = (await one(`SELECT count(*)::int n FROM evaluations WHERE juror_id=$1 AND contest_id=$2`, [juror.id, id], client))!.n;
    if (n > 0) throw conflict('HAS_EVALUATIONS', 'Impossible de retirer un juré ayant déjà transmis des évaluations pour ce concours.');
    await client.query(`DELETE FROM assignments WHERE juror_id=$1 AND contest_id=$2`, [juror.id, id]);
    await client.query(`DELETE FROM drafts WHERE juror_id=$1 AND contest_id=$2`, [juror.id, id]);
  }
  return { toAdd, toRemove };
}

adminRouter.post('/jurors', async (req, res) => {
  const b = JurorBody.parse(req.body);
  if (!b.password) throw bad('PASSWORD_REQUIRED', 'Mot de passe initial obligatoire.');
  const orgId = resolveOrg(req, b.org_id);
  const j = await tx(async (cl) => {
    const j = await one(
      `INSERT INTO jurors(org_id,username,display_name,email,phone,password_hash,active) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [orgId, b.username, b.display_name, b.email, b.phone, await hashPassword(b.password!), b.active], cl,
    ).catch((e) => {
      if (e.code === '23505') throw conflict('DUPLICATE', "Ce nom d'utilisateur existe déjà.");
      throw e;
    });
    await setAssignments(req, j, b.contestIds, cl);
    return j;
  });
  await act(req, 'juror.created', { orgId, details: { username: j.username, contests: b.contestIds } });
  res.status(201).json({ id: j.id, username: j.username, display_name: j.display_name });
});

adminRouter.put('/jurors/:jid', async (req, res) => {
  const j = await jurorFor(req, req.params.jid);
  const b = JurorBody.omit({ password: true }).parse(req.body);
  const changes = await tx(async (cl) => {
    await cl.query(`UPDATE jurors SET username=$2, display_name=$3, email=$4, phone=$5, active=$6 WHERE id=$1`,
      [j.id, b.username, b.display_name, b.email, b.phone, b.active]).catch((e) => {
      if (e.code === '23505') throw conflict('DUPLICATE', "Ce nom d'utilisateur existe déjà.");
      throw e;
    });
    return setAssignments(req, j, b.contestIds, cl);
  });
  await act(req, b.active === j.active ? 'juror.updated' : b.active ? 'juror.enabled' : 'juror.disabled', { orgId: j.org_id, details: { username: b.username, ...changes } });
  res.json({ ok: true });
});

adminRouter.post('/jurors/:jid/reset-password', async (req, res) => {
  const j = await jurorFor(req, req.params.jid);
  const { password } = z.object({ password: z.string().min(6, 'Mot de passe : 6 caractères minimum') }).parse(req.body);
  await q(`UPDATE jurors SET password_hash=$2 WHERE id=$1`, [j.id, await hashPassword(password)]);
  await act(req, 'juror.password_reset', { orgId: j.org_id, details: { username: j.username } });
  res.json({ ok: true });
});

adminRouter.get('/jurors/:jid/evaluations', async (req, res) => {
  const j = await jurorFor(req, req.params.jid);
  res.json(await q(
    `SELECT e.id, e.total, e.max_total, e.status, e.version, e.validated_at, e.received_at, e.receipt,
            c.id AS contest_id, c.name AS contest_name, p.code, p.full_name
       FROM evaluations e JOIN contests c ON c.id=e.contest_id JOIN participants p ON p.id=e.participant_id
      WHERE e.juror_id=$1 ORDER BY e.received_at DESC`, [j.id]));
});

adminRouter.get('/contests/:id/jurors', async (req, res) => {
  const c = await contestFor(req, req.params.id);
  res.json(await jurorProgress(c.id));
});

export async function jurorProgress(contestId: number) {
  return q(
    `SELECT j.id, j.username, j.display_name, j.active, a.assigned_at, a.finished_at,
            (SELECT count(*) FROM evaluations e WHERE e.juror_id=j.id AND e.contest_id=$1 AND e.status='validated')::int AS validated,
            (SELECT count(*) FROM participants p WHERE p.contest_id=$1)::int AS total,
            (SELECT max(received_at) FROM evaluations e WHERE e.juror_id=j.id AND e.contest_id=$1) AS last_at
       FROM assignments a JOIN jurors j ON j.id=a.juror_id WHERE a.contest_id=$1 ORDER BY j.display_name`, [contestId]);
}

// ---------- F. suivi des évaluations ----------
export async function contestEvaluations(contestId: number) {
  return q(
    `SELECT e.id, e.total, e.max_total, e.status, e.version, e.receipt, e.validated_at, e.received_at,
            p.id AS participant_id, p.code, p.full_name, p.order_no, j.id AS juror_id, j.display_name AS juror_name,
            (SELECT json_object_agg(s.criterion_id, s.score) FROM evaluation_scores s WHERE s.evaluation_id=e.id) AS scores
       FROM evaluations e JOIN participants p ON p.id=e.participant_id JOIN jurors j ON j.id=e.juror_id
      WHERE e.contest_id=$1 ORDER BY e.received_at DESC`, [contestId]);
}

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
    canFinalize: c.status === 'closed' && ranking.missing === 0 && !c.final_ranking && ranking.rows.length > 0,
  });
});

adminRouter.post('/contests/:id/finalize', async (req, res) => {
  const c = await contestFor(req, req.params.id);
  if (c.status !== 'closed') throw conflict('NOT_CLOSED', "Le concours doit d'abord être clôturé.");
  if (c.final_ranking) throw conflict('FINALIZED', 'Le classement définitif est déjà établi.');
  const reopened = (await one(`SELECT count(*)::int n FROM evaluations WHERE contest_id=$1 AND status<>'validated'`, [c.id]))!.n;
  const r = await computeRanking(c.id);
  if (r.missing > 0 || reopened > 0) throw conflict('INCOMPLETE', `${r.missing + reopened} évaluation(s) attendue(s) manquante(s).`);
  await q(`UPDATE contests SET final_ranking=$2, final_ranking_at=now() WHERE id=$1`, [c.id, JSON.stringify(r.rows)]);
  await act(req, 'results.finalized', { contestId: c.id, orgId: c.org_id, details: { ties: r.ties } });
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
