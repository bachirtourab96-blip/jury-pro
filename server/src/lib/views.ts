import { q, one, Q, pool } from '../db.js';
import type { Criterion } from './scoring.js';

export const CONTEST_PUBLIC_COLS = `id, name, organizer, category, event_date, location, status, logo_url, poster_url, description`;

export async function loadCriteria(contestId: number, client: Q = pool): Promise<Criterion[] & any[]> {
  return q(
    `SELECT id, label, description, max_score, weight, score_type, required, position
       FROM criteria WHERE contest_id=$1 ORDER BY position, id`,
    [contestId],
    client,
  );
}

/** Participant tel que vu par un juré : jamais de nom en mode anonyme. */
export function juryParticipantView(p: any, contest: any) {
  const named = contest.display_mode === 'named';
  return {
    id: p.id,
    code: p.code,
    label: named && p.full_name ? p.full_name : `Participant ${p.code}`,
    name: named ? p.full_name : undefined,
    order_no: p.order_no,
    photo_url: contest.show_photos && named ? p.photo_url : undefined,
  };
}

export async function contestById(id: number) {
  return one(`SELECT * FROM contests WHERE id=$1`, [id]);
}

/**
 * Classement : moyenne des totaux validés par participant.
 * Égalités détectées sur la moyenne arrondie à 3 décimales.
 */
export async function computeRanking(contestId: number) {
  const jurors = await q<{ n: number }>(
    // Jurés attendus : affectés et actifs, ou ayant déjà transmis au moins une évaluation
    `SELECT count(*)::int AS n FROM assignments a JOIN jurors j ON j.id=a.juror_id
      WHERE a.contest_id=$1 AND (j.active OR EXISTS (SELECT 1 FROM evaluations e WHERE e.juror_id=j.id AND e.contest_id=$1))`,
    [contestId],
  );
  const expectedPer = jurors[0]?.n ?? 0;
  const rows = await q(
    `SELECT p.id, p.code, p.full_name, p.order_no,
            count(e.id) FILTER (WHERE e.status='validated')::int AS eval_count,
            avg(e.total) FILTER (WHERE e.status='validated') AS average,
            min(e.total) FILTER (WHERE e.status='validated') AS min_total,
            max(e.total) FILTER (WHERE e.status='validated') AS max_total_given,
            max(e.max_total) AS max_total
       FROM participants p
       LEFT JOIN evaluations e ON e.participant_id=p.id
      WHERE p.contest_id=$1
      GROUP BY p.id
      ORDER BY avg(e.total) FILTER (WHERE e.status='validated') DESC NULLS LAST, p.order_no`,
    [contestId],
  );
  let rank = 0;
  let prev: number | null = null;
  const out = rows.map((r: any, i: number) => {
    const avg = r.average === null ? null : Math.round(Number(r.average) * 1000) / 1000;
    if (avg === null) rank = 0;
    else if (avg !== prev) rank = i + 1;
    prev = avg;
    return {
      participant_id: r.id,
      code: r.code,
      full_name: r.full_name,
      order_no: r.order_no,
      eval_count: r.eval_count,
      expected: expectedPer,
      complete: expectedPer > 0 && r.eval_count >= expectedPer,
      average: avg,
      max_total: r.max_total,
      rank: avg === null ? null : rank,
      tie: false,
    };
  });
  const byRank = new Map<number, number>();
  out.forEach((r) => r.rank && byRank.set(r.rank, (byRank.get(r.rank) ?? 0) + 1));
  out.forEach((r) => (r.tie = !!r.rank && (byRank.get(r.rank) ?? 0) > 1));
  const missing = out.reduce((s, r) => s + Math.max(0, expectedPer - r.eval_count), 0);
  return { expectedPerParticipant: expectedPer, missing, ties: out.filter((r) => r.tie).length, rows: out };
}
