import { Router } from 'express';
import crypto from 'node:crypto';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { q, one, tx } from '../db.js';
import { config } from '../config.js';
import { checkPassword, requireJury, signJury } from '../lib/auth.js';
import { HttpError, bad, conflict, forbidden, notFound } from '../lib/errors.js';
import { computeScores } from '../lib/scoring.js';
import { juryParticipantView, loadCriteria } from '../lib/views.js';
import { audit } from '../lib/audit.js';
import { publish } from '../lib/realtime.js';

export const juryRouter = Router();

const loginLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: config.mode === 'test' ? 1000 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { code: 'TOO_MANY_ATTEMPTS', message: 'Trop de tentatives. Réessayez dans quelques minutes.' },
});

const LoginBody = z.object({
  contestId: z.coerce.number().int().positive(),
  username: z.string().trim().min(1).max(100),
  password: z.string().min(1).max(200),
});

/**
 * ÉCRAN 2 — Identification. Ordre des contrôles :
 * 1. identifiants (message générique), 2. compte actif, 3. affectation au concours choisi, 4. statut du concours.
 */
juryRouter.post('/login', loginLimiter, async (req, res) => {
  const body = LoginBody.safeParse(req.body);
  if (!body.success) throw bad('INVALID_CREDENTIALS', 'Identifiant ou mot de passe incorrect. Veuillez réessayer.');
  const { contestId, username, password } = body.data;

  const contest = await one(`SELECT * FROM contests WHERE id=$1 AND status <> 'draft'`, [contestId]);
  if (!contest) throw notFound('Concours introuvable.');

  const juror = await one(`SELECT * FROM jurors WHERE lower(username)=lower($1)`, [username]);
  const ok = juror ? await checkPassword(password, juror.password_hash) : false;
  if (!juror || !ok) {
    await audit({ actorType: 'juror', actorName: username, contestId, action: 'jury.login_failed', ip: req.ip, orgId: contest.org_id });
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'Identifiant ou mot de passe incorrect. Veuillez réessayer.');
  }
  if (!juror.active) throw forbidden('ACCOUNT_DISABLED', "Ce compte est désactivé. Veuillez contacter l'administration.");

  const assignment = await one(`SELECT * FROM assignments WHERE juror_id=$1 AND contest_id=$2`, [juror.id, contestId]);
  if (!assignment) {
    await audit({ actorType: 'juror', actorId: juror.id, actorName: juror.username, contestId, orgId: contest.org_id, action: 'jury.login_not_assigned', ip: req.ip });
    throw forbidden('NOT_ASSIGNED', "Vous n'êtes pas autorisé à accéder à ce concours. Veuillez contacter l'administration.");
  }
  if (contest.status === 'upcoming')
    throw forbidden('CONTEST_NOT_STARTED', "Les évaluations de ce concours n'ont pas encore commencé.");
  if (contest.status === 'closed') throw forbidden('CONTEST_CLOSED', 'Ce concours est clôturé.');

  await audit({ actorType: 'juror', actorId: juror.id, actorName: juror.username, contestId, orgId: contest.org_id, action: 'jury.login', ip: req.ip });
  res.json({
    token: signJury({ sub: juror.id, contestId, name: juror.display_name }),
    juror: { id: juror.id, display_name: juror.display_name },
  });
});

juryRouter.use(requireJury);

async function ctx(req: any) {
  const contest = await one(`SELECT * FROM contests WHERE id=$1`, [req.jury.contestId]);
  if (!contest) throw notFound();
  const assignment = await one(`SELECT * FROM assignments WHERE juror_id=$1 AND contest_id=$2`, [req.jury.sub, contest.id]);
  return { contest, assignment, jurorId: req.jury.sub as number };
}

async function progress(jurorId: number, contestId: number) {
  const r = await one(
    `SELECT (SELECT count(*) FROM participants WHERE contest_id=$2)::int AS total,
            (SELECT count(*) FROM evaluations WHERE contest_id=$2 AND juror_id=$1 AND status='validated')::int AS validated`,
    [jurorId, contestId],
  );
  return { total: r.total, validated: r.validated, percent: r.total ? Math.round((r.validated / r.total) * 100) : 0 };
}

juryRouter.get('/session', async (req, res) => {
  const { contest, assignment, jurorId } = await ctx(req);
  res.json({
    juror: { id: jurorId, display_name: req.jury!.name },
    contest: {
      id: contest.id, name: contest.name, logo_url: contest.logo_url, organizer: contest.organizer,
      category: contest.category, status: contest.status, display_mode: contest.display_mode,
      allow_decimals: contest.allow_decimals,
    },
    finished_at: assignment.finished_at,
    progress: await progress(jurorId, contest.id),
  });
});

/** ÉCRAN 3 — Liste des participants avec le statut propre à CE juré uniquement. */
juryRouter.get('/participants', async (req, res) => {
  const { contest, jurorId } = await ctx(req);
  const rows = await q(
    `SELECT p.*, e.status AS eval_status, e.total, (d.participant_id IS NOT NULL) AS has_draft
       FROM participants p
       LEFT JOIN evaluations e ON e.participant_id=p.id AND e.juror_id=$2
       LEFT JOIN drafts d ON d.participant_id=p.id AND d.juror_id=$2
      WHERE p.contest_id=$1 ORDER BY p.order_no, p.id`,
    [contest.id, jurorId],
  );
  res.json(
    rows.map((p) => ({
      ...juryParticipantView(p, contest),
      status: p.eval_status === 'validated' ? 'validated' : p.has_draft || p.eval_status === 'reopened' ? 'in_progress' : 'todo',
      reopened: p.eval_status === 'reopened',
    })),
  );
});

async function participantOf(contestId: number, pid: number) {
  const p = await one(`SELECT * FROM participants WHERE id=$1 AND contest_id=$2`, [pid, contestId]);
  if (!p) throw notFound('Participant introuvable dans ce concours.');
  return p;
}

/** ÉCRAN 4 — Données de notation : grille du concours + brouillon + évaluation de CE juré. */
juryRouter.get('/participants/:id', async (req, res) => {
  const { contest, jurorId } = await ctx(req);
  const p = await participantOf(contest.id, Number(req.params.id));
  const criteria = await loadCriteria(contest.id);
  const draft = await one(`SELECT scores, updated_at FROM drafts WHERE juror_id=$1 AND participant_id=$2`, [jurorId, p.id]);
  const ev = await one(
    `SELECT id, total, max_total, status, version, receipt, validated_at, received_at FROM evaluations WHERE juror_id=$1 AND participant_id=$2`,
    [jurorId, p.id],
  );
  let scores: Record<string, number | null> | null = null;
  if (ev) {
    const s = await q(`SELECT criterion_id, score FROM evaluation_scores WHERE evaluation_id=$1`, [ev.id]);
    scores = Object.fromEntries(s.map((x) => [String(x.criterion_id), x.score]));
  }
  const order = await q(`SELECT id FROM participants WHERE contest_id=$1 ORDER BY order_no, id`, [contest.id]);
  const idx = order.findIndex((o) => o.id === p.id);
  res.json({
    participant: { ...juryParticipantView(p, contest), position: idx + 1, count: order.length },
    criteria,
    allow_decimals: contest.allow_decimals,
    draft: draft ?? null,
    evaluation: ev ? { ...ev, scores } : null,
  });
});

const DraftBody = z.object({ scores: z.record(z.string(), z.union([z.number(), z.null()])) });

/** Sauvegarde automatique du brouillon (statut « En cours »). */
juryRouter.put('/participants/:id/draft', async (req, res) => {
  const { contest, assignment, jurorId } = await ctx(req);
  if (contest.status !== 'ongoing') throw forbidden('CONTEST_NOT_OPEN', "Le concours n'est pas ouvert aux évaluations.");
  if (assignment.finished_at) throw forbidden('SESSION_FINISHED', 'Votre session est terminée.');
  const p = await participantOf(contest.id, Number(req.params.id));
  const ev = await one(`SELECT status FROM evaluations WHERE juror_id=$1 AND participant_id=$2`, [jurorId, p.id]);
  if (ev?.status === 'validated') throw conflict('LOCKED', 'Évaluation validée : modification impossible.');
  const body = DraftBody.parse(req.body);
  await q(
    `INSERT INTO drafts(juror_id,participant_id,contest_id,scores,updated_at) VALUES ($1,$2,$3,$4,now())
     ON CONFLICT (juror_id,participant_id) DO UPDATE SET scores=EXCLUDED.scores, updated_at=now()`,
    [jurorId, p.id, contest.id, body.scores],
  );
  res.json({ saved: true, at: new Date().toISOString() });
});

const EvalBody = z.object({
  participantId: z.number().int().positive(),
  clientUuid: z.string().uuid(),
  validatedAt: z.string().datetime({ offset: true }).optional(),
  scores: z.record(z.string(), z.union([z.number(), z.null()])),
});

function makeReceipt(evalId: number, version: number, total: number, at: Date) {
  const h = crypto.createHmac('sha256', config.jwtSecret).update(`${evalId}|${version}|${total}|${at.toISOString()}`).digest('hex');
  return `JP-${evalId}-${version}-${h.slice(0, 10).toUpperCase()}`;
}

/**
 * ÉCRAN 5 — Validation et transmission.
 * Idempotent par clientUuid (rejeu hors-ligne sans doublon), double validation impossible (UNIQUE juror+participant).
 */
juryRouter.post('/evaluations', async (req, res) => {
  const { contest, assignment, jurorId } = await ctx(req);
  const body = EvalBody.parse(req.body);

  // Rejeu d'une transmission déjà reçue (ex. synchronisation hors-ligne) → même accusé de réception.
  const replay = await one(`SELECT * FROM evaluations WHERE client_uuid=$1`, [body.clientUuid]);
  if (replay) {
    if (replay.juror_id !== jurorId) throw forbidden('FORBIDDEN', 'Transmission invalide.');
    return res.json({ evaluation: replay, replay: true });
  }
  if (contest.status !== 'ongoing') throw forbidden('CONTEST_NOT_OPEN', "Le concours n'est pas ouvert aux évaluations.");
  if (assignment.finished_at) throw forbidden('SESSION_FINISHED', 'Votre session est terminée.');
  const p = await participantOf(contest.id, body.participantId);
  const criteria = await loadCriteria(contest.id);
  if (!criteria.length) throw bad('NO_CRITERIA', "Aucune grille de notation n'est configurée pour ce concours.");
  const r = computeScores(criteria, body.scores, contest.allow_decimals);
  if (r.errors.length) throw bad('INVALID_SCORES', 'Notes invalides.', { errors: r.errors });

  const validatedAt = body.validatedAt ? new Date(body.validatedAt) : new Date();
  const evaluation = await tx(async (c) => {
    const existing = await one(`SELECT * FROM evaluations WHERE juror_id=$1 AND participant_id=$2 FOR UPDATE`, [jurorId, p.id], c);
    let ev: any;
    if (existing && existing.status === 'validated') {
      throw conflict('ALREADY_VALIDATED', 'Ce participant a déjà été évalué. Évaluation verrouillée.');
    } else if (existing) {
      // Ré-soumission après réouverture exceptionnelle autorisée par un administrateur
      ev = await one(
        `UPDATE evaluations SET total=$2, max_total=$3, status='validated', version=version+1, client_uuid=$4,
                validated_at=$5, received_at=now(), receipt='' WHERE id=$1 RETURNING *`,
        [existing.id, r.total, r.maxTotal, body.clientUuid, validatedAt],
        c,
      );
      await c.query(`DELETE FROM evaluation_scores WHERE evaluation_id=$1`, [ev.id]);
    } else {
      try {
        ev = await one(
          `INSERT INTO evaluations(contest_id,juror_id,participant_id,total,max_total,client_uuid,validated_at,receipt)
           VALUES ($1,$2,$3,$4,$5,$6,$7,'') RETURNING *`,
          [contest.id, jurorId, p.id, r.total, r.maxTotal, body.clientUuid, validatedAt],
          c,
        );
      } catch (e: any) {
        if (e.code === '23505') throw conflict('ALREADY_VALIDATED', 'Ce participant a déjà été évalué. Évaluation verrouillée.');
        throw e;
      }
    }
    for (const s of r.clean) {
      await c.query(`INSERT INTO evaluation_scores(evaluation_id,criterion_id,score) VALUES ($1,$2,$3)`, [ev.id, s.criterionId, s.score]);
    }
    const receipt = makeReceipt(ev.id, ev.version, r.total, ev.received_at);
    ev = await one(`UPDATE evaluations SET receipt=$2 WHERE id=$1 RETURNING *`, [ev.id, receipt], c);
    await c.query(`DELETE FROM drafts WHERE juror_id=$1 AND participant_id=$2`, [jurorId, p.id]);
    await audit(
      { actorType: 'juror', actorId: jurorId, actorName: req.jury!.name, orgId: contest.org_id, contestId: contest.id,
        action: 'evaluation.validated', details: { evaluationId: ev.id, participant: p.code, total: r.total, version: ev.version }, ip: req.ip },
      c,
    );
    return ev;
  });

  publish(contest.org_id, 'evaluation', {
    contestId: contest.id, evaluationId: evaluation.id, participantId: p.id, participantCode: p.code,
    jurorId, jurorName: req.jury!.name, total: evaluation.total, maxTotal: evaluation.max_total, receivedAt: evaluation.received_at,
  });
  res.status(201).json({ evaluation, replay: false });
});

/** ÉCRAN 6 — Fin de session : toutes les évaluations doivent être validées. */
juryRouter.post('/finish', async (req, res) => {
  const { contest, assignment, jurorId } = await ctx(req);
  if (assignment.finished_at) return res.json({ finished_at: assignment.finished_at, progress: await progress(jurorId, contest.id) });
  const pr = await progress(jurorId, contest.id);
  if (pr.total === 0 || pr.validated < pr.total)
    throw bad('INCOMPLETE', `Il reste ${pr.total - pr.validated} participant(s) à évaluer.`);
  const a = await one(
    `UPDATE assignments SET finished_at=now() WHERE juror_id=$1 AND contest_id=$2 RETURNING finished_at`,
    [jurorId, contest.id],
  );
  await audit({ actorType: 'juror', actorId: jurorId, actorName: req.jury!.name, orgId: contest.org_id, contestId: contest.id, action: 'jury.session_finished', ip: req.ip });
  publish(contest.org_id, 'juror_finished', { contestId: contest.id, jurorId, jurorName: req.jury!.name, finishedAt: a.finished_at });
  res.json({ finished_at: a.finished_at, progress: pr });
});
