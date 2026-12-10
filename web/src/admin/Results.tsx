import { useState } from 'react';
import { fmtDate, fmtNum } from '../lib/app';
import { Icon } from '../lib/ui';
import { errText, useAdminApi, useLive, useLoad, useToast } from './kit';

/** G. Résultats et classements. */
export function Results({ contest, onChange }: { contest: any; onChange: () => void }) {
  const call = useAdminApi();
  const toast = useToast();
  const { data, reload } = useLoad(() => call(`/contests/${contest.id}/results`), [contest.id, contest.status]);
  const [view, setView] = useState<'prov' | 'final' | 'matrix'>(contest.final_ranking ? 'final' : 'prov');
  useLive((_t, d) => d.contestId === contest.id && reload(), [contest.id]);
  if (!data) return <div className="spinner" />;
  const P = data.provisional;

  async function finalize() {
    if (!confirm('Établir le classement définitif ? Il sera figé et le concours ne pourra plus être rouvert.')) return;
    try { await call(`/contests/${contest.id}/finalize`, { method: 'POST' }); toast('Classement définitif établi.'); reload(); onChange(); setView('final'); }
    catch (e) { toast(errText(e), 'error'); }
  }
  async function publish(p: boolean) {
    try { await call(`/contests/${contest.id}/publish`, { body: { published: p } }); toast(p ? 'Résultats publiés.' : 'Publication retirée.'); reload(); onChange(); }
    catch (e) { toast(errText(e), 'error'); }
  }

  const rows = view === 'final' ? data.final ?? [] : P.rows;
  return (
    <>
      <section className="panel">
        <div className="stats small">
          <div className="stat"><div className="stat-v">{P.rows.length}</div><div className="stat-l">Participants</div></div>
          <div className="stat"><div className="stat-v">{P.expectedPerParticipant}</div><div className="stat-l">Jurés attendus / participant</div></div>
          <div className={`stat ${P.missing ? 'warn' : 'accent'}`}><div className="stat-v">{P.missing}</div><div className="stat-l">Évaluations manquantes</div></div>
          <div className={`stat ${P.ties ? 'warn' : ''}`}><div className="stat-v">{P.ties}</div><div className="stat-l">Participants à égalité</div></div>
        </div>
        <div className="result-actions">
          {!data.final && (
            <>
              <button className="btn btn-gold" disabled={!data.canFinalize} onClick={finalize}>Établir le classement définitif</button>
              {!data.canFinalize && <span className="muted small">{contest.status !== 'closed' ? 'Disponible après la clôture du concours.' : P.missing && data.rules.final_requires_complete ? `${P.missing} évaluation(s) attendue(s) manquante(s).` : ''}</span>}
            </>
          )}
          {data.final && <span className="badge status-closed">Classement définitif établi le {fmtDate(data.contest.final_ranking_at)}</span>}
          {data.final && (data.contest.results_published
            ? <><span className="badge status-ongoing">Publiés</span><a className="btn btn-ghost btn-sm" href={`/resultats/${contest.id}`} target="_blank">Page publique ↗</a><button className="btn btn-ghost btn-sm" onClick={() => publish(false)}>Retirer la publication</button></>
            : <button className="btn btn-primary" onClick={() => publish(true)}>Publier les résultats</button>)}
        </div>
      </section>
      <RulesPanel contest={contest} data={data} onSaved={() => { reload(); onChange(); }} />
      <section className="panel">
        <div className="chips">
          <button className={`chip ${view === 'prov' ? 'on' : ''}`} onClick={() => setView('prov')}>Classement provisoire</button>
          <button className={`chip ${view === 'final' ? 'on' : ''}`} disabled={!data.final} onClick={() => setView('final')}>Classement définitif</button>
          <button className={`chip ${view === 'matrix' ? 'on' : ''}`} onClick={() => setView('matrix')}>Notes individuelles</button>
        </div>
        {view !== 'matrix' ? (
          <table className="table ranking">
            <thead><tr><th>Rang</th><th>Participant</th><th className="num">Moyenne</th><th className="num">Évaluations</th><th>Remarque</th></tr></thead>
            <tbody>
              {rows.map((r: any) => (
                <tr key={r.participant_id} className={`${r.tie ? 'tie' : ''} ${r.rank && r.rank <= 3 ? `top${r.rank}` : ''}`}>
                  <td className="rank">{r.rank ?? '—'}</td>
                  <td><code>{r.code}</code> {r.full_name}</td>
                  <td className="num"><strong>{fmtNum(r.average)}</strong> / {fmtNum(r.max_total)}</td>
                  <td className="num">{r.eval_count}/{r.expected}</td>
                  <td>{r.tie && <span className="badge badge-warn">Ex æquo</span>} {r.decided_by_tiebreak && <span className="badge">Départagé</span>} {!r.complete && <span className="badge badge-muted">Incomplet</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="table-wrap">
            <table className="table compact">
              <thead><tr><th>Participant</th>{data.jurors.map((j: any) => <th key={j.id} className="num">{j.display_name}</th>)}<th className="num">Moyenne</th></tr></thead>
              <tbody>
                {P.rows.map((r: any) => (
                  <tr key={r.participant_id}><td><code>{r.code}</code> {r.full_name}</td>
                    {data.jurors.map((j: any) => {
                      const m = data.matrix.find((x: any) => x.participant_id === r.participant_id && x.juror_id === j.id);
                      return <td key={j.id} className={`num ${!m ? 'missing' : m.status !== 'validated' ? 'reopened' : ''}`}>{m ? fmtNum(m.total) : 'manquante'}</td>;
                    })}
                    <td className="num"><strong>{fmtNum(r.average)}</strong></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

/** Règles configurées par l'administrateur : aucun départage automatique n'est inventé. */
function RulesPanel({ contest, data, onSaved }: { contest: any; data: any; onSaved: () => void }) {
  const call = useAdminApi();
  const toast = useToast();
  const [tb, setTb] = useState<number[]>(data.rules.tiebreak_criteria ?? []);
  const [req, setReq] = useState<boolean>(data.rules.final_requires_complete);
  const frozen = !!data.final;
  const dirty = JSON.stringify(tb) !== JSON.stringify(data.rules.tiebreak_criteria ?? []) || req !== data.rules.final_requires_complete;
  async function save() {
    try { await call(`/contests/${contest.id}`, { method: 'PUT', body: { tiebreak_criteria: tb, final_requires_complete: req } }); toast('Règles de classement enregistrées.'); onSaved(); }
    catch (e) { toast(errText(e), 'error'); }
  }
  const label = (id: number) => data.criteria.find((c: any) => c.id === id)?.label ?? '?';
  return (
    <section className="panel">
      <h2>Règles de classement</h2>
      <div className="form-grid">
        <div className="field">
          <span>Départage des ex æquo</span>
          {tb.length ? (
            <ol className="tb-list">{tb.map((id, i) => (
              <li key={id}>{i + 1}. Meilleure moyenne en « {label(id)} »
                {!frozen && <button className="icon-btn sm" onClick={() => setTb(tb.filter((x) => x !== id))} aria-label="Retirer"><Icon name="x" size={14} /></button>}</li>))}
            </ol>
          ) : <small>Aucune règle : les participants à égalité restent ex æquo.</small>}
          {!frozen && data.criteria.some((c: any) => !tb.includes(c.id)) && (
            <select className="pill-select" value="" onChange={(e) => e.target.value && setTb([...tb, Number(e.target.value)])} aria-label="Ajouter un critère de départage">
              <option value="">+ Ajouter un critère de départage…</option>
              {data.criteria.filter((c: any) => !tb.includes(c.id)).map((c: any) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          )}
        </div>
        <div className="field">
          <span>Classement définitif</span>
          <label className="radio"><input type="radio" checked={req} disabled={frozen} onChange={() => setReq(true)} /> Après clôture, toutes les évaluations attendues reçues</label>
          <label className="radio"><input type="radio" checked={!req} disabled={frozen} onChange={() => setReq(false)} /> Après clôture, même s'il manque des évaluations</label>
        </div>
      </div>
      {!frozen && <div className="form-actions"><button className="btn btn-gold btn-sm" disabled={!dirty} onClick={save}>Enregistrer les règles</button></div>}
    </section>
  );
}
