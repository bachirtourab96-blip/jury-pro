import { Router } from 'express';
import { q, one } from '../db.js';
import { config } from '../config.js';
import { CONTEST_PUBLIC_COLS, PUBLIC_FROM } from '../lib/views.js';
import { notFound } from '../lib/errors.js';

export const publicRouter = Router();

publicRouter.get('/info', async (_req, res) => {
  const s = await one(
    `SELECT platform_name, primary_color, accent_color, logo_url, default_lang, enabled_langs, default_theme, about_text FROM settings WHERE id=1`);
  res.json({ mode: config.mode, settings: s, secure: config.mode === 'production' });
});

/** Page d'accueil : concours visibles (en cours, à venir, terminés). Jamais les brouillons. */
publicRouter.get('/contests', async (_req, res) => {
  const rows = await q(
    `SELECT ${CONTEST_PUBLIC_COLS} FROM ${PUBLIC_FROM}
      WHERE c.visible AND c.status IN ('ongoing','upcoming','closed')
      ORDER BY CASE c.status WHEN 'ongoing' THEN 0 WHEN 'upcoming' THEN 1 ELSE 2 END,
               CASE WHEN c.status='closed' THEN NULL ELSE c.event_date END NULLS LAST, c.event_date DESC NULLS LAST, c.id`,
  );
  res.json(rows);
});

publicRouter.get('/contests/:id', async (req, res) => {
  const c = await one(
    `SELECT ${CONTEST_PUBLIC_COLS} FROM ${PUBLIC_FROM} WHERE c.id=$1 AND c.status <> 'draft'`,
    [Number(req.params.id)],
  );
  if (!c) throw notFound('Concours introuvable.');
  res.json(c);
});

/** Résultats publiés (classement définitif uniquement, sans aucune note individuelle de juré). */
publicRouter.get('/contests/:id/results', async (req, res) => {
  const c = await one(
    `SELECT ${CONTEST_PUBLIC_COLS}, c.display_mode, c.final_ranking, c.final_ranking_at
       FROM ${PUBLIC_FROM} WHERE c.id=$1 AND c.results_published AND c.final_ranking IS NOT NULL`,
    [Number(req.params.id)],
  );
  if (!c) throw notFound('Résultats non publiés.');
  const rows = (c.final_ranking as any[]).map((r) => ({
    rank: r.rank,
    code: r.code,
    name: c.display_mode === 'named' ? r.full_name : undefined,
    average: r.average,
    max_total: r.max_total,
    tie: r.tie,
  }));
  delete c.final_ranking;
  delete c.display_mode;
  res.json({ contest: c, rows });
});
