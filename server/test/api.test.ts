/**
 * Scénarios obligatoires (section 7 du cahier des charges), côté serveur.
 * Base dédiée jurypro_test, rechargée avec le jeu de démonstration.
 */
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import crypto from 'node:crypto';
import { createApp } from '../src/app.js';
import { pool, one } from '../src/db.js';
import { seedDemo } from '../src/scripts/seed-demo.js';

const app = createApp();
let ids: Awaited<ReturnType<typeof seedDemo>>;
const PW = 'Jury2026!';

const juryLogin = async (contestId: number, username: string, password = PW) =>
  request(app).post('/api/jury/login').send({ contestId, username, password });
const juryToken = async (contestId: number, username: string) => (await juryLogin(contestId, username)).body.token as string;
const adminToken = async (u = 'admin', p = 'Admin2026!') => (await request(app).post('/api/admin/login').send({ username: u, password: p })).body.token as string;

function fullScores(criteria: any[], pick: (c: any) => number = (c) => c.max_score) {
  return Object.fromEntries(criteria.map((c) => [String(c.id), pick(c)]));
}

beforeAll(async () => {
  ids = await seedDemo();
});
afterAll(async () => {
  await pool.end();
});

describe('JURY PRO — scénarios obligatoires', () => {
  it('TEST 1 — la page d’accueil affiche plusieurs concours (en cours et prochainement), pas les brouillons ni les masqués', async () => {
    const r = await request(app).get('/api/public/contests').expect(200);
    const names = r.body.map((c: any) => c.name);
    expect(names).toEqual(expect.arrayContaining(["DJIB'UP", 'Concours de danse', 'Concours de chant']));
    expect(names).not.toContain('Concours de photographie'); // clôturé et masqué
    for (const c of r.body) {
      for (const k of ['logo_url', 'name', 'organizer', 'category', 'poster_url', 'event_date', 'status']) expect(c).toHaveProperty(k);
    }
  });

  it('TEST 2 & 3 — sélection d’un concours puis identification obligatoire', async () => {
    const c = await request(app).get(`/api/public/contests/${ids.contests.DJU.id}`).expect(200);
    expect(c.body.name).toBe("DJIB'UP");
    await request(app).get('/api/jury/participants').expect(401);
    const bad = await juryLogin(ids.contests.DJU.id, 'jury1', 'mauvais');
    expect(bad.status).toBe(401);
    expect(bad.body.message).toBe('Identifiant ou mot de passe incorrect. Veuillez réessayer.');
    const ok = await juryLogin(ids.contests.DJU.id, 'jury1');
    expect(ok.status).toBe(200);
    expect(ok.body.token).toBeTruthy();
  });

  it('TEST 4 — un juré non affecté ne peut pas entrer ; un jeton d’un concours ne donne pas accès à un autre', async () => {
    const r = await juryLogin(ids.contests.DAN.id, 'jury2');
    expect(r.status).toBe(403);
    expect(r.body.message).toBe("Vous n'êtes pas autorisé à accéder à ce concours. Veuillez contacter l'administration.");
    const dis = await juryLogin(ids.contests.DJU.id, 'jury.inactif');
    expect(dis.status).toBe(403);
    // Jeton DJIB'UP : un participant de la danse est introuvable
    const t = await juryToken(ids.contests.DJU.id, 'jury1');
    await request(app).get(`/api/jury/participants/${ids.contests.DAN.parts[0]}`).set('Authorization', `Bearer ${t}`).expect(404);
    // Affectation retirée en cours de session => accès coupé immédiatement
    const a = await adminToken();
    const j = await one(`SELECT id FROM jurors WHERE username='jury1'`);
    await request(app).put(`/api/admin/jurors/${j.id}`).set('Authorization', `Bearer ${a}`)
      .send({ username: 'jury1', display_name: 'Hassan Ali (Juré 1)', contestIds: [ids.contests.DAN.id] }).expect(200);
    await request(app).get('/api/jury/participants').set('Authorization', `Bearer ${t}`).expect(403);
    await request(app).put(`/api/admin/jurors/${j.id}`).set('Authorization', `Bearer ${a}`)
      .send({ username: 'jury1', display_name: 'Hassan Ali (Juré 1)', contestIds: [ids.contests.DJU.id, ids.contests.DAN.id] }).expect(200);
  });

  it('TEST 5 — le mode anonyme masque les noms', async () => {
    const t = await juryToken(ids.contests.DJU.id, 'jury1');
    const r = await request(app).get('/api/jury/participants').set('Authorization', `Bearer ${t}`).expect(200);
    const raw = JSON.stringify(r.body);
    expect(raw).not.toContain('Ahmed Mohamed');
    expect(raw).not.toContain('Fatouma');
    expect(r.body[0].label).toBe('Participant DJU-001');
    const d = await request(app).get(`/api/jury/participants/${r.body[0].id}`).set('Authorization', `Bearer ${t}`).expect(200);
    expect(JSON.stringify(d.body)).not.toContain('Ahmed Mohamed');
  });

  it('TEST 6 & 7 — le mode nominatif affiche les noms, la liste est complète et ordonnée', async () => {
    const t = await juryToken(ids.contests.DAN.id, 'jury1');
    const r = await request(app).get('/api/jury/participants').set('Authorization', `Bearer ${t}`).expect(200);
    expect(r.body).toHaveLength(6);
    expect(r.body.map((p: any) => p.label)).toEqual(['Troupe Ardo', 'Ensemble Hadhwanaag', 'Fatouma Hassan', 'Troupe Daallo', 'Kadra Ismaël', 'Ballet Waaberi']);
    expect(r.body.every((p: any) => p.status === 'todo')).toBe(true);
    expect(r.body[0].photo_url).toMatch(/^\/uploads\//);
  });

  it('TEST 8 & 9 — chaque participant ouvre sa page, les critères dépendent du concours', async () => {
    const t1 = await juryToken(ids.contests.DJU.id, 'jury1');
    const t2 = await juryToken(ids.contests.DAN.id, 'jury1');
    const a = await request(app).get(`/api/jury/participants/${ids.contests.DJU.parts[1]}`).set('Authorization', `Bearer ${t1}`).expect(200);
    expect(a.body.participant.id).toBe(ids.contests.DJU.parts[1]);
    expect(a.body.participant.position).toBe(2);
    const b = await request(app).get(`/api/jury/participants/${ids.contests.DAN.parts[0]}`).set('Authorization', `Bearer ${t2}`).expect(200);
    expect(a.body.criteria.map((c: any) => c.label)).toEqual(['Écriture humoristique', 'Originalité et créativité', 'Présence scénique', 'Interprétation', 'Potentiel artistique']);
    expect(b.body.criteria.map((c: any) => c.label)).toContain('Chorégraphie');
    expect(a.body.criteria.reduce((s: number, c: any) => s + c.max_score, 0)).toBe(100);
  });

  it('TEST 10 — calcul automatique, contrôles (négatif, maximum, obligatoires, décimales)', async () => {
    const t = await juryToken(ids.contests.DJU.id, 'jury1');
    const pid = ids.contests.DJU.parts[0];
    const crit = ids.contests.DJU.crit;
    const send = (scores: any) => request(app).post('/api/jury/evaluations').set('Authorization', `Bearer ${t}`)
      .send({ participantId: pid, clientUuid: crypto.randomUUID(), scores });
    const codes = async (scores: any) => (await send(scores)).body.errors?.map((e: any) => e.code);
    expect(await codes({ ...fullScores(crit), [crit[0].id]: -1 })).toContain('NEGATIVE');
    expect(await codes({ ...fullScores(crit), [crit[0].id]: 26 })).toContain('OVER_MAX');
    expect(await codes({ ...fullScores(crit), [crit[0].id]: null })).toContain('REQUIRED');
    expect(await codes({ ...fullScores(crit), [crit[0].id]: 12.5 })).toContain('DECIMAL'); // décimales non autorisées sur DJIB'UP
    const ok = await send({ [crit[0].id]: 20, [crit[1].id]: 15, [crit[2].id]: 18, [crit[3].id]: 17, [crit[4].id]: 11 });
    expect(ok.status).toBe(201);
    expect(ok.body.evaluation.total).toBe(81);
    expect(ok.body.evaluation.max_total).toBe(100);
    expect(ok.body.evaluation.receipt).toMatch(/^JP-/);
  });

  it('TEST 10b — pondérations, décimales et critère Oui/Non facultatif (danse)', async () => {
    const t = await juryToken(ids.contests.DAN.id, 'jury1');
    const crit = ids.contests.DAN.crit;
    const yesno = crit.find((c: any) => c.score_type === 'yesno');
    const scores = fullScores(crit, (c) => (c.score_type === 'yesno' ? 0 : c.max_score - 0.5));
    delete scores[String(yesno.id)]; // facultatif
    const r = await request(app).post('/api/jury/evaluations').set('Authorization', `Bearer ${t}`)
      .send({ participantId: ids.contests.DAN.parts[0], clientUuid: crypto.randomUUID(), scores }).expect(201);
    expect(r.body.evaluation.total).toBe(100 - 2.5);
    const bad = await request(app).post('/api/jury/evaluations').set('Authorization', `Bearer ${t}`)
      .send({ participantId: ids.contests.DAN.parts[1], clientUuid: crypto.randomUUID(), scores: { ...scores, [yesno.id]: 3 } });
    expect(bad.body.errors.map((e: any) => e.code)).toContain('YESNO');
  });

  it('TEST 11 & 12 — la validation est enregistrée et diffusée en temps réel à l’administration', async () => {
    const server = app.listen(0);
    const port = (server.address() as any).port;
    const a = await adminToken();
    const events: string[] = [];
    const ctrl = new AbortController();
    const resp = await fetch(`http://127.0.0.1:${port}/api/admin/stream?token=${a}`, { signal: ctrl.signal });
    const reader = resp.body!.getReader();
    const reading = (async () => {
      const dec = new TextDecoder();
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          events.push(dec.decode(value));
          if (events.join('').includes('event: evaluation')) break;
        }
      } catch { /* abort */ }
    })();
    await new Promise((r) => setTimeout(r, 100));
    const t = await juryToken(ids.contests.DJU.id, 'jury1');
    const pid = ids.contests.DJU.parts[1];
    const r = await request(app).post('/api/jury/evaluations').set('Authorization', `Bearer ${t}`)
      .send({ participantId: pid, clientUuid: crypto.randomUUID(), scores: fullScores(ids.contests.DJU.crit, () => 10) }).expect(201);
    await Promise.race([reading, new Promise((r) => setTimeout(r, 3000))]);
    ctrl.abort();
    server.close();
    const stream = events.join('');
    expect(stream).toContain('event: evaluation');
    expect(stream).toContain(`"evaluationId":${r.body.evaluation.id}`);
    const ev = await request(app).get(`/api/admin/contests/${ids.contests.DJU.id}/evaluations`).set('Authorization', `Bearer ${a}`).expect(200);
    const row = ev.body.evaluations.find((e: any) => e.id === r.body.evaluation.id);
    expect(row.juror_name).toContain('Hassan Ali');
    expect(row.total).toBe(50);
    expect(Object.keys(row.scores)).toHaveLength(5);
  });

  it('TEST 13 — un juré ne voit jamais les notes des autres jurés', async () => {
    const t = await juryToken(ids.contests.DJU.id, 'jury1');
    // jury3 a évalué DJU-008 ; jury1 non
    const pid = ids.contests.DJU.parts[7];
    const d = await request(app).get(`/api/jury/participants/${pid}`).set('Authorization', `Bearer ${t}`).expect(200);
    expect(d.body.evaluation).toBeNull();
    const list = await request(app).get('/api/jury/participants').set('Authorization', `Bearer ${t}`).expect(200);
    expect(list.body.find((p: any) => p.id === pid).status).toBe('todo');
    expect(JSON.stringify(list.body)).not.toMatch(/total|average|scores/);
    await request(app).get(`/api/admin/contests/${ids.contests.DJU.id}/results`).set('Authorization', `Bearer ${t}`).expect(403);
  });

  it('TEST 14 — une évaluation validée est verrouillée (double validation impossible, rejeu idempotent)', async () => {
    const t = await juryToken(ids.contests.DJU.id, 'jury1');
    const pid = ids.contests.DJU.parts[2];
    const uuid = crypto.randomUUID();
    const body = { participantId: pid, clientUuid: uuid, scores: fullScores(ids.contests.DJU.crit, () => 12) };
    const first = await request(app).post('/api/jury/evaluations').set('Authorization', `Bearer ${t}`).send(body).expect(201);
    const replay = await request(app).post('/api/jury/evaluations').set('Authorization', `Bearer ${t}`).send(body).expect(200);
    expect(replay.body.replay).toBe(true);
    expect(replay.body.evaluation.receipt).toBe(first.body.evaluation.receipt);
    const again = await request(app).post('/api/jury/evaluations').set('Authorization', `Bearer ${t}`).send({ ...body, clientUuid: crypto.randomUUID() });
    expect(again.status).toBe(409);
    expect(again.body.code).toBe('ALREADY_VALIDATED');
    await request(app).put(`/api/jury/participants/${pid}/draft`).set('Authorization', `Bearer ${t}`).send({ scores: {} }).expect(409);
    // Concurrence : deux validations simultanées => une seule acceptée
    const pid2 = ids.contests.DJU.parts[3];
    const rs = await Promise.all([0, 1, 2].map(() => request(app).post('/api/jury/evaluations').set('Authorization', `Bearer ${t}`)
      .send({ participantId: pid2, clientUuid: crypto.randomUUID(), scores: fullScores(ids.contests.DJU.crit, () => 5) })));
    expect(rs.filter((r) => r.status === 201)).toHaveLength(1);
    const n = await one(`SELECT count(*)::int n FROM evaluations WHERE participant_id=$1 AND juror_id=(SELECT id FROM jurors WHERE username='jury1')`, [pid2]);
    expect(n.n).toBe(1);
  });

  it('TEST 14b — modification exceptionnelle : réouverture par l’admin avec justification et historique', async () => {
    const a = await adminToken();
    const ev = await one(`SELECT e.* FROM evaluations e JOIN jurors j ON j.id=e.juror_id WHERE j.username='jury1' AND e.participant_id=$1`, [ids.contests.DJU.parts[2]]);
    await request(app).post(`/api/admin/evaluations/${ev.id}/reopen`).set('Authorization', `Bearer ${a}`).send({ reason: '' }).expect(400);
    await request(app).post(`/api/admin/evaluations/${ev.id}/reopen`).set('Authorization', `Bearer ${a}`).send({ reason: 'Erreur de saisie signalée par le juré' }).expect(200);
    const t = await juryToken(ids.contests.DJU.id, 'jury1');
    const r = await request(app).post('/api/jury/evaluations').set('Authorization', `Bearer ${t}`)
      .send({ participantId: ids.contests.DJU.parts[2], clientUuid: crypto.randomUUID(), scores: fullScores(ids.contests.DJU.crit, () => 13) }).expect(201);
    expect(r.body.evaluation.version).toBe(2);
    expect(r.body.evaluation.total).toBe(65);
    const h = await request(app).get(`/api/admin/evaluations/${ev.id}/history`).set('Authorization', `Bearer ${a}`).expect(200);
    expect(h.body).toHaveLength(1);
    expect(h.body[0].total).toBe(60);
    expect(h.body[0].reason).toContain('Erreur de saisie');
  });

  it('TEST 15 & 16 — participant suivant, fin de session enregistrée et signalée', async () => {
    const t = await juryToken(ids.contests.DJU.id, 'jury1');
    const early = await request(app).post('/api/jury/finish').set('Authorization', `Bearer ${t}`);
    expect(early.status).toBe(400);
    let list = (await request(app).get('/api/jury/participants').set('Authorization', `Bearer ${t}`)).body;
    let guard = 0;
    while (list.some((p: any) => p.status !== 'validated') && guard++ < 20) {
      const next = list.find((p: any) => p.status !== 'validated');
      await request(app).post('/api/jury/evaluations').set('Authorization', `Bearer ${t}`)
        .send({ participantId: next.id, clientUuid: crypto.randomUUID(), scores: fullScores(ids.contests.DJU.crit, () => 9) }).expect(201);
      list = (await request(app).get('/api/jury/participants').set('Authorization', `Bearer ${t}`)).body;
    }
    expect(list.every((p: any) => p.status === 'validated')).toBe(true);
    const s = await request(app).get('/api/jury/session').set('Authorization', `Bearer ${t}`).expect(200);
    expect(s.body.progress.percent).toBe(100);
    const fin = await request(app).post('/api/jury/finish').set('Authorization', `Bearer ${t}`).expect(200);
    expect(fin.body.finished_at).toBeTruthy();
    const a = await adminToken();
    const jp = await request(app).get(`/api/admin/contests/${ids.contests.DJU.id}/jurors`).set('Authorization', `Bearer ${a}`).expect(200);
    const me = jp.body.find((j: any) => j.username === 'jury1');
    expect(me.finished_at).toBeTruthy();
    expect(me.validated).toBe(8);
    await request(app).put(`/api/jury/participants/${ids.contests.DJU.parts[0]}/draft`).set('Authorization', `Bearer ${t}`).send({ scores: {} }).expect(403);
  });

  it('TEST 17 — les données de deux concours ne sont jamais mélangées', async () => {
    const t = await juryToken(ids.contests.DJU.id, 'jury2');
    // Participant de la danse envoyé avec un jeton DJIB'UP => introuvable
    const r = await request(app).post('/api/jury/evaluations').set('Authorization', `Bearer ${t}`)
      .send({ participantId: ids.contests.DAN.parts[2], clientUuid: crypto.randomUUID(), scores: {} });
    expect(r.status).toBe(404);
    const t2 = await juryToken(ids.contests.DAN.id, 'jury1');
    const crit = ids.contests.DAN.crit;
    const mix = await request(app).post('/api/jury/evaluations').set('Authorization', `Bearer ${t2}`)
      .send({ participantId: ids.contests.DAN.parts[3], clientUuid: crypto.randomUUID(), scores: { ...fullScores(crit), [ids.contests.DJU.crit[0].id]: 5 } });
    expect(mix.body.errors.map((e: any) => e.code)).toContain('UNKNOWN');
    // Administrateur d'organisation : ne voit que ses concours
    const org = await adminToken('djibup.admin', 'Djibup2026!');
    const list = await request(app).get('/api/admin/contests').set('Authorization', `Bearer ${org}`).expect(200);
    expect(list.body.map((c: any) => c.name)).toEqual(["DJIB'UP"]);
    await request(app).get(`/api/admin/contests/${ids.contests.DAN.id}/results`).set('Authorization', `Bearer ${org}`).expect(404);
    // Chaque concours a ses propres participants/critères en base
    const leaks = await one(`SELECT count(*)::int n FROM evaluation_scores s JOIN evaluations e ON e.id=s.evaluation_id JOIN criteria c ON c.id=s.criterion_id WHERE c.contest_id<>e.contest_id`);
    expect(leaks.n).toBe(0);
  });

  it('Règles admin — mode d’affichage verrouillé, grille figée, clôture et classement définitif', async () => {
    const a = await adminToken();
    const c = (await request(app).get(`/api/admin/contests/${ids.contests.DJU.id}`).set('Authorization', `Bearer ${a}`)).body;
    expect(c.locks.display_mode).toBe(true);
    const r = await request(app).put(`/api/admin/contests/${c.id}`).set('Authorization', `Bearer ${a}`).send({ ...c, display_mode: 'named' });
    expect(r.body.code).toBe('MODE_LOCKED');
    await request(app).put(`/api/admin/contests/${c.id}/criteria`).set('Authorization', `Bearer ${a}`).send([]).expect(409);
    // Classement définitif impossible tant que le concours n'est pas clôturé
    await request(app).post(`/api/admin/contests/${c.id}/finalize`).set('Authorization', `Bearer ${a}`).expect(409);
    const res = await request(app).get(`/api/admin/contests/${c.id}/results`).set('Authorization', `Bearer ${a}`).expect(200);
    expect(res.body.provisional.missing).toBe(3); // jury2 : 3 manquantes ; le compte désactivé sans évaluation n'est pas attendu
  });

  it('Exports — PDF et Excel générés', async () => {
    const a = await adminToken();
    const id = ids.contests.PHO.id;
    for (const p of ['results.xlsx', 'report.pdf', 'ranking.pdf', `juror/${ids.jurors.jury5}.pdf`, `participant/${ids.contests.PHO.parts[0]}.pdf`]) {
      const r = await request(app).get(`/api/admin/contests/${id}/export/${p}`).set('Authorization', `Bearer ${a}`).buffer(true)
        .parse((res, cb) => { const b: Buffer[] = []; res.on('data', (d) => b.push(d)); res.on('end', () => cb(null, Buffer.concat(b))); });
      expect(r.status, p).toBe(200);
      const head = (r.body as Buffer).subarray(0, 4).toString('latin1');
      expect(head).toBe(p.endsWith('.pdf') ? '%PDF' : 'PK\u0003\u0004');
    }
    const pub = await request(app).get(`/api/public/contests/${id}/results`).expect(200);
    expect(pub.body.rows).toHaveLength(5);
    expect(JSON.stringify(pub.body)).not.toMatch(/juror|jury/i);
  });

  it('Import CSV — numérotation automatique', async () => {
    const a = await adminToken();
    const csv = '﻿Nom;Passage\nAmina Said;\nNouvelle Voix;\n';
    const r = await request(app).post(`/api/admin/contests/${ids.contests.CHA.id}/participants/import`).set('Authorization', `Bearer ${a}`)
      .attach('file', Buffer.from(csv), 'liste.csv').expect(201);
    expect(r.body.imported).toBe(2);
    expect(r.body.participants.map((p: any) => p.code)).toEqual(['CHA-005', 'CHA-006']);
  });
});
