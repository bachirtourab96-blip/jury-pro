import { Router, type Request } from 'express';
import ExcelJS from 'exceljs';
import { q, one } from '../db.js';
import { notFound } from '../lib/errors.js';
import { computeRanking, loadCriteria } from '../lib/views.js';
import { Report } from '../lib/pdf.js';
import { audit } from '../lib/audit.js';

export const exportRouter = Router({ mergeParams: true });

const STATUS: Record<string, string> = { draft: 'Brouillon', upcoming: 'Prochainement', ongoing: 'Évaluations en cours', closed: 'Clôturé' };
const fmt = (n: number | null | undefined, d = 2) => (n === null || n === undefined ? '—' : Number(n).toFixed(d).replace(/\.?0+$/, ''));
const dt = (s: any) => (s ? new Date(s).toLocaleString('fr-FR', { timeZone: process.env.TZ || 'Africa/Djibouti' }) : '—');
const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40);

async function load(req: Request) {
  const c = await one(`SELECT * FROM contests WHERE id=$1 AND ($2::int IS NULL OR org_id=$2)`, [Number(req.params.id), req.admin!.orgId]);
  if (!c) throw notFound('Concours introuvable.');
  await audit({ actorType: 'admin', actorId: req.admin!.sub, actorName: req.admin!.name, orgId: c.org_id, contestId: c.id, action: 'export', details: { path: req.path }, ip: req.ip });
  return c;
}

/** Classement : définitif s'il existe, sinon provisoire. */
async function ranking(c: any) {
  if (c.final_ranking) return { rows: c.final_ranking as any[], final: true, prov: await computeRanking(c.id) };
  const prov = await computeRanking(c.id);
  return { rows: prov.rows, final: false, prov };
}

const nameOf = (r: any) => (r.full_name ? `${r.code} — ${r.full_name}` : r.code);

async function evaluationsWithScores(contestId: number) {
  return q(
    `SELECT e.*, p.code, p.full_name, p.order_no, j.display_name AS juror_name, j.username,
            (SELECT json_object_agg(s.criterion_id, s.score) FROM evaluation_scores s WHERE s.evaluation_id=e.id) AS scores
       FROM evaluations e JOIN participants p ON p.id=e.participant_id JOIN jurors j ON j.id=e.juror_id
      WHERE e.contest_id=$1 ORDER BY p.order_no, j.display_name`, [contestId]);
}

async function jurorStats(contestId: number) {
  return q(
    `SELECT j.id, j.display_name, j.username, a.finished_at,
            (SELECT count(*) FROM evaluations e WHERE e.juror_id=j.id AND e.contest_id=$1 AND e.status='validated')::int AS validated,
            (SELECT count(*) FROM expected_pairs($1) x WHERE x.juror_id=j.id)::int AS total,
            (SELECT avg(total) FROM evaluations e WHERE e.juror_id=j.id AND e.contest_id=$1 AND e.status='validated') AS avg_given
       FROM assignments a JOIN jurors j ON j.id=a.juror_id WHERE a.contest_id=$1 ORDER BY j.display_name`, [contestId]);
}

async function missingList(contestId: number) {
  return q(
    `SELECT p.code, p.full_name, p.order_no, j.display_name AS juror_name, j.username,
            CASE WHEN e.status='reopened' THEN 'Rouverte' WHEN d.juror_id IS NOT NULL THEN 'Brouillon en cours' ELSE 'Non commencée' END AS state
       FROM expected_pairs($1) x JOIN participants p ON p.id=x.participant_id JOIN jurors j ON j.id=x.juror_id
       LEFT JOIN evaluations e ON e.participant_id=p.id AND e.juror_id=j.id
       LEFT JOIN drafts d ON d.participant_id=p.id AND d.juror_id=j.id
      WHERE e.id IS NULL OR e.status <> 'validated' ORDER BY p.order_no, j.display_name`, [contestId]);
}

// ---------------- Excel ----------------
exportRouter.get('/results.xlsx', async (req, res) => {
  const c = await load(req);
  const crit = await loadCriteria(c.id);
  const rk = await ranking(c);
  const evals = await evaluationsWithScores(c.id);
  const jurors = await jurorStats(c.id);
  const missing = await missingList(c.id);

  const wb = new ExcelJS.Workbook();
  wb.creator = 'JURY PRO';
  const head = (ws: ExcelJS.Worksheet) => {
    ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B1A33' } };
    ws.views = [{ state: 'frozen', ySplit: 1 }];
  };

  const ws1 = wb.addWorksheet('Classement');
  ws1.columns = [
    { header: 'Rang', key: 'rank', width: 8 }, { header: 'Numéro', key: 'code', width: 12 }, { header: 'Nom', key: 'name', width: 28 },
    { header: 'Moyenne', key: 'avg', width: 12 }, { header: 'Sur', key: 'max', width: 8 }, { header: 'Évaluations', key: 'n', width: 12 },
    { header: 'Attendues', key: 'exp', width: 12 }, { header: 'Égalité', key: 'tie', width: 10 },
  ];
  head(ws1);
  rk.rows.forEach((r: any) => ws1.addRow({ rank: r.rank ?? '', code: r.code, name: r.full_name, avg: r.average, max: r.max_total, n: r.eval_count, exp: r.expected, tie: r.tie ? 'Oui' : '' }));
  ws1.addRow([]);
  ws1.addRow([rk.final ? `Classement DÉFINITIF établi le ${dt(c.final_ranking_at)}` : 'Classement PROVISOIRE']);

  const ws2 = wb.addWorksheet('Notes détaillées');
  ws2.columns = [
    { header: 'Numéro', key: 'code', width: 12 }, { header: 'Nom', key: 'name', width: 24 }, { header: 'Juré', key: 'juror', width: 22 },
    ...crit.map((k: any) => ({ header: `${k.label} (/${fmt(k.max_score)}${k.weight !== 1 ? ` ×${fmt(k.weight)}` : ''})`, key: `c${k.id}`, width: 16 })),
    { header: 'Total', key: 'total', width: 10 }, { header: 'Statut', key: 'status', width: 12 }, { header: 'Version', key: 'v', width: 9 },
    { header: 'Validée le', key: 'at', width: 20 }, { header: 'Reçue le', key: 'rec', width: 20 }, { header: 'Accusé de réception', key: 'receipt', width: 26 },
  ];
  head(ws2);
  evals.forEach((e: any) => ws2.addRow({
    code: e.code, name: e.full_name, juror: e.juror_name, ...Object.fromEntries(crit.map((k: any) => [`c${k.id}`, e.scores?.[k.id] ?? null])),
    total: e.total, status: e.status === 'validated' ? 'Validée' : 'Rouverte', v: e.version, at: dt(e.validated_at), rec: dt(e.received_at), receipt: e.receipt,
  }));

  const ws3 = wb.addWorksheet('Par juré');
  ws3.columns = [
    { header: 'Juré', key: 'name', width: 24 }, { header: 'Identifiant', key: 'u', width: 16 }, { header: 'Évalués', key: 'v', width: 10 },
    { header: 'Total', key: 't', width: 10 }, { header: 'Progression', key: 'p', width: 12 }, { header: 'Moyenne attribuée', key: 'avg', width: 18 },
    { header: 'Session terminée', key: 'f', width: 20 },
  ];
  head(ws3);
  jurors.forEach((j: any) => ws3.addRow({ name: j.display_name, u: j.username, v: j.validated, t: j.total, p: j.total ? `${Math.round((j.validated / j.total) * 100)} %` : '—', avg: j.avg_given ? Number(fmt(j.avg_given)) : null, f: dt(j.finished_at) }));

  const ws4 = wb.addWorksheet('Évaluations manquantes');
  ws4.columns = [{ header: 'Numéro', key: 'code', width: 12 }, { header: 'Nom', key: 'name', width: 26 }, { header: 'Juré', key: 'j', width: 24 }];
  head(ws4);
  missing.forEach((m: any) => ws4.addRow({ code: m.code, name: m.full_name, j: m.juror_name }));

  const ws5 = wb.addWorksheet('Grille');
  ws5.columns = [{ header: 'Critère', key: 'l', width: 30 }, { header: 'Description', key: 'd', width: 40 }, { header: 'Maximum', key: 'm', width: 10 },
    { header: 'Pondération', key: 'w', width: 12 }, { header: 'Type', key: 't', width: 10 }, { header: 'Obligatoire', key: 'r', width: 12 }];
  head(ws5);
  crit.forEach((k: any) => ws5.addRow({ l: k.label, d: k.description, m: k.max_score, w: k.weight, t: k.score_type === 'yesno' ? 'Oui/Non' : 'Points', r: k.required ? 'Oui' : 'Non' }));

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="JuryPro_${slug(c.name)}_resultats.xlsx"`);
  await wb.xlsx.write(res);
  res.end();
});

// ---------------- PDF ----------------
const subtitleOf = (c: any) => `${c.name} — ${c.organizer || ''} — ${STATUS[c.status]}`;

function rankingTable(rep: Report, rows: any[]) {
  rep.table(
    [{ header: 'Rang', width: 40, align: 'center' }, { header: 'Participant', width: 200 }, { header: 'Moyenne', width: 70, align: 'right' },
     { header: 'Évaluations', width: 70, align: 'center' }, { header: 'Remarque', width: 80 }],
    rows.map((r) => [r.rank ?? '—', nameOf(r), r.average === null ? '—' : `${fmt(r.average)} / ${fmt(r.max_total)}`, `${r.eval_count}/${r.expected}`, r.tie ? 'Égalité' : r.complete ? '' : 'Incomplet']),
    { highlight: (i) => !!rows[i].tie },
  );
}

exportRouter.get('/ranking.pdf', async (req, res) => {
  const c = await load(req);
  const rk = await ranking(c);
  const rep = new Report(res, `JuryPro_${slug(c.name)}_classement.pdf`, `Classement général ${rk.final ? 'définitif' : 'provisoire'}`, subtitleOf(c));
  if (!rk.final) rep.p('Document provisoire : le classement définitif n’a pas encore été établi.', { color: '#a33', bold: true });
  rankingTable(rep, rk.rows);
  rep.end();
});

exportRouter.get('/report.pdf', async (req, res) => {
  const c = await load(req);
  const crit = await loadCriteria(c.id);
  const rk = await ranking(c);
  const jurors = await jurorStats(c.id);
  const missing = await missingList(c.id);
  const avgs = await q(
    `SELECT p.id, s.criterion_id, avg(s.score) AS a FROM evaluation_scores s JOIN evaluations e ON e.id=s.evaluation_id AND e.status='validated'
       JOIN participants p ON p.id=e.participant_id WHERE e.contest_id=$1 GROUP BY p.id, s.criterion_id`, [c.id]);
  const rep = new Report(res, `JuryPro_${slug(c.name)}_rapport_final.pdf`, 'Rapport final du concours', subtitleOf(c), true);
  rep.h2('Informations');
  rep.kv([
    ['Concours', c.name], ['Organisateur', c.organizer], ['Catégorie', c.category], ['Date', c.event_date ?? ''], ['Lieu', c.location],
    ['Statut', STATUS[c.status]], ['Affichage', c.display_mode === 'named' ? 'Nominatif' : 'Anonyme'],
    ['Clôture', dt(c.closed_at)], ['Classement', rk.final ? `Définitif (${dt(c.final_ranking_at)})` : 'Provisoire'],
  ]);
  rep.h2('Grille de notation');
  rep.table([{ header: 'Critère', width: 200 }, { header: 'Maximum', width: 60, align: 'right' }, { header: 'Pondération', width: 70, align: 'right' }, { header: 'Type', width: 60 }, { header: 'Obligatoire', width: 60 }],
    crit.map((k: any) => [k.label, fmt(k.max_score), fmt(k.weight), k.score_type === 'yesno' ? 'Oui/Non' : 'Points', k.required ? 'Oui' : 'Non']));
  rep.h2(`Classement ${rk.final ? 'définitif' : 'provisoire'}`);
  rankingTable(rep, rk.rows);
  rep.h2('Moyennes par critère');
  const m = new Map(avgs.map((a: any) => [`${a.id}:${a.criterion_id}`, a.a]));
  rep.table([{ header: 'Participant', width: 160 }, ...crit.map((k: any) => ({ header: `${k.label} /${fmt(k.max_score)}`, width: 80, align: 'right' as const }))],
    rk.rows.map((r: any) => [nameOf(r), ...crit.map((k: any) => fmt(m.get(`${r.participant_id}:${k.id}`) as number))]));
  rep.h2('Progression des jurés');
  rep.table([{ header: 'Juré', width: 180 }, { header: 'Évaluations', width: 80, align: 'center' }, { header: 'Progression', width: 80, align: 'right' }, { header: 'Session terminée', width: 140 }],
    jurors.map((j: any) => [j.display_name, `${j.validated}/${j.total}`, j.total ? `${Math.round((j.validated / j.total) * 100)} %` : '—', dt(j.finished_at)]));
  rep.h2(`Évaluations manquantes (${missing.length})`);
  if (missing.length) rep.table([{ header: 'Participant', width: 200 }, { header: 'Juré', width: 200 }], missing.map((x: any) => [nameOf(x), x.juror_name]));
  else rep.p('Aucune évaluation manquante.');
  rep.end();
});

exportRouter.get('/juror/:jid.pdf', async (req, res) => {
  const c = await load(req);
  const j = await one(`SELECT j.* FROM jurors j JOIN assignments a ON a.juror_id=j.id AND a.contest_id=$2 WHERE j.id=$1`, [Number(req.params.jid), c.id]);
  if (!j) throw notFound('Juré non affecté à ce concours.');
  const crit = await loadCriteria(c.id);
  const evals = (await evaluationsWithScores(c.id)).filter((e: any) => e.juror_id === j.id);
  const a = await one(`SELECT finished_at FROM assignments WHERE juror_id=$1 AND contest_id=$2`, [j.id, c.id]);
  const total = (await one(`SELECT count(*)::int n FROM expected_pairs($1) x WHERE x.juror_id=$2`, [c.id, j.id]))!.n;
  const rep = new Report(res, `JuryPro_${slug(c.name)}_jure_${slug(j.username)}.pdf`, `Rapport du juré : ${j.display_name}`, subtitleOf(c), true);
  rep.kv([['Identifiant', j.username], ['Évaluations validées', `${evals.filter((e: any) => e.status === 'validated').length} / ${total}`], ['Session terminée', dt(a?.finished_at)]]);
  rep.h2('Évaluations');
  rep.table([{ header: 'Participant', width: 150 }, ...crit.map((k: any) => ({ header: `${k.label} /${fmt(k.max_score)}`, width: 70, align: 'right' as const })),
    { header: 'Total', width: 60, align: 'right' }, { header: 'Reçue le', width: 100 }],
    evals.map((e: any) => [nameOf(e), ...crit.map((k: any) => fmt(e.scores?.[k.id])), fmt(e.total), dt(e.received_at)]));
  rep.end();
});

exportRouter.get('/participant/:pid.pdf', async (req, res) => {
  const c = await load(req);
  const p = await one(`SELECT * FROM participants WHERE id=$1 AND contest_id=$2`, [Number(req.params.pid), c.id]);
  if (!p) throw notFound('Participant introuvable.');
  const crit = await loadCriteria(c.id);
  const evals = (await evaluationsWithScores(c.id)).filter((e: any) => e.participant_id === p.id && e.status === 'validated');
  const rk = await ranking(c);
  const row = rk.rows.find((r: any) => r.participant_id === p.id);
  const rep = new Report(res, `JuryPro_${slug(c.name)}_releve_${slug(p.code)}.pdf`, `Relevé individuel : ${nameOf(p)}`, subtitleOf(c));
  rep.kv([['Numéro', p.code], ['Nom', p.full_name], ['Ordre de passage', String(p.order_no)],
    ['Moyenne', row?.average != null ? `${fmt(row.average)} / ${fmt(row.max_total)}` : '—'],
    ['Rang', row?.rank ? `${row.rank}${row.tie ? ' (ex æquo)' : ''} — ${rk.final ? 'définitif' : 'provisoire'}` : '—']]);
  rep.h2('Notes par critère');
  rep.table([{ header: 'Critère', width: 160 }, ...evals.map((_e: any, i: number) => ({ header: `Juré ${i + 1}`, width: 60, align: 'right' as const })), { header: 'Moyenne', width: 70, align: 'right' }],
    crit.map((k: any) => {
      const vals = evals.map((e: any) => e.scores?.[k.id]).filter((v: any) => v !== null && v !== undefined);
      return [`${k.label} /${fmt(k.max_score)}`, ...evals.map((e: any) => fmt(e.scores?.[k.id])), vals.length ? fmt(vals.reduce((s: number, v: number) => s + v, 0) / vals.length) : '—'];
    }));
  rep.table([{ header: 'Juré', width: 200 }, { header: 'Total', width: 80, align: 'right' }, { header: 'Reçue le', width: 140 }],
    evals.map((e: any, i: number) => [`Juré ${i + 1} — ${e.juror_name}`, fmt(e.total), dt(e.received_at)]));
  rep.end();
});

// ---------------- listes ----------------
exportRouter.get('/participants.xlsx', async (req, res) => {
  const c = await load(req);
  const rows = await q(
    `SELECT p.*, (SELECT count(*) FROM evaluations e WHERE e.participant_id=p.id AND e.status='validated')::int AS done,
            (SELECT count(*) FROM expected_pairs($1) x WHERE x.participant_id=p.id)::int AS expected
       FROM participants p WHERE p.contest_id=$1 ORDER BY p.order_no, p.id`, [c.id]);
  const wb = new ExcelJS.Workbook();
  wb.creator = 'JURY PRO';
  const ws = wb.addWorksheet('Participants');
  ws.columns = [
    { header: 'Passage', key: 'o', width: 10 }, { header: 'Numéro', key: 'code', width: 12 }, { header: 'Nom', key: 'name', width: 30 },
    { header: 'Statut', key: 'st', width: 12 }, { header: 'Évaluations reçues', key: 'd', width: 18 }, { header: 'Attendues', key: 'e', width: 12 },
    { header: 'Notes internes', key: 'n', width: 30 },
  ];
  ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B1A33' } };
  rows.forEach((p: any) => ws.addRow({ o: p.order_no, code: p.code, name: p.full_name, st: p.active ? 'Actif' : 'Retiré', d: p.done, e: p.expected, n: p.notes }));
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="JuryPro_${slug(c.name)}_participants.xlsx"`);
  await wb.xlsx.write(res);
  res.end();
});

exportRouter.get('/missing.pdf', async (req, res) => {
  const c = await load(req);
  const missing = await missingList(c.id);
  const rep = new Report(res, `JuryPro_${slug(c.name)}_evaluations_manquantes.pdf`, `Évaluations manquantes (${missing.length})`, subtitleOf(c));
  rep.p(`État au ${dt(new Date())}.`);
  if (missing.length)
    rep.table([{ header: 'Participant', width: 190 }, { header: 'Juré', width: 170 }, { header: 'État', width: 120 }],
      missing.map((x: any) => [nameOf(x), `${x.juror_name} (${x.username})`, x.state]));
  else rep.p('Aucune évaluation manquante : toutes les évaluations attendues ont été reçues.', { bold: true });
  rep.end();
});
