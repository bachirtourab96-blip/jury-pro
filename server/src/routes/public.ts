import { Router } from 'express';
import { q, one } from '../db.js';
import { config } from '../config.js';
import { CONTEST_PUBLIC_COLS } from '../lib/views.js';
import { notFound } from '../lib/errors.js';

export const publicRouter = Router();

publicRouter.get('/info', async (_req, res) => {
  const s = await one(`SELECT platform_name, primary_color, accent_color, logo_url FROM settings WHERE id=1`);
  res.json({ mode: config.mode, settings: s });
});

/** Page d'accueil : concours visibles, en cours ou prochainement ouverts. */
publicRouter.get('/contests', async (_req, res) => {
  const rows = await q(
    `SELECT ${CONTEST_PUBLIC_COLS} FROM contests
      WHERE visible AND status IN ('ongoing','upcoming')
      ORDER BY CASE status WHEN 'ongoing' THEN 0 ELSE 1 END, event_date NULLS LAST, id`,
  );
  res.json(rows);
});

publicRouter.get('/contests/:id', async (req, res) => {
  const c = await one(
    `SELECT ${CONTEST_PUBLIC_COLS} FROM contests WHERE id=$1 AND visible AND status <> 'draft'`,
    [Number(req.params.id)],
  );
  if (!c) throw notFound('Concours introuvable.');
  res.json(c);
});

/** Résultats publiés (classement définitif uniquement, sans aucune note individuelle de juré). */
publicRouter.get('/contests/:id/results', async (req, res) => {
  const c = await one(
    `SELECT ${CONTEST_PUBLIC_COLS}, display_mode, final_ranking, final_ranking_at
       FROM contests WHERE id=$1 AND results_published AND final_ranking IS NOT NULL`,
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
