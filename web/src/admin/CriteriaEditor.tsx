import { useEffect, useState } from 'react';
import { fmtNum } from '../lib/app';
import { errText, useAdminApi, useLoad, useToast } from './kit';

type C = { id?: number; label: string; description: string; max_score: number | string; weight: number | string; score_type: 'points' | 'yesno'; required: boolean };
const blank = (): C => ({ label: '', description: '', max_score: 10, weight: 1, score_type: 'points', required: true });
// Pondération retirée de l'interface : chaque critère compte pour sa note maximale (coefficient 1).
const W = 1;

/** Éditeur de grille : propre à chaque concours (aucun impact sur les autres). */
export function CriteriaEditor({ contest, onChange }: { contest: any; onChange: () => void }) {
  const call = useAdminApi();
  const toast = useToast();
  const { data, reload } = useLoad(() => call<C[]>(`/contests/${contest.id}/criteria`), [contest.id]);
  const templates = useLoad(() => call<any[]>('/templates'), []);
  const [rows, setRows] = useState<C[]>([]);
  const [dirty, setDirty] = useState(false);
  const locked = contest.locks.criteria;
  useEffect(() => { if (data) { setRows(data); setDirty(false); } }, [data]);

  const upd = (i: number, k: keyof C, v: any) => { setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r))); setDirty(true); };
  const move = (i: number, d: number) => {
    const n = [...rows];
    const [x] = n.splice(i, 1);
    n.splice(i + d, 0, x);
    setRows(n);
    setDirty(true);
  };
  const total = rows.reduce((s, r) => s + Number(r.max_score || 0), 0);

  async function save() {
    try {
      await call(`/contests/${contest.id}/criteria`, { method: 'PUT', body: rows.map((r) => ({ ...r, max_score: Number(r.max_score), weight: W })) });
      toast('Grille enregistrée.');
      reload();
      onChange();
    } catch (e) { toast(errText(e), 'error'); }
  }
  async function apply(tid: string) {
    if (!tid || !confirm('Remplacer la grille actuelle par ce modèle ?')) return;
    try { await call(`/contests/${contest.id}/apply-template/${tid}`, { method: 'POST' }); toast('Modèle appliqué (copie indépendante).'); reload(); onChange(); }
    catch (e) { toast(errText(e), 'error'); }
  }
  async function saveAsTemplate() {
    const name = prompt('Nom du modèle :', `Grille ${contest.name}`);
    if (!name) return;
    try { await call('/templates', { body: { name, contestId: contest.id } }); toast('Modèle enregistré.'); templates.reload(); }
    catch (e) { toast(errText(e), 'error'); }
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Grille de notation</h2>
        <div className="spacer" />
        {!locked && (
          <select onChange={(e) => apply(e.target.value)} value="">
            <option value="">Appliquer un modèle…</option>
            {(templates.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        )}
        <button className="btn btn-ghost btn-sm" onClick={saveAsTemplate} disabled={!data?.length}>Enregistrer comme modèle</button>
      </div>
      <p className="muted small"><strong>Obligatoire</strong> : le juré ne peut pas valider son évaluation tant que ce critère n'est pas noté. Décochez-le pour un critère facultatif (bonus, etc.).</p>
      {locked && <div className="alert alert-lock">🔒 Grille verrouillée : des évaluations ont déjà été reçues pour ce concours.</div>}
      <table className="table crit-table">
        <thead><tr><th>#</th><th>Intitulé / description</th><th>Type</th><th className="num">Note max.</th><th>Obligatoire</th><th></th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id ?? `n${i}`}>
              <td className="c-idx">{i + 1}</td>
              <td>
                <input value={r.label} disabled={locked} onChange={(e) => upd(i, 'label', e.target.value)} placeholder="Intitulé du critère" aria-label="Intitulé" />
                <input className="sub" value={r.description} disabled={locked} onChange={(e) => upd(i, 'description', e.target.value)} placeholder="Description (facultative)" aria-label="Description" />
              </td>
              <td data-label="Type">
                <select value={r.score_type} disabled={locked} onChange={(e) => upd(i, 'score_type', e.target.value)}>
                  <option value="points">Points (0 → max)</option>
                  <option value="yesno">Oui / Non</option>
                </select>
              </td>
              <td className="num" data-label="Note maximale"><input type="number" inputMode="decimal" min={0.01} step="any" value={r.max_score} disabled={locked} onChange={(e) => upd(i, 'max_score', e.target.value)} aria-label="Note maximale" /></td>
              <td data-label="Obligatoire"><input type="checkbox" checked={r.required} disabled={locked} onChange={(e) => upd(i, 'required', e.target.checked)} aria-label="Obligatoire" /></td>
              <td className="row-actions">
                {!locked && <>
                  <button className="icon-btn" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Monter">↑</button>
                  <button className="icon-btn" disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label="Descendre">↓</button>
                  <button className="icon-btn danger" onClick={() => { setRows(rows.filter((_, j) => j !== i)); setDirty(true); }} aria-label="Supprimer">✕</button>
                </>}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr><td colSpan={6}><strong>TOTAL : {fmtNum(total)} points</strong></td></tr></tfoot>
      </table>
      {!locked && (
        <div className="form-actions">
          <button className="btn btn-ghost" onClick={() => { setRows([...rows, blank()]); setDirty(true); }}>+ Ajouter un critère</button>
          <div className="spacer" />
          {dirty && <span className="muted">Modifications non enregistrées</span>}
          <button className="btn btn-gold" onClick={save} disabled={!dirty || rows.some((r) => !r.label.trim() || !(Number(r.max_score) > 0))}>Enregistrer la grille</button>
        </div>
      )}
    </section>
  );
}
