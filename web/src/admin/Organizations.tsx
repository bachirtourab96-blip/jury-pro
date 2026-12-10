import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../lib/ui';
import type { Me } from './AdminApp';
import { Empty, ImageField, Modal, errText, useAdminApi, useLoad, useToast } from './kit';

export const ORG_KINDS: Record<string, string> = {
  ministere: 'Ministère', institution: 'Institution', association: 'Association', ong: 'ONG', ecole: 'École',
  universite: 'Université', entreprise: 'Entreprise', agence: 'Agence événementielle', independant: 'Organisateur indépendant',
};

/** B. Organisations : chacune garde ses propres données et son espace de gestion. */
export function Organizations({ me }: { me: Me }) {
  const call = useAdminApi();
  const toast = useToast();
  const { data, reload } = useLoad(() => call<any[]>('/organizations'), []);
  const [edit, setEdit] = useState<any | null>(null);
  const [q, setQ] = useState('');
  const isSuper = me.access === 'super';

  async function toggle(o: any) {
    if (o.active && !confirm(`Désactiver « ${o.name} » ? Ses concours disparaîtront de l'accueil et ses jurés et administrateurs ne pourront plus se connecter. Aucune donnée n'est supprimée.`)) return;
    try { await call(`/organizations/${o.id}`, { method: 'PUT', body: { active: !o.active } }); toast(o.active ? 'Organisation désactivée.' : 'Organisation réactivée.'); reload(); }
    catch (e) { toast(errText(e), 'error'); }
  }
  const list = (data ?? []).filter((o) => `${o.name} ${ORG_KINDS[o.kind]}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="page">
      <div className="page-head">
        <div className="searchbar small"><Icon name="search" size={18} /><input type="search" placeholder="Rechercher une organisation…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="spacer" />
        {isSuper && <button className="btn btn-gold" onClick={() => setEdit({})} data-testid="add-org"><Icon name="plus" size={18} /> Nouvelle organisation</button>}
      </div>
      {data && !list.length && <Empty>Aucune organisation.</Empty>}
      <div className="org-grid">
        {list.map((o) => (
          <article key={o.id} className={`org-card ${o.active ? '' : 'inactive'}`}>
            <div className="org-top">
              {o.logo_url ? <img src={o.logo_url} alt="" /> : <span className="org-ph"><Icon name="building" size={26} /></span>}
              <div className="grow"><h3>{o.name}</h3><small>{ORG_KINDS[o.kind] ?? o.kind}</small></div>
              <span className={`badge ${o.active ? 'status-ongoing' : 'badge-muted'}`}>{o.active ? 'Active' : 'Désactivée'}</span>
            </div>
            {o.description && <p className="muted small">{o.description}</p>}
            <div className="org-nums">
              <span><strong>{o.contests}</strong> concours</span><span><strong>{o.ongoing}</strong> en cours</span>
              <span><strong>{o.jurors}</strong> jurés</span><span><strong>{o.admins}</strong> admin.</span>
            </div>
            {(o.email || o.phone) && <small className="muted">{[o.email, o.phone].filter(Boolean).join(' · ')}</small>}
            <div className="org-actions">
              <Link className="btn btn-ghost btn-sm" to={`/admin/concours?org=${o.id}`}><Icon name="trophy" size={16} /> Ses concours</Link>
              <button className="btn btn-ghost btn-sm" onClick={() => setEdit(o)}><Icon name="edit" size={16} /> Modifier</button>
              {isSuper && <button className={`btn btn-ghost btn-sm ${o.active ? 'danger' : ''}`} onClick={() => toggle(o)}>{o.active ? 'Désactiver' : 'Réactiver'}</button>}
            </div>
          </article>
        ))}
      </div>
      {edit && <OrgModal org={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
    </div>
  );
}

export function OrgModal({ org, onClose, onSaved }: { org: any; onClose: () => void; onSaved: (o: any) => void }) {
  const call = useAdminApi();
  const toast = useToast();
  const [f, setF] = useState({ name: org.name ?? '', kind: org.kind ?? 'association', description: org.description ?? '', logo_url: org.logo_url ?? null, email: org.email ?? '', phone: org.phone ?? '' });
  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      const o = org.id ? await call(`/organizations/${org.id}`, { method: 'PUT', body: f }) : await call('/organizations', { body: f });
      toast(org.id ? 'Organisation enregistrée.' : 'Organisation créée.');
      onSaved(o);
    } catch (x) { toast(errText(x), 'error'); }
  }
  return (
    <Modal title={org.id ? `Modifier ${org.name}` : 'Nouvelle organisation'} onClose={onClose}>
      <form className="form-grid" onSubmit={submit}>
        <label className="field span2"><span>Nom *</span><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required minLength={2} autoFocus name="org-name" /></label>
        <label className="field"><span>Type</span>
          <select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>{Object.entries(ORG_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <ImageField label="Logo" value={f.logo_url} onChange={(v) => setF({ ...f, logo_url: v })} />
        <label className="field"><span>E-mail</span><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
        <label className="field"><span>Téléphone</span><input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
        <label className="field span2"><span>Description</span><textarea rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
        <div className="form-actions span2"><button type="button" className="btn btn-ghost" onClick={onClose}>Annuler</button><button className="btn btn-gold">Enregistrer</button></div>
      </form>
    </Modal>
  );
}
