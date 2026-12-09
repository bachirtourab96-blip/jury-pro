import pg from 'pg';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';

// NUMERIC -> number
pg.types.setTypeParser(1700, (v) => (v === null ? null : Number(v)));
// DATE -> 'YYYY-MM-DD' string (pas de décalage de fuseau)
pg.types.setTypeParser(1082, (v) => v);

export const pool = new pg.Pool({ connectionString: config.databaseUrl, max: 10 });

export type Q = { query: pg.Pool['query'] };

export async function q<T = any>(text: string, params: unknown[] = [], client: Q = pool): Promise<T[]> {
  const r = await client.query(text, params as any[]);
  return r.rows as T[];
}
export async function one<T = any>(text: string, params: unknown[] = [], client: Q = pool): Promise<T | undefined> {
  const rows = await q<T>(text, params, client);
  return rows[0];
}

export async function tx<T>(fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const r = await fn(c);
    await c.query('COMMIT');
    return r;
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    c.release();
  }
}

const here = path.dirname(fileURLToPath(import.meta.url));

/** Crée le schéma et marque la base avec son mode (demo/production/test). */
export async function migrate() {
  const sql = fs.readFileSync(path.join(here, 'schema.sql'), 'utf8');
  await pool.query(sql);
  const row = await one<{ value: string }>(`SELECT value FROM app_meta WHERE key='mode'`);
  if (!row) {
    await pool.query(`INSERT INTO app_meta(key,value) VALUES ('mode',$1)`, [config.mode]);
  } else if (row.value !== config.mode) {
    // Garde-fou : une base de démonstration ne peut jamais servir en production (et inversement).
    throw new Error(
      `Base marquée "${row.value}" mais APP_MODE="${config.mode}". ` +
        'Les données de démonstration et de production ne doivent jamais être mélangées.',
    );
  }
}
