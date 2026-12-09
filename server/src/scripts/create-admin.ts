// Usage : APP_MODE=production DATABASE_URL=... npx tsx src/scripts/create-admin.ts <utilisateur> <mot_de_passe> "<Nom affiché>"
import { migrate, pool } from '../db.js';
import { hashPassword } from '../lib/auth.js';

const [username, password, name] = process.argv.slice(2);
if (!username || !password || password.length < 10) {
  console.error('Usage : create-admin <utilisateur> <mot_de_passe (10+ caractères)> "<Nom>"');
  process.exit(1);
}
await migrate();
await pool.query(
  `INSERT INTO admins(username,display_name,password_hash,org_id) VALUES ($1,$2,$3,NULL)
   ON CONFLICT (username) DO UPDATE SET password_hash=EXCLUDED.password_hash, active=true`,
  [username, name ?? username, await hashPassword(password)],
);
console.log(`Super-administrateur « ${username} » prêt.`);
await pool.end();
