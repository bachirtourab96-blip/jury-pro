import { useEffect, useState, type FormEvent } from 'react';
import type { Me } from './AdminApp';
import { ImageField, STATUS_LABEL, errText, useAdminApi, useToast } from './kit';

const empty = {
  name: '', code_prefix: 'P', description: '', organizer: '', category: '', event_date: '', location: '', status: 'draft',
  visible: true, logo_url: null as string | null, poster_url: null as string | null, display_mode: 'anonymous', show_photos: false,
  allow_decimals: false, max_jurors: '' as string | number, org_id: null as number | null,
};

export function ContestForm({ me, contest, onSaved }: { me: Me; contest?: any; onSaved: (c: any) => void }) {
  const call = useAdminApi();
  const toast = useToast();
  const [f, setF] = useState<any>(() => (contest ? { ...empty, ...contest, event_date: contest.event_date ?? '', max_jurors: contest.max_jurors ?? '' } : { ...empty }));
  const [orgs, setOrgs] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const locks = contest?.locks ?? {};
  const [newOrg, setNewOrg] = useState('');
  const [addingOrg, setAddingOrg] = useState(false);
  useEffect(() => {
    if (me.org_id !== null) return;
    call<any[]>('/organizations').then((list) => {
      setOrgs(list);
      // Une seule organisation : présélectionnée. Aucune : formulaire de création affiché.
      if (list.length === 1) setF((x: any) => ({ ...x, org_id: x.org_id ?? list[0].id }));
      if (list.length === 0) setAddingOrg(true);
    });
  }, []);

  async function createOrg() {
    try {
      const o = await call('/organizations', { body: { name: newOrg.trim() } });
      setOrgs([...orgs, o].sort((a, b) => a.name.localeCompare(b.name)));
      setF({ ...f, org_id: o.id, organizer: f.organizer || o.name });
      setNewOrg('');
      setAddingOrg(false);
      toast('Organisation créée.');
    } catch (x) {
      toast(errText(x), 'error');
    }
  }
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const body = {
      ...f, event_date: f.event_date || null, max_jurors: f.max_jurors ? Number(f.max_jurors) : null,
      org_id: f.org_id ? Number(f.org_id) : null, code_prefix: f.code_prefix || 'P',
    };
    for (const k of ['id', 'org_name', 'created_at', 'closed_at', 'final_ranking', 'final_ranking_at', 'results_published', 'evaluation_count', 'locks']) delete body[k];
    try {
      const c = contest ? await call(`/contests/${contest.id}`, { method: 'PUT', body }) : await call('/contests', { body });
      toast(contest ? 'Concours enregistré.' : 'Concours créé. Configurez maintenant sa grille de notation.');
      onSaved(c);
    } catch (x) {
      toast(errText(x), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="form-grid" onSubmit={submit}>
      {me.org_id === null && !contest && (
        <div className="field"><span>Organisation *</span>
          {!addingOrg ? (
            <select value={f.org_id ?? ''} onChange={(e) => (e.target.value === 'new' ? setAddingOrg(true) : setF({ ...f, org_id: e.target.value }))} required>
              <option value="">— Choisir —</option>
              {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              <option value="new">+ Nouvelle organisation…</option>
            </select>
          ) : (
            <div className="inline">
              <input value={newOrg} onChange={(e) => setNewOrg(e.target.value)} placeholder="Nom de l'organisation" aria-label="Nom de la nouvelle organisation" autoFocus />
              <button type="button" className="btn btn-gold btn-sm" disabled={newOrg.trim().length < 2} onClick={createOrg}>Créer</button>
              {orgs.length > 0 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAddingOrg(false)}>Annuler</button>}
            </div>
          )}
          {addingOrg && orgs.length === 0 && <small>Aucune organisation : créez d'abord celle qui organise ce concours.</small>}
        </div>
      )}
      <label className="field span2"><span>Nom du concours *</span><input value={f.name} onChange={set('name')} required minLength={2} name="name" /></label>
      <label className="field"><span>Préfixe des numéros</span><input value={f.code_prefix} onChange={(e) => setF({ ...f, code_prefix: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) })} maxLength={6} placeholder="DJU" /><small>Lettres et chiffres uniquement. Ex. DJU → DJU-001</small></label>
      <label className="field"><span>Organisateur</span><input value={f.organizer} onChange={set('organizer')} /></label>
      <label className="field"><span>Catégorie</span><input value={f.category} onChange={set('category')} placeholder="Humour, danse, chant…" /></label>
      <label className="field"><span>Date</span><input type="date" value={f.event_date} onChange={set('event_date')} /></label>
      <label className="field"><span>Lieu</span><input value={f.location} onChange={set('location')} /></label>
      <label className="field span2"><span>Description</span><textarea rows={3} value={f.description} onChange={set('description')} /></label>
      <ImageField label="Logo" value={f.logo_url} onChange={set('logo_url')} />
      <ImageField label="Affiche" value={f.poster_url} onChange={set('poster_url')} />
      <label className="field"><span>Statut</span>
        <select value={f.status} onChange={set('status')}>
          {Object.entries(STATUS_LABEL).filter(([k]) => contest || k === 'draft' || k === 'upcoming').map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <small>« Évaluations en cours » ouvre la notation aux jurés ; « Clôturé » la ferme.</small>
      </label>
      <label className="field check"><input type="checkbox" checked={f.visible} onChange={set('visible')} /><span>Visible sur la page d'accueil</span></label>
      <fieldset className="field span2 mode-box" disabled={locks.display_mode}>
        <legend>AFFICHAGE DES PARTICIPANTS {locks.display_mode && <span className="badge badge-muted">🔒 verrouillé (évaluations commencées)</span>}</legend>
        <label className="radio"><input type="radio" name="mode" checked={f.display_mode === 'anonymous'} onChange={() => setF({ ...f, display_mode: 'anonymous', show_photos: false })} /> Mode anonyme <small>— les jurés ne voient que les numéros</small></label>
        <label className="radio"><input type="radio" name="mode" checked={f.display_mode === 'named'} onChange={() => setF({ ...f, display_mode: 'named' })} /> Mode nominatif <small>— les jurés voient les noms</small></label>
        <label className="check"><input type="checkbox" checked={f.show_photos} disabled={f.display_mode !== 'named'} onChange={set('show_photos')} /> Afficher les photos (mode nominatif)</label>
      </fieldset>
      <label className="field check"><input type="checkbox" checked={f.allow_decimals} disabled={locks.allow_decimals} onChange={set('allow_decimals')} /><span>Autoriser les notes décimales (ex. 12,5)</span></label>
      <label className="field"><span>Nombre maximal de jurés</span><input type="number" min={1} value={f.max_jurors} onChange={set('max_jurors')} placeholder="Illimité" /></label>
      <div className="form-actions span2"><button className="btn btn-gold" disabled={busy}>{contest ? 'Enregistrer' : 'Créer le concours'}</button></div>
    </form>
  );
}
