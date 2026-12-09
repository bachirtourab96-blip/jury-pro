import { useEffect, useState } from 'react';
import { useApp } from '../lib/app';
import { ImageField, errText, useAdminApi, useLoad, useToast } from './kit';

export function Organizations() {
  const call = useAdminApi();
  const toast = useToast();
  const { reloadInfo } = useApp();
  const orgs = useLoad(() => call<any[]>('/organizations'), []);
  const admins = useLoad(() => call<any[]>('/admins'), []);
  const settings = useLoad(() => call('/settings'), []);
  const [name, setName] = useState('');
  const [a, setA] = useState({ username: '', display_name: '', password: '', org_id: '' });
  const [s, setS] = useState<any>(null);
  useEffect(() => { if (settings.data) setS(settings.data); }, [settings.data]);

  const run = async (fn: () => Promise<any>, ok: string) => { try { await fn(); toast(ok); } catch (e) { toast(errText(e), 'error'); } };
  return (
    <div className="page">
      <h1>Organisations · Administrateurs · Identité visuelle</h1>
      <div className="two-col">
        <section className="panel">
          <h2>Organisations</h2>
          <ul className="simple-list">{(orgs.data ?? []).map((o) => <li key={o.id}><strong>{o.name}</strong><span className="muted">{o.contests} concours</span></li>)}</ul>
          <div className="inline"><input placeholder="Nouvelle organisation" value={name} onChange={(e) => setName(e.target.value)} />
            <button className="btn btn-gold btn-sm" disabled={name.trim().length < 2} onClick={() => run(async () => { await call('/organizations', { body: { name } }); setName(''); orgs.reload(); }, 'Organisation créée.')}>Ajouter</button></div>
        </section>
        <section className="panel">
          <h2>Administrateurs</h2>
          <ul className="simple-list">{(admins.data ?? []).map((x) => <li key={x.id}><strong>{x.display_name}</strong> <code>{x.username}</code><span className="muted">{x.org_name ?? 'Super-administrateur'}</span></li>)}</ul>
          <div className="form-grid">
            <input placeholder="Identifiant" value={a.username} onChange={(e) => setA({ ...a, username: e.target.value })} />
            <input placeholder="Nom affiché" value={a.display_name} onChange={(e) => setA({ ...a, display_name: e.target.value })} />
            <input placeholder="Mot de passe (8+)" type="password" value={a.password} onChange={(e) => setA({ ...a, password: e.target.value })} />
            <select value={a.org_id} onChange={(e) => setA({ ...a, org_id: e.target.value })}><option value="">Super-administrateur (toutes organisations)</option>{(orgs.data ?? []).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
            <button className="btn btn-gold btn-sm span2" onClick={() => run(async () => { await call('/admins', { body: { ...a, org_id: a.org_id ? Number(a.org_id) : null } }); setA({ username: '', display_name: '', password: '', org_id: '' }); admins.reload(); }, 'Administrateur créé.')}>Créer l'administrateur</button>
          </div>
        </section>
      </div>
      {s && (
        <section className="panel">
          <h2>Identité visuelle de la plateforme</h2>
          <div className="form-grid">
            <label className="field"><span>Nom de la plateforme</span><input value={s.platform_name} onChange={(e) => setS({ ...s, platform_name: e.target.value })} /></label>
            <ImageField label="Logo" value={s.logo_url} onChange={(v) => setS({ ...s, logo_url: v })} />
            <label className="field"><span>Couleur principale (bleu nuit)</span><input type="color" value={s.primary_color} onChange={(e) => setS({ ...s, primary_color: e.target.value })} /></label>
            <label className="field"><span>Couleur d'accent (doré)</span><input type="color" value={s.accent_color} onChange={(e) => setS({ ...s, accent_color: e.target.value })} /></label>
            <div className="form-actions span2">
              <button className="btn btn-ghost" onClick={() => setS({ ...s, primary_color: '#0b1a33', accent_color: '#c9a227' })}>Couleurs par défaut</button>
              <button className="btn btn-gold" onClick={() => run(async () => { await call('/settings', { method: 'PUT', body: s }); reloadInfo(); }, 'Identité visuelle enregistrée.')}>Enregistrer</button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
