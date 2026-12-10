import { useState } from 'react';
import { fmtDate } from '../lib/app';
import { Icon } from '../lib/ui';
import type { Me } from './AdminApp';
import { CredentialsModal, ImportJurorsButton, JurorModal } from './Jurors';
import { Modal, errText, useAdminApi, useLive, useLoad, useToast } from './kit';

/** Jurés du concours : affectation, retrait, création et import directement depuis le concours. */
export function ContestJurors({ contest, me, onChange }: { contest: any; me: Me; onChange?: () => void }) {
  const call = useAdminApi();
  const toast = useToast();
  const assigned = useLoad(() => call<any[]>(`/contests/${contest.id}/jurors`), [contest.id]);
  const all = useLoad(() => call<any[]>('/jurors'), []);
  const [creating, setCreating] = useState(false);
  const [picking, setPicking] = useState(false);
  const [creds, setCreds] = useState<any[] | null>(null);
  useLive((_t, d) => d.contestId === contest.id && assigned.reload(), [contest.id]);
  const refresh = () => { assigned.reload(); all.reload(); onChange?.(); };
  const ids = new Set((assigned.data ?? []).map((j) => j.id));
  const candidates = (all.data ?? []).filter((j) => !ids.has(j.id) && j.active && (me.access === 'super' ? true : j.org_id === contest.org_id));
  const closed = contest.status === 'closed';

  async function remove(j: any) {
    if (!confirm(`Retirer ${j.display_name} de « ${contest.name} » ? Son compte reste actif pour ses autres concours.`)) return;
    try { await call(`/contests/${contest.id}/jurors/${j.id}`, { method: 'DELETE' }); toast('Juré retiré du concours.'); refresh(); }
    catch (e) { toast(errText(e), 'error'); }
  }
  async function reset(j: any) {
    if (!confirm(`Générer un nouveau mot de passe pour ${j.display_name} ? L'ancien ne fonctionnera plus.`)) return;
    try { const r = await call(`/jurors/${j.id}/reset-password`, { body: {} }); setCreds([{ display_name: j.display_name, username: r.username, password: r.password }]); }
    catch (e) { toast(errText(e), 'error'); }
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Jurés du concours <span className="tab-n">{assigned.data?.length ?? 0}{contest.max_jurors ? ` / ${contest.max_jurors}` : ''}</span></h2>
        <div className="spacer" />
        {!closed && <>
          <button className="btn btn-ghost btn-sm" onClick={() => setPicking(true)} disabled={!candidates.length}><Icon name="users" size={16} /> Affecter des jurés existants</button>
          <ImportJurorsButton me={me} contest={contest} onDone={(list) => { setCreds(list); refresh(); }} />
          <button className="btn btn-gold btn-sm" onClick={() => setCreating(true)} data-testid="add-juror"><Icon name="plus" size={16} /> Nouveau juré</button>
        </>}
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Juré</th><th>Identifiant</th><th>Progression</th><th>Dernière activité</th><th>Statut</th><th></th></tr></thead>
          <tbody>
            {(assigned.data ?? []).map((j) => {
              const pct = j.total ? Math.round((j.validated / j.total) * 100) : 0;
              return (
                <tr key={j.id} className={j.active ? '' : 'inactive'}>
                  <td><strong>{j.display_name}</strong></td>
                  <td><code>{j.username}</code></td>
                  <td style={{ minWidth: 170 }}>{j.validated}/{j.total}<div className="progress"><div className="progress-fill" style={{ width: `${pct}%` }} /></div></td>
                  <td>{j.connected ? <span className="badge status-ongoing">● Connecté</span> : fmtDate(j.last_seen_at)}</td>
                  <td>{!j.active ? <span className="badge badge-muted">Compte désactivé</span> : j.finished_at ? <span className="badge status-closed">Session terminée</span> : <span className="badge">{j.validated ? 'En cours' : 'Pas commencé'}</span>}</td>
                  <td className="row-actions">
                    <button className="btn btn-ghost btn-sm" onClick={() => reset(j)} title="Nouveau mot de passe"><Icon name="key" size={15} /></button>
                    {j.validated === 0 && j.reopened === 0 && !closed && <button className="btn btn-ghost btn-sm danger" onClick={() => remove(j)}>Retirer</button>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {assigned.data && !assigned.data.length && <div className="empty">Aucun juré. Créez des comptes ou affectez des jurés existants.</div>}
      {creating && <JurorModal me={me} juror={{ contestIds: [contest.id], org_id: contest.org_id }} onClose={() => setCreating(false)} onSaved={() => { setCreating(false); refresh(); }} />}
      {picking && <PickModal contest={contest} candidates={candidates} onClose={() => setPicking(false)} onDone={() => { setPicking(false); refresh(); }} />}
      {creds && <CredentialsModal list={creds} onClose={() => setCreds(null)} />}
    </section>
  );
}

function PickModal({ contest, candidates, onClose, onDone }: any) {
  const call = useAdminApi();
  const toast = useToast();
  const [sel, setSel] = useState<number[]>([]);
  async function go() {
    try { await call(`/contests/${contest.id}/jurors`, { body: { jurorIds: sel } }); toast(`${sel.length} juré(s) affecté(s).`); onDone(); }
    catch (e) { toast(errText(e), 'error'); }
  }
  return (
    <Modal title="Affecter des jurés existants" onClose={onClose}>
      <div className="check-list">
        {candidates.map((j: any) => (
          <label key={j.id} className="check"><input type="checkbox" checked={sel.includes(j.id)} onChange={() => setSel(sel.includes(j.id) ? sel.filter((x) => x !== j.id) : [...sel, j.id])} />
            <span><strong>{j.display_name}</strong> <code>{j.username}</code> <small className="muted">{j.assignments.length} concours</small></span></label>
        ))}
      </div>
      <div className="form-actions"><button className="btn btn-ghost" onClick={onClose}>Annuler</button><button className="btn btn-gold" disabled={!sel.length} onClick={go}>Affecter ({sel.length})</button></div>
    </Modal>
  );
}
