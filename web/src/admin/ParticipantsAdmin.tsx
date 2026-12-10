import { useState, type FormEvent } from 'react';
import { Icon } from '../lib/ui';
import { ImageField, Modal, errText, exportFile, useAdminApi, useLoad, useToast } from './kit';

/** D. Participants : ajout, import en masse, numéros automatiques, ordre de passage, retrait. */
export function ParticipantsAdmin({ contest, onChange }: { contest: any; onChange?: () => void }) {
  const call = useAdminApi();
  const toast = useToast();
  const { data, reload } = useLoad(() => call<any[]>(`/contests/${contest.id}/participants`), [contest.id]);
  const [edit, setEdit] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState('');
  const [st, setSt] = useState<'all' | 'active' | 'inactive'>('all');
  const closed = contest.status === 'closed';
  const started = contest.locks.participants_delete;
  const done = () => { reload(); onChange?.(); };

  async function run(fn: () => Promise<any>, ok: string) {
    try { await fn(); toast(ok); done(); } catch (e) { toast(errText(e), 'error'); }
  }
  async function importFile(f: File) {
    const fd = new FormData();
    fd.append('file', f);
    setBusy(true);
    try {
      const r = await call(`/contests/${contest.id}/participants/import`, { method: 'POST', form: fd });
      toast(`${r.imported} participant(s) importé(s).`);
      done();
    } catch (e) { toast(errText(e), 'error'); } finally { setBusy(false); }
  }
  const del = (p: any) => confirm(`Supprimer définitivement ${p.code} ${p.full_name} ?`) &&
    run(() => call(`/contests/${contest.id}/participants/${p.id}`, { method: 'DELETE' }), 'Participant supprimé.');
  const toggle = (p: any) => (!p.active || confirm(`Retirer ${p.code} du concours ? Il ne sera plus proposé aux jurés ni classé. Ses évaluations éventuelles sont conservées dans l'historique.`)) &&
    run(() => call(`/contests/${contest.id}/participants/${p.id}`, { method: 'PUT', body: { ...p, active: !p.active } }), p.active ? 'Participant retiré.' : 'Participant réintégré.');
  const renumber = () => confirm(`Régénérer tous les numéros (${contest.code_prefix}-001, …) selon l'ordre de passage ?`) &&
    run(() => call(`/contests/${contest.id}/participants/renumber`, { method: 'POST' }), 'Numérotation régénérée.');
  async function move(i: number, d: number) {
    const ids = (data ?? []).map((p) => p.id);
    const [x] = ids.splice(i, 1);
    ids.splice(i + d, 0, x);
    await run(() => call(`/contests/${contest.id}/participants/reorder`, { body: { ids } }), 'Ordre de passage mis à jour.');
  }

  const all = data ?? [];
  const list = all.filter((p) => (st === 'all' || (st === 'active' ? p.active : !p.active)) && `${p.code} ${p.full_name} ${p.order_no}`.toLowerCase().includes(q.toLowerCase()));
  const filtering = !!q || st !== 'all';
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Participants <span className="tab-n">{all.filter((p) => p.active).length}</span></h2>
        <span className="badge badge-muted">{contest.display_mode === 'named' ? 'Nominatif : les jurés voient les noms' : 'Anonyme : les jurés ne voient que « Participant 001 »'}</span>
        <div className="spacer" />
        {!closed && <>
          <button className="btn btn-gold btn-sm" onClick={() => setEdit({})} data-testid="add-participant"><Icon name="plus" size={16} /> Ajouter</button>
          <label className="btn btn-ghost btn-sm"><Icon name="upload" size={16} /> {busy ? 'Import…' : 'Importer Excel / CSV'}
            <input type="file" hidden accept=".csv,.xlsx,.txt" onChange={(e) => { e.target.files?.[0] && importFile(e.target.files[0]); e.target.value = ''; }} data-testid="import-participants" />
          </label>
        </>}
        <button className="btn btn-ghost btn-sm" onClick={() => exportFile(`/contests/${contest.id}/export/participants.xlsx`).catch((e) => toast(errText(e), 'error'))}><Icon name="download" size={16} /> Liste Excel</button>
      </div>
      <p className="muted small">Import : une ligne par participant, en-têtes <code>Nom</code>, <code>Passage</code>, <code>Code</code>, <code>Photo</code>, <code>Notes</code> (seul le nom est utile). Les numéros sont attribués automatiquement ({contest.code_prefix}-001…).</p>
      <div className="list-tools">
        <div className="searchbar small"><Icon name="search" size={18} /><input type="search" placeholder="Rechercher…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="pill-select" value={st} onChange={(e) => setSt(e.target.value as any)} aria-label="Statut">
          <option value="all">Tous les statuts</option><option value="active">Actifs</option><option value="inactive">Retirés</option>
        </select>
        {!started && !closed && all.length > 0 && <button className="btn btn-ghost btn-sm" onClick={renumber}>Renuméroter</button>}
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Passage</th><th>Numéro</th><th>Nom</th><th>Statut</th><th className="num">Évaluations</th><th></th></tr></thead>
          <tbody>
            {list.map((p, i) => (
              <tr key={p.id} className={p.active ? '' : 'inactive'}>
                <td><div className="order-cell">
                  {!closed && !filtering && <><button className="icon-btn sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Monter">↑</button>
                    <button className="icon-btn sm" disabled={i === list.length - 1} onClick={() => move(i, 1)} aria-label="Descendre">↓</button></>}
                  <strong>{p.order_no}</strong></div></td>
                <td><code>{p.code}</code></td>
                <td><div className="name-cell">{p.photo_url && <img src={p.photo_url} className="thumb" alt="" />}{p.full_name || <span className="muted">—</span>}</div></td>
                <td>{p.active ? <span className="badge status-ongoing">Actif</span> : <span className="badge badge-muted">Retiré</span>}</td>
                <td className="num">{p.evaluations}/{p.expected}</td>
                <td className="row-actions">
                  {!closed && <button className="btn btn-ghost btn-sm" onClick={() => setEdit(p)}><Icon name="edit" size={15} /> Modifier</button>}
                  {!closed && (started || p.evaluations > 0
                    ? <button className={`btn btn-ghost btn-sm ${p.active ? 'danger' : ''}`} onClick={() => toggle(p)}>{p.active ? 'Retirer' : 'Réintégrer'}</button>
                    : <button className="btn btn-ghost btn-sm danger" onClick={() => del(p)} aria-label={`Supprimer ${p.code}`}><Icon name="trash" size={15} /></button>)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data && !all.length && <div className="empty">Aucun participant. Ajoutez-les un par un ou importez une liste Excel / CSV.</div>}
      {edit && <ParticipantModal contest={contest} p={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); done(); }} />}
    </section>
  );
}

function ParticipantModal({ contest, p, onClose, onSaved }: any) {
  const call = useAdminApi();
  const toast = useToast();
  const [f, setF] = useState({ full_name: p.full_name ?? '', order_no: p.order_no ?? '', code: p.code ?? '', photo_url: p.photo_url ?? null, notes: p.notes ?? '' });
  const [again, setAgain] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    const body = { ...f, order_no: f.order_no ? Number(f.order_no) : undefined, code: f.code || undefined };
    try {
      if (p.id) await call(`/contests/${contest.id}/participants/${p.id}`, { method: 'PUT', body });
      else await call(`/contests/${contest.id}/participants`, { body });
      toast('Participant enregistré.');
      if (again && !p.id) setF({ full_name: '', order_no: '', code: '', photo_url: null, notes: '' });
      else onSaved();
    } catch (x) { toast(errText(x), 'error'); }
  }
  return (
    <Modal title={p.id ? `Modifier ${p.code}` : 'Ajouter un participant'} onClose={p.id ? onClose : onSaved}>
      <form className="form-grid" onSubmit={submit}>
        <label className="field span2"><span>Nom complet</span><input value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} autoFocus name="full_name" /></label>
        <label className="field"><span>Passage n°</span><input type="number" min={1} value={f.order_no} onChange={(e) => setF({ ...f, order_no: e.target.value })} placeholder="Automatique" /></label>
        <label className="field"><span>Numéro</span><input value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} placeholder={`${contest.code_prefix}-00X (auto)`} disabled={!!p.id && contest.locks.participants_delete} /></label>
        <ImageField label="Photo" value={f.photo_url} onChange={(v) => setF({ ...f, photo_url: v })} />
        <label className="field"><span>Notes internes</span><textarea rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></label>
        <div className="form-actions span2">
          {!p.id && <label className="check small"><input type="checkbox" checked={again} onChange={(e) => setAgain(e.target.checked)} /> Enchaîner les ajouts</label>}
          <div className="spacer" />
          <button type="button" className="btn btn-ghost" onClick={p.id ? onClose : onSaved}>Fermer</button><button className="btn btn-gold">Enregistrer</button>
        </div>
      </form>
    </Modal>
  );
}
