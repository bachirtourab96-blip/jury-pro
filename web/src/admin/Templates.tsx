import { fmtNum } from '../lib/app';
import { Icon } from '../lib/ui';
import { ContestScoped } from './ContestPicker';
import { CriteriaEditor } from './CriteriaEditor';
import { errText, useAdminApi, useLoad, useToast } from './kit';

/** Grilles de notation : grille du concours choisi + bibliothèque de modèles réutilisables. */
export function GridsPage() {
  return (
    <>
      <ContestScoped title="Grilles de notation" render={(c, reload) => <CriteriaEditor contest={c} onChange={reload} />} />
      <Templates />
    </>
  );
}

export function Templates() {
  const call = useAdminApi();
  const toast = useToast();
  const { data, reload } = useLoad(() => call<any[]>('/templates'), []);
  async function del(t: any) {
    if (!confirm(`Supprimer le modèle « ${t.name} » ? Les concours qui l'ont utilisé ne sont pas modifiés.`)) return;
    try { await call(`/templates/${t.id}`, { method: 'DELETE' }); reload(); } catch (e) { toast(errText(e), 'error'); }
  }
  return (
    <section className="panel" style={{ marginTop: 18 }}>
      <h2><Icon name="layers" /> Modèles de grilles</h2>
      <p className="muted small">Enregistrez une grille comme modèle puis réutilisez-la sur un autre concours (« Utiliser un modèle… »). Chaque utilisation crée une copie indépendante.</p>
      <div className="org-grid">
        {(data ?? []).map((t) => (
          <div key={t.id} className="org-card tpl">
            <div className="org-top"><div className="grow"><h3>{t.name}</h3><small>{t.org_id === null ? 'Modèle partagé' : t.description}</small></div>
              {t.org_id !== null && <button className="icon-btn danger" onClick={() => del(t)} aria-label="Supprimer"><Icon name="trash" size={16} /></button>}</div>
            <ol>{t.criteria.map((c: any, i: number) => <li key={i}>{c.label} <span className="muted">/{fmtNum(c.max_score)}{c.weight !== 1 ? ` ×${fmtNum(c.weight)}` : ''}</span></li>)}</ol>
            <strong>Total : {fmtNum(t.criteria.reduce((s: number, c: any) => s + c.max_score * (c.weight ?? 1), 0))} points</strong>
          </div>
        ))}
      </div>
      {data && !data.length && <p className="muted">Aucun modèle pour l'instant.</p>}
    </section>
  );
}
