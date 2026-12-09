import { useState } from 'react';
import { Link } from 'react-router-dom';
import { fmtDate } from '../lib/app';
import type { Me } from './AdminApp';
import { JurorModal } from './Jurors';
import { errText, useAdminApi, useLive, useLoad, useToast } from './kit';

export function ContestJurors({ contest, me }: { contest: any; me: Me }) {
  const call = useAdminApi();
  const toast = useToast();
  const assigned = useLoad(() => call<any[]>(`/contests/${contest.id}/jurors`), [contest.id]);
  const all = useLoad(() => call<any[]>('/jurors'), []);
  const [creating, setCreating] = useState(false);
  const [pick, setPick] = useState('');
  useLive((_t, d) => d.contestId === contest.id && assigned.reload(), [contest.id]);

  const ids = new Set((assigned.data ?? []).map((j) => j.id));
  const candidates = (all.data ?? []).filter((j) => !ids.has(j.id));

  async function setAssign(j: any, on: boolean) {
    const current = j.assignments.map((a: any) => a.contest_id);
    const contestIds = on ? [...current, contest.id] : current.filter((x: number) => x !== contest.id);
    try {
      await call(`/jurors/${j.id}`, { method: 'PUT', body: { username: j.username, display_name: j.display_name, email: j.email, phone: j.phone, active: j.active, contestIds } });
      toast(on ? 'Juré affecté.' : 'Affectation retirée.');
      assigned.reload(); all.reload(); setPick('');
    } catch (e) { toast(errText(e), 'error'); }
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Jurés affectés ({assigned.data?.length ?? 0}{contest.max_jurors ? ` / ${contest.max_jurors}` : ''})</h2>
        <div className="spacer" />
        <select value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Affecter un juré existant">
          <option value="">Affecter un juré existant…</option>
          {candidates.map((j) => <option key={j.id} value={j.id}>{j.display_name} ({j.username})</option>)}
        </select>
        <button className="btn btn-ghost btn-sm" disabled={!pick} onClick={() => setAssign(all.data!.find((j) => j.id === Number(pick)), true)}>Affecter</button>
        <button className="btn btn-gold btn-sm" onClick={() => setCreating(true)}>+ Nouveau juré</button>
      </div>
      <table className="table">
        <thead><tr><th>Juré</th><th>Identifiant</th><th>Progression</th><th>Dernière évaluation</th><th>Session</th><th></th></tr></thead>
        <tbody>
          {(assigned.data ?? []).map((j) => {
            const pct = j.total ? Math.round((j.validated / j.total) * 100) : 0;
            const full = all.data?.find((x) => x.id === j.id);
            return (
              <tr key={j.id} className={j.active ? '' : 'inactive'}>
                <td><strong>{j.display_name}</strong>{!j.active && <span className="badge badge-muted">désactivé</span>}</td>
                <td><code>{j.username}</code></td>
                <td style={{ minWidth: 180 }}>{j.validated}/{j.total} participants<div className="progress"><div className="progress-fill" style={{ width: `${pct}%` }} /></div></td>
                <td>{fmtDate(j.last_at)}</td>
                <td>{j.finished_at ? <span className="badge status-closed">Terminée {fmtDate(j.finished_at)}</span> : <span className="muted">En cours</span>}</td>
                <td className="row-actions">
                  <Link className="btn btn-ghost btn-sm" to={`/admin/jures?j=${j.id}`}>Fiche</Link>
                  {full && j.validated === 0 && <button className="btn btn-ghost btn-sm danger" onClick={() => setAssign(full, false)}>Retirer</button>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {creating && <JurorModal me={me} juror={{ contestIds: [contest.id], org_id: contest.org_id }} onClose={() => setCreating(false)} onSaved={() => { setCreating(false); assigned.reload(); all.reload(); }} />}
    </section>
  );
}
