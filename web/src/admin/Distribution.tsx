import { useEffect, useMemo, useState } from 'react';
import { Icon } from '../lib/ui';
import { errText, useAdminApi, useLoad, useToast } from './kit';

type Pair = { juror_id: number; participant_id: number };
const key = (p: Pair) => `${p.juror_id}:${p.participant_id}`;
const MODES = [
  ['all', 'Tous les jurés évaluent tous les participants', 'Mode classique : chaque juré note chaque participant.'],
  ['auto', 'Répartition automatique', 'Chaque participant est évalué par un nombre choisi de jurés, charge équilibrée.'],
  ['manual', 'Affectation manuelle', 'Vous cochez vous-même qui évalue qui.'],
] as const;

/** G. Répartition des participants entre les jurés, avec récapitulatif avant validation. */
export function Distribution({ contest, onChange }: { contest: any; onChange: () => void }) {
  const call = useAdminApi();
  const toast = useToast();
  const { data, reload } = useLoad(() => call(`/contests/${contest.id}/distribution`), [contest.id, contest.jurors, contest.participants]);
  const [mode, setMode] = useState<'all' | 'auto' | 'manual'>('all');
  const [k, setK] = useState(1);
  const [pairs, setPairs] = useState<Set<string>>(new Set());
  const [preview, setPreview] = useState<any | null>(null);
  useEffect(() => {
    if (!data) return;
    setMode(data.mode);
    setK(data.k ?? Math.min(2, Math.max(1, data.jurors.length)));
    setPairs(new Set(data.pairs.map(key)));
    setPreview(null);
  }, [data]);
  const locked = useMemo(() => new Set((data?.locked ?? []).map(key)), [data]);
  if (!data) return null;
  const closed = contest.status === 'closed';
  const activeJ = data.jurors.filter((j: any) => j.active);

  const body = () => ({ mode, k: mode === 'auto' ? k : null, pairs: mode === 'manual' ? [...pairs].map((s) => { const [a, b] = s.split(':').map(Number); return { juror_id: a, participant_id: b }; }) : undefined });
  async function doPreview() {
    try { setPreview(await call(`/contests/${contest.id}/distribution/preview`, { body: body() })); } catch (e) { toast(errText(e), 'error'); }
  }
  async function save() {
    try { await call(`/contests/${contest.id}/distribution`, { method: 'PUT', body: body() }); toast('Répartition enregistrée.'); reload(); onChange(); }
    catch (e) { toast(errText(e), 'error'); }
  }
  const toggle = (s: string) => { if (locked.has(s)) return; const n = new Set(pairs); n.has(s) ? n.delete(s) : n.add(s); setPairs(n); setPreview(null); };

  return (
    <section className="panel">
      <div className="panel-head"><h2><Icon name="shuffle" /> Répartition des participants</h2></div>
      {!data.jurors.length || !data.participants.length
        ? <p className="muted">Ajoutez des participants et des jurés pour configurer la répartition.</p>
        : <>
          <div className="mode-cards">
            {MODES.map(([m, label, help]) => (
              <label key={m} className={`mode-card ${mode === m ? 'on' : ''}`}>
                <input type="radio" name="dist" checked={mode === m} disabled={closed} onChange={() => { setMode(m); setPreview(null); }} />
                <strong>{label}</strong><small>{help}</small>
              </label>
            ))}
          </div>
          {mode === 'auto' && (
            <label className="field inline-field"><span>Nombre de jurés par participant</span>
              <input type="number" min={1} max={activeJ.length} value={k} onChange={(e) => { setK(Math.max(1, Math.min(activeJ.length, Number(e.target.value) || 1))); setPreview(null); }} />
              <small>sur {activeJ.length} juré(s) actif(s)</small></label>
          )}
          {mode === 'manual' && (
            <div className="table-wrap matrix">
              <table className="table compact">
                <thead><tr><th>Participant</th>{data.jurors.map((j: any) => <th key={j.id} className="num">{j.display_name}</th>)}</tr></thead>
                <tbody>{data.participants.map((p: any) => (
                  <tr key={p.id}><td><code>{p.code}</code> {p.full_name}</td>
                    {data.jurors.map((j: any) => { const s = `${j.id}:${p.id}`; return (
                      <td key={j.id} className="num"><input type="checkbox" checked={pairs.has(s)} disabled={closed || locked.has(s) || !j.active} onChange={() => toggle(s)} aria-label={`${j.display_name} évalue ${p.code}`} title={locked.has(s) ? 'Évaluation déjà reçue' : ''} /></td>); })}
                  </tr>))}
                </tbody>
              </table>
            </div>
          )}
          {preview && (
            <div className="recap-box">
              <strong>Récapitulatif avant validation</strong>
              <p>{preview.total} évaluation(s) au total{preview.summary.uncovered ? <> — <span className="danger">{preview.summary.uncovered} participant(s) sans juré</span></> : ' — tous les participants sont couverts'}.</p>
              <div className="chips">{preview.summary.perJuror.map((j: any) => <span key={j.id} className="chip">{j.display_name} : <strong>{j.count}</strong></span>)}</div>
            </div>
          )}
          {!closed && (
            <div className="form-actions">
              <span className="muted small">Actuellement : {MODES.find((m) => m[0] === data.mode)?.[1]}{data.mode === 'auto' ? ` (${data.k} par participant)` : ''}</span>
              <div className="spacer" />
              <button className="btn btn-ghost" onClick={doPreview}>Aperçu</button>
              <button className="btn btn-gold" disabled={!preview} onClick={save} title={!preview ? 'Affichez d’abord l’aperçu' : ''}>Valider la répartition</button>
            </div>
          )}
          <p className="muted small">Les évaluations déjà reçues sont toujours conservées. Après l'ajout de jurés ou de participants, relancez l'aperçu puis validez.</p>
        </>}
    </section>
  );
}
