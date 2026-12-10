import { useEffect, useState } from 'react';
import { Icon } from '../lib/ui';
import { fmtDate, fmtNum } from '../lib/app';
import { Modal, errText, useAdminApi, useLive, useLoad, useToast } from './kit';

/** H. Suivi en temps réel + évaluations reçues (filtres juré, participant, statut). */
export function EvaluationsPanel({ contest, onChange }: { contest: any; onChange?: () => void }) {
  const call = useAdminApi();
  const toast = useToast();
  const tr = useLoad(() => call(`/contests/${contest.id}/tracking`), [contest.id]);
  const { data, reload } = useLoad(() => call(`/contests/${contest.id}/evaluations`), [contest.id]);
  const [fresh, setFresh] = useState<Set<number>>(new Set());
  const [reopen, setReopen] = useState<any | null>(null);
  const [history, setHistory] = useState<any | null>(null);
  const [fj, setFj] = useState('');
  const [fp, setFp] = useState('');
  const [fs, setFs] = useState('');
  const refresh = () => { reload(); tr.reload(); };
  useLive((type, d) => {
    if (d.contestId !== contest.id) return;
    refresh();
    if (type === 'evaluation') {
      setFresh((s) => new Set(s).add(d.evaluationId));
      toast(`Nouvelle évaluation : ${d.participantCode} par ${d.jurorName} — ${fmtNum(d.total)}/${fmtNum(d.maxTotal)}`, 'info');
    }
    if (type === 'juror_finished') toast(`${d.jurorName} a terminé sa session.`, 'info');
  }, [contest.id]);
  // Présence des jurés : actualisée toutes les 30 s
  useEffect(() => { const id = setInterval(() => tr.reload(), 30_000); return () => clearInterval(id); }, [contest.id]);
  if (!data || !tr.data) return <div className="spinner" />;
  const S = tr.data.summary;
  const jstate = (j: any) => (!j.active ? 'inactive' : j.finished_at || (j.total > 0 && j.validated >= j.total) ? 'done' : j.validated + j.drafts + j.reopened > 0 || j.last_login_at ? 'started' : 'todo');
  const JL: Record<string, string> = { inactive: 'Désactivé', done: 'Terminé', started: 'En cours', todo: 'Pas commencé' };
  const jurors = tr.data.jurors.filter((j: any) => (!fj || String(j.id) === fj) && (!fs || jstate(j) === fs));
  const parts = tr.data.participants.filter((p: any) => (!fp || String(p.id) === fp) && (!fs || (fs === 'done' ? p.done >= p.expected : fs === 'todo' ? p.done < p.expected : true)));
  const evs = data.evaluations.filter((e: any) => (!fj || String(e.juror_id) === fj) && (!fp || String(e.participant_id) === fp) && (!fs || fs !== 'reopened' || e.status === 'reopened'));

  return (
    <>
      <div className="kpis small">
        <div className="kpi"><span className="kpi-ic"><Icon name="wifi" /></span><div><div className="kpi-v">{S.connected}<small>/{S.jurors}</small></div><div className="kpi-l">Jurés connectés</div></div></div>
        <div className="kpi"><span className="kpi-ic"><Icon name="activity" /></span><div><div className="kpi-v">{S.started}</div><div className="kpi-l">Ont commencé</div></div></div>
        <div className="kpi"><span className="kpi-ic"><Icon name="check" /></span><div><div className="kpi-v">{S.finished}</div><div className="kpi-l">Ont terminé</div></div></div>
        <div className="kpi"><span className="kpi-ic"><Icon name="clock" /></span><div><div className="kpi-v">{S.jurors - S.finished}</div><div className="kpi-l">Restants</div></div></div>
        <div className="kpi"><span className="kpi-ic"><Icon name="users" /></span><div><div className="kpi-v">{S.participants_done}<small>/{S.participants}</small></div><div className="kpi-l">Participants évalués</div></div></div>
        <div className="kpi"><span className="kpi-ic"><Icon name="clipboard" /></span><div><div className="kpi-v">{S.pending}</div><div className="kpi-l">Évaluations en attente</div></div></div>
      </div>
      <section className="panel">
        <div className="panel-head">
          <h2>Suivi en temps réel <span className="live-pill">LIVE</span></h2>
          <div className="spacer" />
          <select className="pill-select" value={fj} onChange={(e) => setFj(e.target.value)} aria-label="Juré"><option value="">Tous les jurés</option>{tr.data.jurors.map((j: any) => <option key={j.id} value={j.id}>{j.display_name}</option>)}</select>
          <select className="pill-select" value={fp} onChange={(e) => setFp(e.target.value)} aria-label="Participant"><option value="">Tous les participants</option>{tr.data.participants.map((p: any) => <option key={p.id} value={p.id}>{p.code} {p.full_name}</option>)}</select>
          <select className="pill-select" value={fs} onChange={(e) => setFs(e.target.value)} aria-label="Statut"><option value="">Tous les statuts</option><option value="todo">Pas commencé / en attente</option><option value="started">En cours</option><option value="done">Terminé</option><option value="reopened">Rouvertes</option></select>
        </div>
        <div className="global-progress"><strong>{S.percent} %</strong> <span className="muted">{S.done}/{S.expected} évaluations reçues</span></div>
        <div className="progress big"><div className="progress-fill" style={{ width: `${S.percent}%` }} /></div>
        <div className="two-col">
          <div>
            <h3>Jurés</h3>
            <div className="table-wrap"><table className="table compact">
              <thead><tr><th>Juré</th><th>Présence</th><th className="num">Faites</th><th className="num">Reste</th><th>État</th></tr></thead>
              <tbody>{jurors.map((j: any) => (
                <tr key={j.id} className={j.active ? '' : 'inactive'}>
                  <td><strong>{j.display_name}</strong></td>
                  <td>{j.connected ? <span className="presence on">Connecté</span> : <span className="presence">{j.last_seen_at ? fmtDate(j.last_seen_at) : 'Jamais connecté'}</span>}</td>
                  <td className="num">{j.validated}/{j.total}</td><td className="num">{Math.max(0, j.total - j.validated)}</td>
                  <td><span className={`badge jst-${jstate(j)}`}>{JL[jstate(j)]}</span></td>
                </tr>))}</tbody>
            </table></div>
          </div>
          <div>
            <h3>Participants</h3>
            <div className="table-wrap"><table className="table compact">
              <thead><tr><th>Participant</th><th className="num">Reçues</th><th>En attente de</th></tr></thead>
              <tbody>{parts.map((p: any) => (
                <tr key={p.id}><td><code>{p.code}</code> {p.full_name}</td>
                  <td className="num">{p.done}/{p.expected}</td>
                  <td>{p.waiting_for.length ? <small>{p.waiting_for.join(', ')}</small> : <span className="badge status-ongoing">Complet</span>}</td></tr>))}</tbody>
            </table></div>
          </div>
        </div>
      </section>
      <section className="panel">
        <div className="panel-head"><h2>Évaluations reçues ({evs.length})</h2></div>
        <div className="table-wrap">
          <table className="table compact">
            <thead>
              <tr><th>Participant</th><th>Juré</th>{data.criteria.map((c: any) => <th key={c.id} className="num" title={c.label}>{c.label.length > 14 ? `${c.label.slice(0, 13)}…` : c.label}<br /><small>/{fmtNum(c.max_score)}</small></th>)}
                <th className="num">Total</th><th>Réception</th><th></th></tr>
            </thead>
            <tbody>
              {evs.map((e: any) => (
                <tr key={e.id} className={fresh.has(e.id) ? 'flash-in' : ''}>
                  <td><code>{e.code}</code> {e.full_name}</td><td>{e.juror_name}</td>
                  {data.criteria.map((c: any) => <td key={c.id} className="num">{fmtNum(e.scores?.[c.id])}</td>)}
                  <td className="num"><strong>{fmtNum(e.total)}</strong></td>
                  <td>{e.status === 'validated' ? <span className="badge status-ongoing" title={e.receipt}>✓ {fmtDate(e.received_at)}</span> : <span className="badge badge-warn">Rouverte</span>}{e.version > 1 && <small> v{e.version}</small>}</td>
                  <td className="row-actions">
                    {e.version > 1 || e.status === 'reopened' ? <button className="btn btn-ghost btn-sm" onClick={() => setHistory(e)}>Historique</button> : null}
                    {e.status === 'validated' && contest.status === 'ongoing' && <button className="btn btn-ghost btn-sm" onClick={() => setReopen(e)}>Autoriser une modification</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!evs.length && <p className="muted">Aucune évaluation.</p>}
      </section>
      {reopen && <ReopenModal ev={reopen} onClose={() => setReopen(null)} onDone={() => { setReopen(null); refresh(); onChange?.(); }} />}
      {history && <HistoryModal ev={history} criteria={data.criteria} onClose={() => setHistory(null)} />}
    </>
  );
}

function ReopenModal({ ev, onClose, onDone }: any) {
  const call = useAdminApi();
  const toast = useToast();
  const [reason, setReason] = useState('');
  async function go() {
    try { await call(`/evaluations/${ev.id}/reopen`, { body: { reason } }); toast('Évaluation rouverte : le juré peut la corriger. L’ancienne version est conservée.'); onDone(); }
    catch (e) { toast(errText(e), 'error'); }
  }
  return (
    <Modal title="Modification exceptionnelle" onClose={onClose}>
      <p>Rouvrir l'évaluation de <strong>{ev.code}</strong> par <strong>{ev.juror_name}</strong> (total actuel {fmtNum(ev.total)}) ?</p>
      <p className="muted small">La version actuelle sera archivée dans l'historique. Le juré pourra corriger puis valider à nouveau.</p>
      <label className="field"><span>Justification *</span><textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex. erreur de saisie signalée par le juré" /></label>
      <div className="form-actions"><button className="btn btn-ghost" onClick={onClose}>Annuler</button><button className="btn btn-danger" disabled={reason.trim().length < 5} onClick={go}>Autoriser la modification</button></div>
    </Modal>
  );
}

function HistoryModal({ ev, criteria, onClose }: any) {
  const call = useAdminApi();
  const { data } = useLoad(() => call<any[]>(`/evaluations/${ev.id}/history`), [ev.id]);
  return (
    <Modal title={`Historique — ${ev.code} / ${ev.juror_name}`} onClose={onClose} wide>
      <table className="table compact">
        <thead><tr><th>Version</th>{criteria.map((c: any) => <th key={c.id} className="num">{c.label}</th>)}<th className="num">Total</th><th>Validée le</th><th>Rouverte par / motif</th></tr></thead>
        <tbody>
          {(data ?? []).map((h) => (
            <tr key={h.id}><td>v{h.version}</td>{criteria.map((c: any) => <td key={c.id} className="num">{fmtNum(h.scores[c.id])}</td>)}<td className="num">{fmtNum(h.total)}</td>
              <td>{fmtDate(h.validated_at)}</td><td>{h.reopened_by_name} — {fmtDate(h.created_at)}<br /><em>{h.reason}</em></td></tr>
          ))}
          <tr className="current"><td>v{ev.version} (actuelle)</td>{criteria.map((c: any) => <td key={c.id} className="num">{fmtNum(ev.scores?.[c.id])}</td>)}<td className="num">{fmtNum(ev.total)}</td><td>{fmtDate(ev.validated_at)}</td><td>{ev.status === 'reopened' ? 'En attente de correction' : ''}</td></tr>
        </tbody>
      </table>
    </Modal>
  );
}
