import { q, one } from '../db.js';
import { publish } from './realtime.js';

type Kind = 'password_request' | 'juror_finished' | 'contest_complete' | 'evaluation_reopened';
const SETTING: Partial<Record<Kind, string>> = {
  password_request: 'notify_password_requests',
  juror_finished: 'notify_juror_finished',
  contest_complete: 'notify_contest_complete',
};

/** Notification administrateur (cloche) : enregistrée en base et poussée en temps réel à l'organisation. */
export async function notify(orgId: number | null, n: { kind: Kind; title: string; body?: string; link?: string; contestId?: number }) {
  const col = SETTING[n.kind];
  if (col) {
    const s = await one(`SELECT ${col} AS on FROM settings WHERE id=1`);
    if (s && s.on === false) return;
  }
  const [row] = await q(
    `INSERT INTO notifications(org_id, contest_id, kind, title, body, link) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, created_at`,
    [orgId, n.contestId ?? null, n.kind, n.title, n.body ?? '', n.link ?? null]);
  publish(orgId, 'notification', { id: row.id, ...n });
}
