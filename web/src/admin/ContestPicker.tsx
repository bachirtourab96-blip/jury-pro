import { useEffect, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Icon } from '../lib/ui';
import { STATUS_LABEL, errText, useAdminApi, useLoad } from './kit';

const KEY = 'jp.admin.cid';

/**
 * Pages globales (Participants, Évaluations, Résultats, Exports) : on choisit d'abord le concours,
 * mémorisé d'une page à l'autre. Le contenu reste strictement limité aux concours de l'administrateur (contrôle serveur).
 */
export function ContestScoped({ title, render }: { title: string; render: (c: any, reload: () => void) => ReactNode }) {
  const call = useAdminApi();
  const [sp, setSp] = useSearchParams();
  const list = useLoad(() => call<any[]>('/contests'), []);
  const cid = sp.get('c') ?? localStorage.getItem(KEY) ?? '';
  const valid = list.data?.some((c) => String(c.id) === cid);
  const chosen = valid ? cid : list.data?.find((c) => c.status === 'ongoing')?.id ?? list.data?.[0]?.id ?? '';
  useEffect(() => { if (chosen) localStorage.setItem(KEY, String(chosen)); }, [chosen]);
  const detail = useLoad(() => (chosen ? call(`/contests/${chosen}`) : Promise.resolve(null)), [chosen]);

  return (
    <div className="page">
      <div className="page-head">
        <h1 className="sr-only">{title}</h1>
        <label className="contest-picker">
          <Icon name="trophy" size={18} />
          <select value={chosen} onChange={(e) => setSp({ c: e.target.value })} aria-label="Concours">
            {(list.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name} — {STATUS_LABEL[c.status]}</option>)}
          </select>
        </label>
        {chosen && <Link className="btn btn-ghost btn-sm" to={`/admin/concours/${chosen}`}><Icon name="settings" size={16} /> Configurer ce concours</Link>}
      </div>
      {list.data && !list.data.length && <div className="empty">Aucun concours. <Link to="/admin/concours">Créer un concours</Link></div>}
      {detail.error ? <div className="alert alert-error">{errText(detail.error)}</div> : null}
      {detail.data && String(detail.data.id) === String(chosen) && render(detail.data, detail.reload)}
    </div>
  );
}
