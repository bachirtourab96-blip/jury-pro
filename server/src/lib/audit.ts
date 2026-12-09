import { pool, Q } from '../db.js';

export async function audit(
  e: {
    actorType: 'admin' | 'juror' | 'system';
    actorId?: number | null;
    actorName?: string | null;
    orgId?: number | null;
    contestId?: number | null;
    action: string;
    details?: Record<string, unknown>;
    ip?: string | null;
  },
  client: Q = pool,
) {
  await client.query(
    `INSERT INTO audit_log(actor_type,actor_id,actor_name,org_id,contest_id,action,details,ip)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [e.actorType, e.actorId ?? null, e.actorName ?? null, e.orgId ?? null, e.contestId ?? null, e.action, e.details ?? {}, e.ip ?? null],
  );
}
