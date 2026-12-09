/**
 * Données de DÉMONSTRATION. Refuse de s'exécuter hors APP_MODE=demo|test,
 * et la base est marquée « demo » : elle ne peut jamais être ouverte en production.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { config } from '../config.js';
import { migrate, pool, one } from '../db.js';
import { hashPassword } from '../lib/auth.js';
import { computeScores } from '../lib/scoring.js';

if (config.mode === 'production') {
  console.error('REFUS : les données de démonstration ne peuvent pas être chargées en production.');
  process.exit(1);
}

export async function seedDemo({ withEvaluations = true } = {}) {
  await pool.query(`DROP SCHEMA public CASCADE; CREATE SCHEMA public;`);
  await migrate();
  fs.rmSync(config.uploadDir, { recursive: true, force: true });
  fs.mkdirSync(config.uploadDir, { recursive: true });

  const svg = (file: string, text: string, c1: string, c2: string, poster = false) => {
    const [w, h] = poster ? [800, 450] : [256, 256];
    const body = poster
      ? `<rect width="${w}" height="${h}" fill="url(#g)"/><circle cx="650" cy="80" r="160" fill="#ffffff" opacity=".08"/><circle cx="120" cy="420" r="200" fill="#000" opacity=".12"/>
         <text x="50%" y="54%" text-anchor="middle" font-family="Georgia,serif" font-size="64" font-weight="700" fill="#fff">${text}</text>`
      : `<rect width="${w}" height="${h}" rx="56" fill="url(#g)"/><circle cx="128" cy="128" r="92" fill="none" stroke="#c9a227" stroke-width="6"/>
         <text x="50%" y="57%" text-anchor="middle" font-family="Georgia,serif" font-size="68" font-weight="700" fill="#fff">${text}</text>`;
    fs.writeFileSync(path.join(config.uploadDir, file),
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>${body}</svg>`);
    return `/uploads/${file}`;
  };

  const org = async (name: string) => (await one(`INSERT INTO organizations(name) VALUES ($1) RETURNING id`, [name]))!.id as number;
  const oDjib = await org("Organisation DJIB'UP");
  const oCult = await org('Association culturelle');
  const oMus = await org('Organisation musicale');

  await pool.query(`INSERT INTO admins(username,display_name,password_hash,org_id) VALUES ('admin','Super-administrateur (démo)',$1,NULL)`, [await hashPassword('Admin2026!')]);
  await pool.query(`INSERT INTO admins(username,display_name,password_hash,org_id) VALUES ('djibup.admin','Admin DJIB''UP (démo)',$1,$2)`, [await hashPassword('Djibup2026!'), oDjib]);

  type CDef = { org: number; name: string; prefix: string; organizer: string; category: string; date: string; location: string; status: string;
    mode: 'anonymous' | 'named'; decimals: boolean; photos?: boolean; visible?: boolean; desc: string; colors: [string, string]; initials: string;
    criteria: [string, string, number, number?, ('points' | 'yesno')?, boolean?][]; participants: string[] };

  const defs: CDef[] = [
    { org: oDjib, name: "DJIB'UP", prefix: 'DJU', organizer: "Organisation DJIB'UP", category: 'Humour et stand-up', date: '2026-12-12', location: 'Djibouti — Palais du Peuple',
      status: 'ongoing', mode: 'anonymous', decimals: false, desc: 'Concours national de stand-up et d’humour.', colors: ['#0b1a33', '#24427a'], initials: 'DU',
      criteria: [['Écriture humoristique', 'Qualité des textes, chutes, rythme comique.', 25], ['Originalité et créativité', 'Univers personnel, prise de risque.', 20],
        ['Présence scénique', 'Occupation de l’espace, rapport au public.', 20], ['Interprétation', 'Diction, timing, gestuelle.', 20], ['Potentiel artistique', 'Capacité de progression.', 15]],
      participants: ['Ahmed Mohamed', 'Fatouma Hassan', 'Mohamed Ali', 'Aïcha Omar', 'Ibrahim Youssouf', 'Hodan Abdi', 'Omar Daher', 'Safia Houssein'] },
    { org: oCult, name: 'Concours de danse', prefix: 'DAN', organizer: 'Association culturelle', category: 'Danse traditionnelle', date: '2026-12-14', location: 'Centre culturel',
      status: 'ongoing', mode: 'named', decimals: true, photos: true, desc: 'Troupes et solistes de danse traditionnelle.', colors: ['#5b1a2e', '#c9a227'], initials: 'DA',
      criteria: [['Technique', 'Précision des pas et des figures.', 30, 1], ['Chorégraphie', 'Construction et lisibilité.', 25, 1], ['Expression artistique', 'Émotion, énergie.', 20, 1],
        ['Costumes et authenticité', 'Respect de la tradition.', 15, 1], ['Synchronisation', 'Cohésion du groupe.', 10, 1], ['Respect du temps imparti', 'Oui = 5, Non = 0', 5, 1, 'yesno', false]],
      participants: ['Troupe Ardo', 'Ensemble Hadhwanaag', 'Fatouma Hassan', 'Troupe Daallo', 'Kadra Ismaël', 'Ballet Waaberi'] },
    { org: oMus, name: 'Concours de chant', prefix: 'CHA', organizer: 'Organisation musicale', category: 'Musique', date: '2027-01-20', location: 'Salle des fêtes',
      status: 'upcoming', mode: 'anonymous', decimals: false, desc: 'Révélations vocales de l’année.', colors: ['#103f3a', '#2f8f83'], initials: 'CH',
      criteria: [['Qualité vocale', '', 30], ['Interprétation', '', 25], ['Présence scénique', '', 20], ['Originalité', '', 15], ['Maîtrise technique', '', 10]],
      participants: ['Amina Said', 'Youssouf Farah', 'Nima Robleh', 'Hassan Djama'] },
    { org: oMus, name: 'Concours de photographie', prefix: 'PHO', organizer: 'Organisation musicale', category: 'Photographie', date: '2026-11-15', location: 'Galerie municipale',
      status: 'closed', mode: 'named', decimals: true, visible: false, desc: 'Thème : « Lumières de la ville ».', colors: ['#2b2b2b', '#7a6a3a'], initials: 'PH',
      criteria: [['Composition', '', 10, 2], ['Technique', '', 10, 1.5], ['Respect du thème', '', 10, 1], ['Impact émotionnel', '', 10, 1.5]],
      participants: ['Abdourahman Ali', 'Deka Moussa', 'Saïd Hassan', 'Zahra Idriss', 'Moustapha Kamil'] },
  ];

  const contests: Record<string, { id: number; crit: any[]; parts: number[]; decimals: boolean }> = {};
  for (const d of defs) {
    const logo = svg(`logo-${d.prefix.toLowerCase()}.svg`, d.initials, d.colors[0], d.colors[1]);
    const poster = svg(`poster-${d.prefix.toLowerCase()}.svg`, d.name.replace(/'/g, '&#39;'), d.colors[0], d.colors[1], true);
    const c = (await one(
      `INSERT INTO contests(org_id,name,code_prefix,description,organizer,category,event_date,location,status,visible,logo_url,poster_url,display_mode,show_photos,allow_decimals)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'draft',$9,$10,$11,$12,$13,$14) RETURNING id`,
      [d.org, d.name, d.prefix, d.desc, d.organizer, d.category, d.date, d.location, d.visible ?? true, logo, poster, d.mode, d.photos ?? false, d.decimals]))!;
    const crit = [];
    for (const [i, [label, desc, max, weight, type, req]] of d.criteria.entries()) {
      crit.push(await one(`INSERT INTO criteria(contest_id,position,label,description,max_score,weight,score_type,required) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
        [c.id, i, label, desc, max, weight ?? 1, type ?? 'points', req ?? true]));
    }
    const parts = [];
    for (const [i, name] of d.participants.entries()) {
      const code = `${d.prefix}-${String(i + 1).padStart(3, '0')}`;
      let photo = null;
      if (d.photos) {
        const ini = name.split(' ').map((w) => w[0]).join('').slice(0, 2);
        photo = svg(`photo-${code.toLowerCase()}.svg`, ini, d.colors[0], d.colors[1]);
      }
      parts.push((await one(`INSERT INTO participants(contest_id,code,full_name,order_no,photo_url) VALUES ($1,$2,$3,$4,$5) RETURNING id`, [c.id, code, name, i + 1, photo]))!.id);
    }
    contests[d.prefix] = { id: c.id, crit, parts, decimals: d.decimals };
  }

  // Modèles de grilles réutilisables
  await pool.query(`INSERT INTO grid_templates(org_id,name,description,criteria) VALUES (NULL,$1,$2,$3),(NULL,$4,$5,$6)`, [
    'Modèle humour / stand-up (100 pts)', 'Inspiré de DJIB’UP', JSON.stringify(defs[0].criteria.map(([label, description, max_score]) => ({ label, description, max_score, weight: 1, score_type: 'points', required: true }))),
    'Modèle chant (100 pts)', 'Grille standard de concours vocal', JSON.stringify(defs[2].criteria.map(([label, description, max_score]) => ({ label, description, max_score, weight: 1, score_type: 'points', required: true }))),
  ]);

  // Jurés (un même compte peut être affecté à plusieurs concours)
  const jurorDefs: [string, string, number, string[]][] = [
    ['jury1', 'Hassan Ali (Juré 1)', oDjib, ['DJU', 'DAN']],
    ['jury2', 'Amina Farah (Juré 2)', oDjib, ['DJU']],
    ['jury3', 'Moussa Robleh (Juré 3)', oDjib, ['DJU']],
    ['jury4', 'Khadija Ahmed (Juré 4)', oCult, ['DAN', 'CHA']],
    ['jury5', 'Idriss Waberi (Juré 5)', oMus, ['CHA', 'PHO']],
    ['jury6', 'Sagal Omar (Juré 6)', oMus, ['PHO']],
    ['jury.inactif', 'Compte désactivé (démo)', oDjib, ['DJU']],
  ];
  const pw = await hashPassword('Jury2026!');
  const jurors: Record<string, number> = {};
  for (const [u, n, o, list] of jurorDefs) {
    const id = (await one(`INSERT INTO jurors(org_id,username,display_name,password_hash,active) VALUES ($1,$2,$3,$4,$5) RETURNING id`, [o, u, n, pw, u !== 'jury.inactif']))!.id;
    jurors[u] = id;
    for (const p of list) await pool.query(`INSERT INTO assignments(juror_id,contest_id) VALUES ($1,$2)`, [id, contests[p].id]);
  }

  // Statuts définitifs
  for (const d of defs) await pool.query(`UPDATE contests SET status=$2 WHERE id=$1`, [contests[d.prefix].id, d.status]);

  if (withEvaluations) {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const evaluate = async (prefix: string, user: string, count: number) => {
      const c = contests[prefix];
      for (const pid of c.parts.slice(0, count)) {
        const scores: Record<string, number> = {};
        for (const k of c.crit) {
          if (k.score_type === 'yesno') scores[k.id] = rnd() > 0.3 ? k.max_score : 0;
          else {
            const v = k.max_score * (0.45 + rnd() * 0.5);
            scores[k.id] = c.decimals ? Math.round(v * 2) / 2 : Math.round(v);
          }
        }
        const r = computeScores(c.crit, scores, c.decimals);
        if (r.errors.length) throw new Error(JSON.stringify(r.errors));
        const ev = (await one(
          `INSERT INTO evaluations(contest_id,juror_id,participant_id,total,max_total,client_uuid,validated_at,receipt)
           VALUES ($1,$2,$3,$4,$5,$6,now() - interval '1 hour' * $7,$8) RETURNING id`,
          [c.id, jurors[user], pid, r.total, r.maxTotal, crypto.randomUUID(), rnd() * 5, `JP-DEMO-${crypto.randomBytes(4).toString('hex').toUpperCase()}`]))!;
        for (const s of r.clean) await pool.query(`INSERT INTO evaluation_scores VALUES ($1,$2,$3)`, [ev.id, s.criterionId, s.score]);
      }
    };
    await evaluate('DJU', 'jury3', 8);
    await evaluate('DJU', 'jury2', 5);
    await evaluate('DAN', 'jury4', 3);
    await evaluate('PHO', 'jury5', 5);
    await evaluate('PHO', 'jury6', 5);
    await pool.query(`UPDATE assignments SET finished_at=now() - interval '30 minutes' WHERE juror_id=$1 AND contest_id=$2`, [jurors.jury3, contests.DJU.id]);
    await pool.query(`UPDATE assignments SET finished_at=now() - interval '20 days' WHERE contest_id=$1`, [contests.PHO.id]);
    // Concours photo : clôturé, classement définitif établi et publié
    const { computeRanking } = await import('../lib/views.js');
    const rk = await computeRanking(contests.PHO.id);
    await pool.query(`UPDATE contests SET closed_at=now() - interval '20 days', final_ranking=$2, final_ranking_at=now() - interval '19 days', results_published=true WHERE id=$1`,
      [contests.PHO.id, JSON.stringify(rk.rows)]);
  }
  await pool.query(`INSERT INTO audit_log(actor_type,action,details) VALUES ('system','demo.seeded','{}')`);
  return { contests, jurors };
}

if (process.argv[1]?.includes('seed-demo')) {
  await seedDemo();
  console.log(`Base de DÉMONSTRATION initialisée (${config.databaseUrl.replace(/:[^:@/]+@/, ':***@')}).`);
  console.log('Admin : admin / Admin2026!   —   Admin org : djibup.admin / Djibup2026!   —   Jurés : jury1…jury6 / Jury2026!');
  await pool.end();
}
