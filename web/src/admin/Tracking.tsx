import { useState } from 'react';
import { fmtDate, fmtNum } from '../lib/app';
import { Modal, errText, useAdminApi, useLive, useLoad, useToast } from './kit';

/** F. Suivi des évaluations en temps réel. */
export function Tracking({ contest }: { contest: any }) {
  const call = useAdminApi();
  const toast = useToast();
  const { data, reload } = useLoad(() => call(`/contests/${contest.id}/evaluations`), [contest.id]);
  const [fresh, setFresh] = useState<Set<number>>(new Set());
  const [reopen, setReopen] = useState<any | null>(null);
  const [history, setHistory] = useState<any | null>(null);
  const [filter, setFilter] = useState('');
  useLive((type, d) => {
    if (d.contestId !== contest.id) return;
    reload();
    if (type === 'evaluation') {
      setFresh((s) => new Set(s).add(d.evaluationId));
      toast(`Nouvelle évaluation : ${d.participantCode} par ${d.jurorName} — ${fmtNum(d.total)}/${fmtNum(d.maxTotal)}`, 'info');
    }
    if (type === 'juror_finished') toast(`${d.jurorName} a terminé sa session.`, 'info');
  }, [contest.id]);
  if (!data) return <div className="spinner" />;

  const totalExpected = data.jurors.filter((j: any) => j.active || j.validated > 0).reduce((s: number, j: any) => s + j.total, 0);
  const totalDone = data.jurors.reduce((s: number, j: any) => s + j.validated, 0);
  const pct = totalExpected ? Math.round((totalDone / totalExpected) * 100) : 0;
  const evs = data.evaluations.filter((e: any) => !filter || String(e.juror_id) === filter);

  return (
    <>
      <section className="panel">
        <div className="panel-head"><h2>Progression par juré</h2><div className="spacer" /><div className="global-progress"><strong>{pct} %</strong> <span className="muted">taux global ({totalDone}/{totalExpected})</span></div></div>
        <div className="progress big"><div className="progress-fill" style={{ width: `${pct}%` }} /></div>
        <div className="juror-progress">
          {data.jurors.map((j: any) => {
            const p = j.total ? Math.round((j.validated / j.total) * 100) : 0;
            return (
              <div key={j.id} className={`jp-row ${j.finished_at ? 'done' : ''} ${j.active ? '' : 'inactive'}`}>
                <span className="jp-name">{j.display_name}</span>
                <span className="jp-count"><strong>{j.validated}/{j.total}</strong> participants</span>
                <div className="progress"><div className="progress-fill" style={{ width: `${p}%` }} /></div>
                <span className="jp-state">{j.finished_at ? '✓ Session terminée' : !j.active ? 'Désactivé' : p === 100 ? 'Complet' : 'En cours'}</span>
              </div>
            );
          })}
        </div>
      </section>
      <section className="panel">
        <div className="panel-head">
          <h2>Évaluations reçues ({data.evaluations.length}) <span className="live-pill">LIVE</span></h2>
          <div className="spacer" />
          <select value={filter} onChange={(e) => setFilter(e.target.value)}><option value="">Tous les jurés</option>{data.jurors.map((j: any) => <option key={j.id} value={j.id}>{j.display_name}</option>)}</select>
        </div>
        <div className="table-wrap">
          <table className="table compact">
            <thead>
              <tr><th>Participant</th><th>Juré</th>{data.criteria.map((c: any) => <th key={c.id} className="num" title={c.label}>{c.label.length > 14 ? `${c.label.slice(0, 13)}…` : c.label}<br /><small>/{fmtNum(c.max_score)}</small></th>)}
                <th className="num">Total</th><th>Validée</th><th>Réception</th><th></th></tr>
            </thead>
            <tbody>
              {evs.map((e: any) => (
                <tr key={e.id} className={fresh.has(e.id) ? 'flash-in' : ''}>
                  <td><code>{e.code}</code> {e.full_name}</td><td>{e.juror_name}</td>
                  {data.criteria.map((c: any) => <td key={c.id} className="num">{fmtNum(e.scores?.[c.id])}</td>)}
                  <td className="num"><strong>{fmtNum(e.total)}</strong></td>
                  <td>{fmtDate(e.validated_at)}</td>
                  <td>{e.status === 'validated' ? <span className="badge status-ongoing" title={e.receipt}>✓ Reçue {fmtDate(e.received_at)}</span> : <span className="badge badge-warn">Rouverte</span>}{e.version > 1 && <small> v{e.version}</small>}</td>
                  <td className="row-actions">
                    {e.version > 1 || e.status === 'reopened' ? <button className="btn btn-ghost btn-sm" onClick={() => setHistory(e)}>Historique</button> : null}
                    {e.status === 'validated' && contest.status === 'ongoing' && <button className="btn btn-ghost btn-sm" onClick={() => setReopen(e)}>Autoriser une modification</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {reopen && <ReopenModal ev={reopen} onClose={() => setReopen(null)} onDone={() => { setReopen(null); reload(); }} />}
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
