import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { fmtDate, useApp } from '../lib/app';
import { Icon, type IconName } from '../lib/ui';
import { ACCESS_LABEL, PasswordModal, type Me } from './AdminApp';
import { ImageField, Modal, errText, useAdminApi, useLoad, useToast } from './kit';
import { ORG_KINDS } from './Organizations';

const LANGS = [['fr', 'Français'], ['en', 'English'], ['ar', 'العربية']] as const;

/** K. Paramètres : une seule page, organisée en rubriques, sans réglage technique. */
export function Settings({ me }: { me: Me }) {
  const call = useAdminApi();
  const toast = useToast();
  const { reloadInfo, theme, toggleTheme } = useApp();
  const st = useLoad(() => call('/settings'), []);
  const [s, setS] = useState<any>(null);
  const [pw, setPw] = useState(false);
  useEffect(() => { if (st.data) setS(st.data); }, [st.data]);
  const isSuper = me.access === 'super';
  const ro = me.access === 'observer';
  async function saveSettings(patch?: any) {
    try { const r = await call('/settings', { method: 'PUT', body: { ...s, ...patch } }); setS(r); reloadInfo(); toast('Paramètres enregistrés.'); }
    catch (e) { toast(errText(e), 'error'); }
  }
  if (!s) return <div className="spinner" />;
  return (
    <div className="page settings">
      <nav className="settings-nav">
        {[['org', 'Organisation', 'building'], ['brand', 'Identité visuelle', 'star'], ['langs', 'Langues', 'globe'], ['access', 'Accès', 'users'],
          ['notif', 'Notifications', 'bell'], ['sec', 'Sécurité', 'shield'], ['display', 'Affichage', 'eye']].map(([id, l, ic]) => (
          <a key={id} href={`#s-${id}`} onClick={(e) => { e.preventDefault(); document.getElementById(`s-${id}`)?.scrollIntoView({ behavior: 'smooth' }); }}><Icon name={ic as IconName} size={16} /> {l}</a>
        ))}
      </nav>

      <Section id="org" icon="building" title="Informations de l'organisation">
        {me.org_id ? <OrgInfo id={me.org_id} ro={ro} /> : <p className="muted">Super-administrateur : chaque organisation se gère depuis <Link to="/admin/organisations">Organisations</Link> (nom, type, logo, contacts, activation).</p>}
      </Section>

      <Section id="brand" icon="star" title="Logo et identité visuelle de la plateforme">
        {!isSuper && <p className="muted small">Réservé au super-administrateur. Le logo de votre organisation se modifie dans la rubrique ci-dessus.</p>}
        <fieldset disabled={!isSuper} className="form-grid">
          <label className="field"><span>Nom de la plateforme</span><input value={s.platform_name} onChange={(e) => setS({ ...s, platform_name: e.target.value })} /></label>
          <ImageField label="Logo (remplace l'étoile JURY PRO)" value={s.logo_url} onChange={(v) => setS({ ...s, logo_url: v })} />
          <label className="field"><span>Couleur principale</span><input type="color" value={s.primary_color} onChange={(e) => setS({ ...s, primary_color: e.target.value })} /></label>
          <label className="field"><span>Couleur des boutons (or)</span><input type="color" value={s.accent_color} onChange={(e) => setS({ ...s, accent_color: e.target.value })} /></label>
          <label className="field span2"><span>Texte « À propos » de la page d'accueil</span><textarea rows={3} value={s.about_text} onChange={(e) => setS({ ...s, about_text: e.target.value })} placeholder="Texte par défaut si vide" /></label>
          {isSuper && <div className="form-actions span2"><button type="button" className="btn btn-ghost" onClick={() => setS({ ...s, primary_color: '#0d1442', accent_color: '#f5b800' })}>Couleurs d'origine</button><button type="button" className="btn btn-gold" onClick={() => saveSettings()}>Enregistrer</button></div>}
        </fieldset>
      </Section>

      <Section id="langs" icon="globe" title="Langues">
        <fieldset disabled={!isSuper} className="form-grid">
          <div className="field"><span>Langues proposées aux utilisateurs</span>
            <div className="chips">{LANGS.map(([k, l]) => (
              <label key={k} className="check chip"><input type="checkbox" checked={s.enabled_langs.includes(k)} onChange={(e) => setS({ ...s, enabled_langs: e.target.checked ? [...s.enabled_langs, k] : s.enabled_langs.filter((x: string) => x !== k) })} /> {l}</label>))}</div></div>
          <label className="field"><span>Langue par défaut</span>
            <select value={s.default_lang} onChange={(e) => setS({ ...s, default_lang: e.target.value })}>{LANGS.filter(([k]) => s.enabled_langs.includes(k)).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          {isSuper && <div className="form-actions span2"><button type="button" className="btn btn-gold" disabled={!s.enabled_langs.length} onClick={() => saveSettings()}>Enregistrer</button></div>}
        </fieldset>
      </Section>

      <Section id="access" icon="users" title="Gestion des accès">
        <AccessManager me={me} />
      </Section>

      <Section id="notif" icon="bell" title="Notifications">
        <p className="muted small">Notifications reçues dans la cloche de l'espace administrateur, en temps réel.</p>
        <fieldset disabled={!isSuper} className="toggles col">
          {[['notify_password_requests', 'Demande de mot de passe oublié par un juré'], ['notify_juror_finished', "Un juré termine sa session d'évaluation"],
            ['notify_contest_complete', 'Toutes les évaluations attendues d’un concours sont reçues']].map(([k, l]) => (
            <label key={k} className="switch"><input type="checkbox" checked={s[k]} onChange={(e) => saveSettings({ [k]: e.target.checked })} /><i /> {l}</label>
          ))}
        </fieldset>
      </Section>

      <Section id="sec" icon="shield" title="Sécurité">
        <ul className="sec-list">
          <li><Icon name="key" size={18} /> <span>Votre mot de passe</span><button className="btn btn-ghost btn-sm" onClick={() => setPw(true)}>Changer</button></li>
          <li><Icon name="clock" size={18} /> <span>Dernière connexion : {fmtDate(me.last_login_at)}</span></li>
          <li><Icon name="activity" size={18} /> <span>Toutes les actions importantes sont tracées</span><Link className="btn btn-ghost btn-sm" to="/admin/historique">Historique</Link></li>
          <li><Icon name="lock" size={18} /> <span>Évaluations validées verrouillées ; toute réouverture exige un motif et conserve l'ancienne version.</span></li>
          <li><Icon name="user" size={18} /> <span>Les jurés ne peuvent pas créer de compte ; leurs sessions expirent après 12 h, celles des administrateurs après 8 h.</span></li>
        </ul>
      </Section>

      <Section id="display" icon="eye" title="Préférences d'affichage">
        <div className="form-grid">
          <div className="field"><span>Mon thème</span><button type="button" className="btn btn-ghost" onClick={toggleTheme}><Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} /> {theme === 'dark' ? 'Passer en clair' : 'Passer en sombre'}</button></div>
          <label className="field"><span>Thème par défaut de la plateforme</span>
            <select value={s.default_theme} disabled={!isSuper} onChange={(e) => saveSettings({ default_theme: e.target.value })}><option value="light">Clair</option><option value="dark">Sombre</option></select></label>
        </div>
      </Section>
      {pw && <PasswordModal onClose={() => setPw(false)} />}
    </div>
  );
}

function Section({ id, icon, title, children }: { id: string; icon: IconName; title: string; children: ReactNode }) {
  return <section className="panel" id={`s-${id}`}><h2><Icon name={icon} /> {title}</h2>{children}</section>;
}

function OrgInfo({ id, ro }: { id: number; ro: boolean }) {
  const call = useAdminApi();
  const toast = useToast();
  const { data } = useLoad(() => call<any[]>('/organizations'), []);
  const [f, setF] = useState<any>(null);
  useEffect(() => { const o = data?.find((x) => x.id === id); if (o) setF(o); }, [data]);
  if (!f) return null;
  async function save(e: FormEvent) {
    e.preventDefault();
    try { await call(`/organizations/${id}`, { method: 'PUT', body: { name: f.name, kind: f.kind, description: f.description, logo_url: f.logo_url, email: f.email, phone: f.phone } }); toast('Organisation enregistrée.'); }
    catch (x) { toast(errText(x), 'error'); }
  }
  return (
    <form className="form-grid" onSubmit={save}>
      <fieldset disabled={ro} className="form-grid span2">
        <label className="field"><span>Nom</span><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label className="field"><span>Type</span><select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>{Object.entries(ORG_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <ImageField label="Logo de l'organisation" value={f.logo_url} onChange={(v) => setF({ ...f, logo_url: v })} />
        <label className="field"><span>E-mail</span><input value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
        <label className="field"><span>Téléphone</span><input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
        <label className="field span2"><span>Description</span><textarea rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
        {!ro && <div className="form-actions span2"><button className="btn btn-gold">Enregistrer</button></div>}
      </fieldset>
    </form>
  );
}

function AccessManager({ me }: { me: Me }) {
  const call = useAdminApi();
  const toast = useToast();
  const list = useLoad(() => (me.access === 'observer' ? Promise.resolve([]) : call<any[]>('/admins')), []);
  const orgs = useLoad(() => (me.access === 'super' ? call<any[]>('/organizations') : Promise.resolve([])), []);
  const [edit, setEdit] = useState<any | null>(null);
  if (me.access === 'observer') return <p className="muted">Vous disposez d'un accès en lecture seule.</p>;
  const roleOf = (a: any) => (a.org_id === null ? 'super' : a.role);
  async function toggle(a: any) {
    try { await call(`/admins/${a.id}`, { method: 'PUT', body: { active: !a.active } }); toast(a.active ? 'Compte désactivé.' : 'Compte réactivé.'); list.reload(); }
    catch (e) { toast(errText(e), 'error'); }
  }
  return (
    <>
      <p className="muted small">Rôles : <strong>Super-administrateur</strong> (toutes les organisations), <strong>Administrateur d'organisation</strong> (son organisation uniquement), <strong>Observateur</strong> (consultation seule). Les jurés sont gérés dans « Jurés ».</p>
      <div className="table-wrap"><table className="table">
        <thead><tr><th>Nom</th><th>Identifiant</th><th>Rôle</th>{me.access === 'super' && <th>Organisation</th>}<th>Dernière connexion</th><th></th></tr></thead>
        <tbody>{(list.data ?? []).map((a) => (
          <tr key={a.id} className={a.active ? '' : 'inactive'}>
            <td><strong>{a.display_name}</strong>{!a.active && <span className="badge badge-muted">désactivé</span>}</td><td><code>{a.username}</code></td>
            <td>{ACCESS_LABEL[roleOf(a) as keyof typeof ACCESS_LABEL]}</td>{me.access === 'super' && <td>{a.org_name ?? '—'}</td>}
            <td>{fmtDate(a.last_login_at)}</td>
            <td className="row-actions">{a.id !== me.id && <><button className="btn btn-ghost btn-sm" onClick={() => setEdit(a)}><Icon name="edit" size={15} /> Modifier</button>
              <button className={`btn btn-ghost btn-sm ${a.active ? 'danger' : ''}`} onClick={() => toggle(a)}>{a.active ? 'Désactiver' : 'Réactiver'}</button></>}</td>
          </tr>))}</tbody>
      </table></div>
      <div className="form-actions"><button className="btn btn-gold btn-sm" onClick={() => setEdit({})} data-testid="add-admin"><Icon name="plus" size={16} /> Nouveau compte</button></div>
      {edit && <AdminModal me={me} a={edit} orgs={orgs.data ?? []} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); list.reload(); }} />}
    </>
  );
}

function AdminModal({ me, a, orgs, onClose, onSaved }: any) {
  const call = useAdminApi();
  const toast = useToast();
  const [f, setF] = useState({ display_name: a.display_name ?? '', username: a.username ?? '', password: '', role: a.org_id === null && a.id ? 'super' : a.role ?? 'admin', org_id: a.org_id ?? (me.org_id ?? '') });
  async function submit(e: FormEvent) {
    e.preventDefault();
    const body: any = { display_name: f.display_name, username: f.username, role: f.role === 'super' ? 'admin' : f.role, org_id: f.role === 'super' ? null : f.org_id ? Number(f.org_id) : null };
    if (f.password) body.password = f.password;
    try { a.id ? await call(`/admins/${a.id}`, { method: 'PUT', body }) : await call('/admins', { body }); toast('Compte enregistré.'); onSaved(); }
    catch (x) { toast(errText(x), 'error'); }
  }
  return (
    <Modal title={a.id ? `Modifier ${a.display_name}` : 'Nouveau compte administrateur'} onClose={onClose}>
      <form className="form-grid" onSubmit={submit}>
        <label className="field"><span>Nom affiché *</span><input value={f.display_name} onChange={(e) => setF({ ...f, display_name: e.target.value })} required /></label>
        <label className="field"><span>Identifiant *</span><input value={f.username} onChange={(e) => setF({ ...f, username: e.target.value.trim() })} required pattern="[A-Za-z0-9._\-]{3,50}" /></label>
        <label className="field"><span>Rôle</span><select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
          {me.access === 'super' && <option value="super">Super-administrateur</option>}<option value="admin">Administrateur d'organisation</option><option value="observer">Observateur (lecture seule)</option></select></label>
        {me.access === 'super' && f.role !== 'super' && (
          <label className="field"><span>Organisation *</span><select value={f.org_id} onChange={(e) => setF({ ...f, org_id: e.target.value })} required>
            <option value="">— Choisir —</option>{orgs.map((o: any) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
        )}
        <label className="field span2"><span>{a.id ? 'Nouveau mot de passe (laisser vide pour ne pas changer)' : 'Mot de passe initial * (10 caractères minimum)'}</span>
          <input type="text" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} minLength={10} required={!a.id} autoComplete="new-password" /></label>
        <div className="form-actions span2"><button type="button" className="btn btn-ghost" onClick={onClose}>Annuler</button><button className="btn btn-gold">Enregistrer</button></div>
      </form>
    </Modal>
  );
}
