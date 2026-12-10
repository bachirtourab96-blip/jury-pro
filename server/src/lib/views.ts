import { q, one, Q, pool } from '../db.js';
import type { Criterion } from './scoring.js';

export const CONTEST_PUBLIC_COLS = `c.id, c.name, c.organizer, c.category, c.event_date, c.end_date, c.location, c.status, c.logo_url, c.poster_url, c.description, c.results_published, o.name AS org_name, o.logo_url AS org_logo_url`;
/** Concours publiquement visible : jamais un brouillon, ni celui d'une organisation désactivée. */
export const PUBLIC_FROM = `contests c JOIN organizations o ON o.id=c.org_id AND o.active`;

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

/** Progression globale d'un concours, fondée sur les paires attendues. */
export async function contestProgress(contestId: number, client: Q = pool) {
  const r = await one(
    `SELECT count(*)::int AS expected,
            count(e.id) FILTER (WHERE e.status='validated')::int AS done
       FROM expected_pairs($1) x
       LEFT JOIN evaluations e ON e.juror_id=x.juror_id AND e.participant_id=x.participant_id`,
    [contestId], client);
  return { expected: r.expected as number, done: r.done as number, pending: (r.expected - r.done) as number,
           percent: r.expected ? Math.round((r.done / r.expected) * 100) : 0 };
}

/** Le participant fait-il partie de ceux que CE juré doit évaluer ? (contrôle serveur) */
export async function jurorMayEvaluate(contestId: number, jurorId: number, participantId: number, client: Q = pool) {
  return !!(await one(`SELECT 1 FROM expected_pairs($1) WHERE juror_id=$2 AND participant_id=$3`, [contestId, jurorId, participantId], client));
}

/**
 * Classement : moyenne des totaux validés par participant.
 * Égalités : moyenne arrondie à 3 décimales. Départage UNIQUEMENT selon les critères choisis par
 * l'administrateur (tiebreak_criteria, dans l'ordre) ; sans règle, les ex æquo restent ex æquo.
 */
export async function computeRanking(contestId: number) {
  const contest = await one(`SELECT tiebreak_criteria FROM contests WHERE id=$1`, [contestId]);
  const tb: number[] = contest?.tiebreak_criteria ?? [];
  const rows = await q(
    `WITH x AS (SELECT * FROM expected_pairs($1))
     SELECT p.id, p.code, p.full_name, p.order_no,
            (SELECT count(*) FROM x WHERE x.participant_id=p.id)::int AS expected,
            count(e.id) FILTER (WHERE e.status='validated')::int AS eval_count,
            avg(e.total) FILTER (WHERE e.status='validated') AS average,
            max(e.max_total) AS max_total
       FROM participants p
       LEFT JOIN evaluations e ON e.participant_id=p.id
      WHERE p.contest_id=$1 AND p.active
      GROUP BY p.id`,
    [contestId],
  );
  const critAvg = new Map<string, number>();
  if (tb.length) {
    const cs = await q(
      `SELECT e.participant_id, s.criterion_id, avg(s.score * k.weight) AS a
         FROM evaluations e JOIN evaluation_scores s ON s.evaluation_id=e.id JOIN criteria k ON k.id=s.criterion_id
        WHERE e.contest_id=$1 AND e.status='validated' AND s.criterion_id = ANY($2::int[])
        GROUP BY e.participant_id, s.criterion_id`, [contestId, tb]);
    cs.forEach((r) => critAvg.set(`${r.participant_id}:${r.criterion_id}`, Math.round(Number(r.a) * 1000) / 1000));
  }
  const r3 = (v: any) => (v === null || v === undefined ? null : Math.round(Number(v) * 1000) / 1000);
  const key = (r: any) => [r3(r.average) ?? -1, ...tb.map((c) => critAvg.get(`${r.id}:${c}`) ?? -1)];
  const cmp = (a: any, b: any) => {
    const ka = key(a), kb = key(b);
    for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return kb[i] - ka[i];
    return 0;
  };
  rows.sort((a, b) => cmp(a, b) || a.order_no - b.order_no);
  let rank = 0;
  const out = rows.map((r: any, i: number) => {
    const avg = r3(r.average);
    if (avg === null) rank = 0;
    else if (i === 0 || cmp(rows[i - 1], r) !== 0) rank = i + 1;
    return {
      participant_id: r.id, code: r.code, full_name: r.full_name, order_no: r.order_no,
      eval_count: r.eval_count, expected: r.expected,
      complete: r.expected > 0 && r.eval_count >= r.expected,
      average: avg, max_total: r.max_total,
      tiebreak: tb.length ? tb.map((c) => critAvg.get(`${r.id}:${c}`) ?? null) : undefined,
      rank: avg === null ? null : rank, tie: false,
      // départage appliqué : même moyenne qu'un voisin mais rang différent
      decided_by_tiebreak: false,
    };
  });
  const byRank = new Map<number, number>();
  out.forEach((r) => r.rank && byRank.set(r.rank, (byRank.get(r.rank) ?? 0) + 1));
  out.forEach((r, i) => {
    r.tie = !!r.rank && (byRank.get(r.rank) ?? 0) > 1;
    const nb = [out[i - 1], out[i + 1]].filter(Boolean);
    r.decided_by_tiebreak = !!r.rank && !r.tie && nb.some((n) => n!.average === r.average && n!.rank !== r.rank);
  });
  const missing = out.reduce((s, r) => s + Math.max(0, r.expected - r.eval_count), 0);
  const expectedPer = out.length ? Math.max(...out.map((r) => r.expected)) : 0;
  return { expectedPerParticipant: expectedPer, missing, ties: out.filter((r) => r.tie).length, tiebreak: tb, rows: out };
}
