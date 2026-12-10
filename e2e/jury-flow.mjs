/**
 * Démonstration / test de bout en bout du parcours juré + administration temps réel,
 * sur iPad et tablette Android émulés (TEST 18). Usage :
 *   APP_MODE=demo npm --prefix server run seed:demo && node e2e/jury-flow.mjs [http://localhost:4000] [dossier_captures]
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const BASE = process.argv[2] ?? 'http://localhost:4000';
const OUT = process.argv[3] ?? 'e2e/screenshots';
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, cond) => { results.push([name, !!cond]); console.log(`${cond ? '✔' : '✘'} ${name}`); if (!cond) process.exitCode = 1; };

const browser = await chromium.launch();

async function juryRun(deviceName, user, contestName, tag) {
  const ctx = await browser.newContext({ ...devices[deviceName] });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.goto(BASE);
  await page.getByText('Bienvenue sur').waitFor();
  await page.locator('.hcard:not(.skeleton)').first().waitFor();
  const cards = await page.locator('.hcard:not(.skeleton)').count();
  check(`[${tag}] TEST 1 — accueil : ${cards} concours affichés`, cards >= 3);
  await page.screenshot({ path: `${OUT}/${tag}-1-accueil.png` });

  await page.locator('.hcard', { hasText: contestName }).locator('[data-testid^="contest-"]').click();
  await page.getByRole('button', { name: 'SE CONNECTER' }).waitFor();
  check(`[${tag}] TEST 2/3 — sélection puis écran d'identification`, page.url().includes('/login'));
  await page.fill('input[name=username]', user);
  await page.fill('input[name=password]', 'faux');
  await page.getByRole('button', { name: 'SE CONNECTER' }).click();
  await page.getByText('Identifiant ou mot de passe incorrect. Veuillez réessayer.').waitFor();
  check(`[${tag}] message identifiants incorrects`, true);
  await page.fill('input[name=password]', 'Jury2026!');
  await page.screenshot({ path: `${OUT}/${tag}-2-identification.png` });
  await page.getByRole('button', { name: 'SE CONNECTER' }).click();
  await page.locator('.pcard').first().waitFor();
  await page.screenshot({ path: `${OUT}/${tag}-3-participants.png` });
  return { ctx, page };
}

// ---------- iPad : DJIB'UP (anonyme) ----------
const admin = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const ap = await admin.newPage();
await ap.goto(`${BASE}/admin/login`);
await ap.fill('input[name=username]', 'admin');
await ap.fill('input[name=password]', 'Admin2026!');
await ap.getByRole('button', { name: 'SE CONNECTER' }).click();
await ap.locator('.kpis').waitFor();
await ap.screenshot({ path: `${OUT}/admin-1-tableau-de-bord.png` });
await ap.goto(`${BASE}/admin/concours/1/evaluations`);
await ap.getByText('Suivi en temps réel').first().waitFor();
await ap.locator('.live-dot.on').waitFor({ timeout: 10000 });

const { ctx, page } = await juryRun('iPad Pro 11', 'jury1', "DJIB'UP", 'ipad');
const labels = await page.locator('.pcard-label').allTextContents();
check('[ipad] TEST 5 — mode anonyme : uniquement des numéros', labels.length === 8 && labels.every((l) => /^Participant DJU-\d{3}$/.test(l)));
check('[ipad] TEST 7 — liste complète (8 participants)', labels.length === 8);

await page.locator('[data-testid="participant-DJU-001"]').click();
await page.getByTestId('validate').waitFor();
check('[ipad] TEST 8 — page de notation du participant DJU-001', (await page.getByTestId('participant-label').textContent()) === 'Participant DJU-001');
const critLabels = await page.locator('.crit2-label').allTextContents();
check('[ipad] TEST 9 — grille DJIB\'UP (5 critères)', critLabels.length === 5 && critLabels[0].includes('Écriture humoristique'));
// Validation bloquée si champs vides
await page.getByTestId('validate').click();
check('[ipad] champs obligatoires signalés', (await page.locator('.crit2.invalid').count()) === 5);
// Dépassement du maximum
await page.getByTestId('score-1').fill('30');
check('[ipad] maximum respecté (30 > 25 signalé)', (await page.locator('.crit-error').first().textContent()).includes('25'));
await page.getByTestId('score-1').fill('-5');
check('[ipad] note négative impossible (signe retiré)', (await page.getByTestId('score-1').inputValue()) === '5');
const notes = ['22', '17', '18', '16', '12'];
for (const [i, v] of notes.entries()) await page.getByTestId(`score-${i + 1}`).fill(v);
check('[ipad] TEST 10 — total automatique 85', (await page.getByTestId('total').textContent()) === '85');
await page.screenshot({ path: `${OUT}/ipad-4-notation.png` });
await page.getByTestId('validate').click();
await page.getByText('Confirmez-vous cette évaluation ?', { exact: false }).waitFor();
await page.screenshot({ path: `${OUT}/ipad-5-confirmation.png` });
await page.getByTestId('confirm').click();
await page.getByTestId('transmitted-title').waitFor();
check('[ipad] TEST 11 — ÉVALUATION TRANSMISE AVEC SUCCÈS + accusé', (await page.getByTestId('transmitted-title').textContent()) === 'ÉVALUATION TRANSMISE AVEC SUCCÈS' && /^JP-/.test(await page.getByTestId('receipt').textContent()));
await page.screenshot({ path: `${OUT}/ipad-6-transmise.png` });

// TEST 12 : l'administration voit la ligne arriver en temps réel (sans recharger)
await ap.locator('tr', { hasText: 'DJU-001' }).filter({ hasText: 'Hassan Ali' }).first().waitFor({ timeout: 8000 });
check('Admin — TEST 12 — évaluation reçue en temps réel', true);
await ap.screenshot({ path: `${OUT}/admin-2-suivi-temps-reel.png` });

// TEST 14 : verrouillage
await page.goto(`${BASE}/c/1/participants`);
await page.locator('.pcard').first().waitFor();
check('[ipad] statut « Évaluation validée » sur la carte', (await page.locator('[data-testid="participant-DJU-001"] .pstatus').textContent()).includes('Évaluation validée'));
await page.locator('[data-testid="participant-DJU-001"]').click();
await page.locator('.alert-lock').waitFor();
check('[ipad] TEST 14 — évaluation verrouillée (champs désactivés, pas de bouton valider)', (await page.getByTestId('score-1').isDisabled()) && (await page.getByTestId('validate').count()) === 0);
await page.goBack();

// TEST 15 : participant suivant, puis tous les autres
await page.locator('[data-testid="participant-DJU-002"]').click();
for (let n = 2; n <= 8; n++) {
  await page.getByTestId('validate').waitFor();
  const lbl = await page.getByTestId('participant-label').textContent();
  if (n === 3) check('[ipad] TEST 15 — « Participant suivant » ouvre DJU-003', lbl === 'Participant DJU-003');
  for (let i = 1; i <= 5; i++) await page.getByTestId(`score-${i}`).fill(String(10 + (n % 5)));
  await page.getByTestId('validate').click();
  await page.getByTestId('confirm').click();
  await page.getByTestId('transmitted-title').waitFor();
  if (n < 8) await page.getByTestId('next').click();
}
await page.getByTestId('to-finish').click();
await page.getByText('FÉLICITATIONS !').waitFor();
await page.screenshot({ path: `${OUT}/ipad-7-felicitations.png` });
await page.getByTestId('finish').click();
await page.getByTestId('session-closed').waitFor();
check('[ipad] TEST 16 — fin de session enregistrée', true);
await ap.locator('tr', { hasText: 'Hassan Ali' }).locator('.jst-done').first().waitFor({ timeout: 8000 });
check('Admin — fin de session du juré signalée', true);
await ctx.close();

// ---------- Tablette Android : danse (nominatif), juré non autorisé ----------
const t2 = await browser.newContext({ ...devices['Galaxy Tab S4'] });
const p2 = await t2.newPage();
await p2.goto(BASE);
await p2.locator('.hcard', { hasText: 'Concours de danse' }).locator('[data-testid^="contest-"]').click();
await p2.fill('input[name=username]', 'jury2');
await p2.fill('input[name=password]', 'Jury2026!');
await p2.getByRole('button', { name: 'SE CONNECTER' }).click();
await p2.getByText("Vous n'êtes pas autorisé à accéder à ce concours. Veuillez contacter l'administration.").waitFor();
check('[android] TEST 4 — juré non affecté refusé', true);
await p2.screenshot({ path: `${OUT}/android-1-non-autorise.png` });
await t2.close();

const { ctx: c3, page: p3 } = await juryRun('Galaxy Tab S4', 'jury4', 'Concours de danse', 'android');
const named = await p3.locator('.pcard-label').allTextContents();
check('[android] TEST 6 — mode nominatif : noms affichés', named.includes('Troupe Ardo') && named.includes('Fatouma Hassan'));
await p3.locator('.pcard', { hasText: 'Troupe Daallo' }).click();
await p3.getByTestId('validate').waitFor();
const crit2 = await p3.locator('.crit2-label').allTextContents();
check('[android] TEST 9 — grille différente (danse : 6 critères dont Oui/Non)', crit2.length === 6 && (await p3.locator('.yesno').count()) === 1);
for (const [i, v] of ['25,5', '20', '17.5', '12', '9'].entries()) await p3.getByTestId(`score-${i + 1}`).fill(v);
await p3.getByRole('radio', { name: /Oui/ }).click();
check('[android] décimales + Oui/Non : total 89', (await p3.getByTestId('total').textContent()) === '89');
await p3.screenshot({ path: `${OUT}/android-2-notation-danse.png` });

// Mode hors connexion : l'évaluation est mise en file puis synchronisée
await c3.setOffline(true);
await p3.getByTestId('validate').click();
await p3.getByTestId('confirm').click();
await p3.getByText('ÉVALUATION ENREGISTRÉE SUR L’APPAREIL').waitFor();
check('[android] hors connexion : évaluation conservée sur l’appareil', true);
await p3.screenshot({ path: `${OUT}/android-3-hors-ligne.png` });
await c3.setOffline(false);
await p3.evaluate(() => window.dispatchEvent(new Event('online')));
await p3.getByText('ÉVALUATION TRANSMISE AVEC SUCCÈS').waitFor({ timeout: 20000 });
check('[android] synchronisation au retour du réseau + accusé de réception', /^JP-/.test(await p3.getByTestId('receipt').textContent()));
await c3.close();

// ---------- Arabe (RTL) + mode sombre ----------
const t4 = await browser.newContext({ ...devices['iPad Mini'], colorScheme: 'dark' });
const p4 = await t4.newPage();
await p4.goto(BASE);
await p4.locator('.lang-btn').first().click();
await p4.getByRole('option', { name: /العربية/ }).click();
await p4.locator('html[dir=rtl]').waitFor();
check('Interface arabe RTL', (await p4.evaluate(() => document.documentElement.dir)) === 'rtl');
await p4.screenshot({ path: `${OUT}/ipad-mini-arabe-sombre.png` });
await t4.close();

// ---------- Admin : résultats / exports ----------
await ap.goto(`${BASE}/admin/concours/1/resultats`);
await ap.getByText('Classement provisoire').waitFor();
await ap.screenshot({ path: `${OUT}/admin-3-resultats.png` });
await ap.goto(`${BASE}/admin/concours/1/criteres`);
await ap.getByText('Grille de notation').waitFor();
await ap.screenshot({ path: `${OUT}/admin-4-criteres.png` });
await ap.goto(`${BASE}/admin/jures`);
await ap.locator('table').first().waitFor();
await ap.screenshot({ path: `${OUT}/admin-5-jures.png` });
await ap.goto(`${BASE}/admin/concours/4/exports`);
const [dl] = await Promise.all([ap.waitForEvent('download'), ap.getByText('Rapport final du concours').click()]);
check('Admin — export PDF téléchargé', (await dl.suggestedFilename()).endsWith('.pdf'));
await dl.saveAs(`${OUT}/rapport_final_photo.pdf`);
const [dl2] = await Promise.all([ap.waitForEvent('download'), ap.getByText('Résultats Excel complets', { exact: false }).click()]);
check('Admin — export Excel téléchargé', (await dl2.suggestedFilename()).endsWith('.xlsx'));
await dl2.saveAs(`${OUT}/resultats_photo.xlsx`);

// ---------- Admin : création d'un concours, participant et juré (interface) ----------
await ap.goto(`${BASE}/admin/concours?new=1`);
await ap.fill('input[name=name]', 'Concours e2e');
await ap.selectOption('select[name=org]', { label: 'Organisation musicale' });
await ap.getByTestId('save-contest').click();
await ap.waitForURL(/\/admin\/concours\/\d+$/);
check('Admin — création de concours puis ouverture de sa configuration', true);
const newId = ap.url().match(/concours\/(\d+)/)[1];
await ap.goto(`${BASE}/admin/concours/${newId}/participants`);
await ap.getByTestId('add-participant').click();
await ap.fill('input[name=full_name]', 'Candidat e2e');
await ap.locator('.modal button.btn-gold').last().click();
await ap.locator('td', { hasText: 'Candidat e2e' }).first().waitFor();
check('Admin — ajout de participant (numéro automatique)', (await ap.locator('tr', { hasText: 'Candidat e2e' }).textContent()).includes('-001'));
await ap.goto(`${BASE}/admin/concours/${newId}/jures`);
await ap.getByTestId('add-juror').click();
await ap.locator('.modal input').first().fill('Juré e2e');
await ap.locator('.modal button.btn-gold').last().click();
await ap.locator('.credentials-table').waitFor();
check('Admin — création de juré : identifiants générés et affichés une fois', (await ap.locator('.credentials-table code').count()) >= 2);
await ap.screenshot({ path: `${OUT}/admin-6-identifiants.png` });

await browser.close();
const ok = results.filter((r) => r[1]).length;
console.log(`\n${ok}/${results.length} vérifications réussies`);
