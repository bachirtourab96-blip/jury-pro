import { useEffect, useState, type FormEvent } from 'react';
import type { Me } from './AdminApp';
import { ImageField, STATUS_LABEL, errText, useAdminApi, useToast } from './kit';
import { OrgModal } from './Organizations';

const CATEGORIES = ['Humour', 'Danse', 'Chant', 'Musique', 'Théâtre', 'Photographie', 'Cinéma', 'Arts plastiques', 'Poésie / Slam', 'Concours scolaire', 'Sport', 'Appel à projets'];
const EDITABLE = ['name', 'code_prefix', 'description', 'organizer', 'category', 'event_date', 'end_date', 'location', 'status', 'visible', 'logo_url', 'poster_url', 'display_mode', 'show_photos', 'max_jurors'];

const empty = {
  name: '', code_prefix: '', description: '', organizer: '', category: '', event_date: '', end_date: '', location: '', status: 'draft',
  visible: true, logo_url: null as string | null, poster_url: null as string | null, display_mode: 'anonymous', show_photos: false,
  max_jurors: '' as string | number, org_id: null as number | null,
};

/** Formulaire concours : l'essentiel d'abord, les options avancées repliées. */
export function ContestForm({ me, contest, defaultOrg, onSaved }: { me: Me; contest?: any; defaultOrg?: number | null; onSaved: (c: any) => void }) {
  const call = useAdminApi();
  const toast = useToast();
  const [f, setF] = useState<any>(() => (contest
    ? { ...empty, ...contest, event_date: contest.event_date ?? '', end_date: contest.end_date ?? '', max_jurors: contest.max_jurors ?? '' }
    : { ...empty, org_id: defaultOrg ?? null }));
  const [orgs, setOrgs] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [newOrg, setNewOrg] = useState(false);
  const locks = contest?.locks ?? {};
  const isSuper = me.access === 'super';
  useEffect(() => {
    if (!isSuper || contest) return;
    call<any[]>('/organizations').then((list) => {
      const act = list.filter((o) => o.active);
      setOrgs(act);
      if (act.length === 1) setF((x: any) => ({ ...x, org_id: x.org_id ?? act[0].id }));
    });
  }, []);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const body: any = Object.fromEntries(EDITABLE.map((k) => [k, f[k]]));
    Object.assign(body, {
      event_date: f.event_date || null, end_date: f.end_date || null, max_jurors: f.max_jurors ? Number(f.max_jurors) : null,
      code_prefix: f.code_prefix || undefined,
    });
    if (!contest) body.org_id = f.org_id ? Number(f.org_id) : null;
    try {
      const c = contest ? await call(`/contests/${contest.id}`, { method: 'PUT', body }) : await call('/contests', { body });
      toast(contest ? 'Concours enregistré.' : 'Concours créé : configurez maintenant ses participants, jurés et critères.');
      onSaved(c);
    } catch (x) {
      toast(errText(x), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
    <form className="form-grid" onSubmit={submit}>
      <label className="field span2"><span>Nom du concours *</span><input value={f.name} onChange={set('name')} required minLength={2} name="name" placeholder="Ex. DJIB'UP 2027" /></label>
      {isSuper && !contest && (
        <div className="field"><span>Organisation *</span>
          <select value={f.org_id ?? ''} onChange={(e) => (e.target.value === 'new' ? setNewOrg(true) : setF({ ...f, org_id: e.target.value }))} required name="org">
            <option value="">— Choisir —</option>
            {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            <option value="new">+ Nouvelle organisation…</option>
          </select>
          {!orgs.length && <small>Aucune organisation : choisissez « Nouvelle organisation ».</small>}
        </div>
      )}
      <label className="field"><span>Catégorie</span>
        <input list="jp-categories" value={f.category} onChange={set('category')} placeholder="Humour, danse, chant…" />
        <datalist id="jp-categories">{CATEGORIES.map((c) => <option key={c} value={c} />)}</datalist>
      </label>
      <label className="field"><span>Date de début</span><input type="date" value={f.event_date} onChange={set('event_date')} /></label>
      <label className="field"><span>Date de fin</span><input type="date" value={f.end_date} min={f.event_date || undefined} onChange={set('end_date')} /></label>
      <label className="field"><span>Lieu</span><input value={f.location} onChange={set('location')} /></label>
      <label className="field"><span>Statut</span>
        <select value={f.status} onChange={set('status')}>
          {Object.entries(STATUS_LABEL).filter(([k]) => contest || k === 'draft' || k === 'upcoming').map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <label className="field"><span>Visibilité</span>
        <select value={f.visible ? '1' : '0'} onChange={(e) => setF({ ...f, visible: e.target.value === '1' })}>
          <option value="1">Public — affiché sur l'accueil</option>
          <option value="0">Privé — accessible par lien uniquement</option>
        </select>
      </label>
      <label className="field span2"><span>Description courte</span><textarea rows={2} value={f.description} onChange={set('description')} /></label>
      <ImageField label="Logo" value={f.logo_url} onChange={set('logo_url')} />
      <ImageField label="Affiche (page d'accueil et connexion)" value={f.poster_url} onChange={set('poster_url')} />

      <details className="span2 advanced" open={!!contest}>
        <summary>Options du concours</summary>
        <div className="form-grid">
          <fieldset className="field span2 mode-box" disabled={locks.display_mode}>
            <legend>Affichage des participants aux jurés {locks.display_mode && <span className="badge badge-muted">🔒 verrouillé</span>}</legend>
            <label className="radio"><input type="radio" name="mode" checked={f.display_mode === 'anonymous'} onChange={() => setF({ ...f, display_mode: 'anonymous', show_photos: false })} /> Anonyme <small>— « Participant 001 »</small></label>
            <label className="radio"><input type="radio" name="mode" checked={f.display_mode === 'named'} onChange={() => setF({ ...f, display_mode: 'named' })} /> Nominatif <small>— nom du participant</small></label>
            <label className="check"><input type="checkbox" checked={f.show_photos} disabled={f.display_mode !== 'named'} onChange={set('show_photos')} /> Afficher les photos</label>
          </fieldset>
          <label className="field"><span>Organisateur affiché</span><input value={f.organizer} onChange={set('organizer')} placeholder="Par défaut : l'organisation" /></label>
          <label className="field"><span>Préfixe des numéros</span><input value={f.code_prefix} onChange={(e) => setF({ ...f, code_prefix: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) })} placeholder="Automatique (ex. DJI)" disabled={locks.participants_delete} /><small>DJU → DJU-001, DJU-002…</small></label>
          <label className="field"><span>Nombre maximal de jurés</span><input type="number" min={1} value={f.max_jurors} onChange={set('max_jurors')} placeholder="Illimité" /></label>
        </div>
      </details>
      <div className="form-actions span2"><button className="btn btn-gold" disabled={busy} data-testid="save-contest">{contest ? 'Enregistrer' : 'Créer et configurer'}</button></div>
    </form>
    {newOrg && <OrgModal org={{}} onClose={() => setNewOrg(false)} onSaved={(o) => { setOrgs([...orgs, o]); setF({ ...f, org_id: o.id }); setNewOrg(false); }} />}
    </>
  );
}
