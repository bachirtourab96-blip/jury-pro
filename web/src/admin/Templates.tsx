import { fmtNum } from '../lib/app';
import { errText, useAdminApi, useLoad, useToast } from './kit';

export function Templates() {
  const call = useAdminApi();
  const toast = useToast();
  const { data, reload } = useLoad(() => call<any[]>('/templates'), []);
  async function del(t: any) {
    if (!confirm(`Supprimer le modèle « ${t.name} » ? (les concours qui l'utilisent ne sont pas modifiés)`)) return;
    try { await call(`/templates/${t.id}`, { method: 'DELETE' }); reload(); } catch (e) { toast(errText(e), 'error'); }
  }
  return (
    <div className="page">
      <h1>Modèles de grilles</h1>
      <p className="muted">Enregistrez la grille d'un concours comme modèle depuis l'onglet « Critères », puis appliquez-la à un autre concours. Chaque application crée une copie indépendante.</p>
      <div className="admin-cards">
        {(data ?? []).map((t) => (
          <div key={t.id} className="panel tpl">
            <div className="panel-head"><h3>{t.name}</h3><div className="spacer" />{t.org_id !== null && <button className="icon-btn danger" onClick={() => del(t)} aria-label="Supprimer">✕</button>}</div>
            <p className="muted small">{t.description}{t.org_id === null && ' · modèle partagé'}</p>
            <ol>{t.criteria.map((c: any, i: number) => <li key={i}>{c.label} <span className="muted">/{fmtNum(c.max_score)}{c.weight !== 1 ? ` ×${fmtNum(c.weight)}` : ''}</span></li>)}</ol>
            <strong>Total : {fmtNum(t.criteria.reduce((s: number, c: any) => s + c.max_score * (c.weight ?? 1), 0))} points</strong>
          </div>
        ))}
      </div>
    </div>
  );
}
