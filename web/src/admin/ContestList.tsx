import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { fmtDate } from '../lib/app';
import { Icon } from '../lib/ui';
import type { Me } from './AdminApp';
import { ContestForm } from './ContestForm';
import { Empty, Modal, STATUS_LABEL, useAdminApi, useLoad } from './kit';

/** C. Liste des concours + création rapide. */
export function ContestList({ me }: { me: Me }) {
  const call = useAdminApi();
  const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const org = sp.get('org');
  const { data } = useLoad(() => call<any[]>(`/contests${org ? `?org=${org}` : ''}`), [org]);
  const orgs = useLoad(() => (me.access === 'super' ? call<any[]>('/organizations') : Promise.resolve([])), []);
  const creating = sp.get('new') === '1';
  const [q, setQ] = useState('');
  const [st, setSt] = useState('');
  const list = (data ?? []).filter((c) => (!st || c.status === st) && `${c.name} ${c.organizer} ${c.category} ${c.org_name}`.toLowerCase().includes(q.toLowerCase()));
  const orgName = orgs.data?.find((o) => String(o.id) === org)?.name;
  return (
    <div className="page">
      <div className="page-head">
        <div className="searchbar small"><Icon name="search" size={18} /><input type="search" placeholder="Rechercher un concours…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="pill-select" value={st} onChange={(e) => setSt(e.target.value)} aria-label="Statut">
          <option value="">Tous les statuts</option>{Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        {org && <button className="chip on" onClick={() => setSp({})}>{orgName ?? 'Organisation'} ✕</button>}
        <div className="spacer" />
        {me.access !== 'observer' && <button className="btn btn-gold" onClick={() => setSp({ ...(org && { org }), new: '1' })} data-testid="create-contest"><Icon name="plus" size={18} /> Nouveau concours</button>}
      </div>
      {data && !list.length && <Empty>Aucun concours. Cliquez sur « Nouveau concours » pour commencer.</Empty>}
      <div className="clist">
        {list.map((c) => {
          const pct = c.expected ? Math.round((c.evaluations / c.expected) * 100) : 0;
          return (
            <Link key={c.id} to={`/admin/concours/${c.id}`} className="crow">
              <div className="crow-img" style={c.poster_url || c.logo_url ? { backgroundImage: `url("${c.poster_url || c.logo_url}")` } : undefined}>{!c.poster_url && !c.logo_url && <Icon name="trophy" size={28} />}</div>
              <div className="crow-main">
                <div className="crow-title"><strong>{c.name}</strong><span className={`badge status-${c.status}`}>{STATUS_LABEL[c.status]}</span>{!c.visible && <span className="badge badge-muted">Privé</span>}{c.finalized && <span className="badge status-closed">Classement définitif</span>}</div>
                <small className="muted">{[c.category, me.access === 'super' ? c.org_name : null, c.event_date && fmtDate(c.event_date, 'fr-FR', false), c.location].filter(Boolean).join(' · ')}</small>
                <div className="crow-nums"><span><Icon name="users" size={15} /> {c.participants}</span><span><Icon name="gavel" size={15} /> {c.jurors}</span><span><Icon name="grid" size={15} /> {c.criteria} critères</span>
                  <span><Icon name="check" size={15} /> {c.evaluations}/{c.expected}</span></div>
              </div>
              <div className="crow-prog"><strong>{pct} %</strong><div className="progress"><div className="progress-fill" style={{ width: `${pct}%` }} /></div></div>
              <Icon name="chevronR" className="flip muted" />
            </Link>
          );
        })}
      </div>
      {creating && (
        <Modal title="Nouveau concours" onClose={() => setSp(org ? { org } : {})} wide>
          <ContestForm me={me} defaultOrg={org ? Number(org) : null} onSaved={(c) => nav(`/admin/concours/${c.id}`)} />
        </Modal>
      )}
    </div>
  );
}
