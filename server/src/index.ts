import { createApp } from './app.js';
import { config } from './config.js';
import { migrate, one, pool } from './db.js';
import { hashPassword } from './lib/auth.js';

await migrate();

/**
 * Premier démarrage sans terminal (ex. Railway depuis un téléphone) :
 * si ADMIN_USERNAME et ADMIN_PASSWORD sont définis et qu'aucun administrateur n'existe,
 * le super-administrateur est créé. Sans effet ensuite.
 */
const u = process.env.ADMIN_USERNAME?.trim();
const p = process.env.ADMIN_PASSWORD;
if (u && p) {
  const exists = await one(`SELECT 1 FROM admins LIMIT 1`);
  if (!exists) {
    if (p.length < 10) throw new Error('ADMIN_PASSWORD : 10 caractères minimum.');
    await pool.query(`INSERT INTO admins(username,display_name,password_hash,org_id) VALUES ($1,$2,$3,NULL)`, [u, 'Super-administrateur', await hashPassword(p)]);
    console.log(`Super-administrateur « ${u} » créé.`);
  }
}

// Démonstration en ligne : charge automatiquement le jeu de démo si la base démo est vide.
if (config.mode === 'demo' && process.env.AUTO_SEED_DEMO === '1' && !(await one(`SELECT 1 FROM contests LIMIT 1`))) {
  const { seedDemo } = await import('./scripts/seed-demo.js');
  await seedDemo();
  console.log('Jeu de démonstration chargé.');
}

createApp().listen(config.port, '0.0.0.0', () => {
  console.log(`JURY PRO [${config.mode.toUpperCase()}] — port ${config.port}`);
});
