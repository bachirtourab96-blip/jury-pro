import { useState, type FormEvent } from 'react';
import { ImageField, Modal, errText, useAdminApi, useLoad, useToast } from './kit';

export function ParticipantsAdmin({ contest }: { contest: any }) {
  const call = useAdminApi();
  const toast = useToast();
  const { data, reload } = useLoad(() => call<any[]>(`/contests/${contest.id}/participants`), [contest.id]);
  const [edit, setEdit] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);
  const closed = contest.status === 'closed';
  const canDelete = !contest.locks.participants_delete;

  async function importFile(f: File) {
    const fd = new FormData();
    fd.append('file', f);
    setBusy(true);
    try {
      const r = await call(`/contests/${contest.id}/participants/import`, { method: 'POST', form: fd });
      toast(`${r.imported} participant(s) importé(s).`);
      reload();
    } catch (e) { toast(errText(e), 'error'); } finally { setBusy(false); }
  }
  async function del(p: any) {
    if (!confirm(`Supprimer ${p.code} ${p.full_name} ?`)) return;
    try { await call(`/contests/${contest.id}/participants/${p.id}`, { method: 'DELETE' }); toast('Participant supprimé.'); reload(); }
    catch (e) { toast(errText(e), 'error'); }
  }
  async function renumber() {
    if (!confirm(`Régénérer tous les numéros (${contest.code_prefix}-001, …) selon l'ordre de passage ?`)) return;
    try { await call(`/contests/${contest.id}/participants/renumber`, { method: 'POST' }); toast('Numérotation régénérée.'); reload(); }
    catch (e) { toast(errText(e), 'error'); }
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Participants ({data?.length ?? 0})</h2>
        <span className="badge badge-muted">{contest.display_mode === 'named' ? 'Mode nominatif : les jurés voient les noms' : 'Mode anonyme : les jurés ne voient que les numéros'}</span>
        <div className="spacer" />
        {!closed && <>
          <button className="btn btn-gold btn-sm" onClick={() => setEdit({})}>+ Ajouter</button>
          <label className="btn btn-ghost btn-sm">{busy ? 'Import…' : 'Importer Excel / CSV'}
            <input type="file" hidden accept=".csv,.xlsx,.txt" onChange={(e) => { e.target.files?.[0] && importFile(e.target.files[0]); e.target.value = ''; }} />
          </label>
          {canDelete && <button className="btn btn-ghost btn-sm" onClick={renumber}>Renuméroter</button>}
        </>}
      </div>
      <p className="muted small">Import : première ligne = en-têtes. Colonnes reconnues : <code>Nom</code>, <code>Passage</code> (ordre), <code>Code</code>, <code>Photo</code>, <code>Notes</code>. Sans code, la numérotation est automatique ({contest.code_prefix}-001…).</p>
      <table className="table">
        <thead><tr><th>Passage</th><th>Numéro</th><th>Nom</th><th>Photo</th><th className="num">Évaluations</th><th></th></tr></thead>
        <tbody>
          {(data ?? []).map((p) => (
            <tr key={p.id}>
              <td>{p.order_no}</td><td><code>{p.code}</code></td><td>{p.full_name || <span className="muted">—</span>}</td>
              <td>{p.photo_url ? <img src={p.photo_url} className="thumb" alt="" /> : '—'}</td>
              <td className="num">{p.evaluations}</td>
              <td className="row-actions">
                {!closed && <button className="btn btn-ghost btn-sm" onClick={() => setEdit(p)}>Modifier</button>}
                {canDelete && <button className="btn btn-ghost btn-sm danger" onClick={() => del(p)}>Supprimer</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {edit && <ParticipantModal contest={contest} p={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
    </section>
  );
}

function ParticipantModal({ contest, p, onClose, onSaved }: any) {
  const call = useAdminApi();
  const toast = useToast();
  const [f, setF] = useState({ full_name: p.full_name ?? '', order_no: p.order_no ?? '', code: p.code ?? '', photo_url: p.photo_url ?? null, notes: p.notes ?? '' });
  async function submit(e: FormEvent) {
    e.preventDefault();
    const body = { ...f, order_no: f.order_no ? Number(f.order_no) : undefined, code: f.code || undefined };
    try {
      if (p.id) await call(`/contests/${contest.id}/participants/${p.id}`, { method: 'PUT', body });
      else await call(`/contests/${contest.id}/participants`, { body });
      toast('Participant enregistré.');
      onSaved();
    } catch (x) { toast(errText(x), 'error'); }
  }
  return (
    <Modal title={p.id ? `Modifier ${p.code}` : 'Ajouter un participant'} onClose={onClose}>
      <form className="form-grid" onSubmit={submit}>
        <label className="field span2"><span>Nom complet</span><input value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} autoFocus /></label>
        <label className="field"><span>Ordre de passage</span><input type="number" min={1} value={f.order_no} onChange={(e) => setF({ ...f, order_no: e.target.value })} placeholder="Automatique" /></label>
        <label className="field"><span>Numéro</span><input value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} placeholder={`${contest.code_prefix}-00X (auto)`} /></label>
        <ImageField label="Photo" value={f.photo_url} onChange={(v) => setF({ ...f, photo_url: v })} />
        <label className="field"><span>Notes internes</span><textarea rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></label>
        <div className="form-actions span2"><button type="button" className="btn btn-ghost" onClick={onClose}>Annuler</button><button className="btn btn-gold">Enregistrer</button></div>
      </form>
    </Modal>
  );
}
