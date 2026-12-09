import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { fmtDate } from '../lib/app';
import type { Me } from './AdminApp';
import { ContestForm } from './ContestForm';
import { Empty, Modal, STATUS_LABEL, useAdminApi, useLoad } from './kit';

export function ContestList({ me }: { me: Me }) {
  const call = useAdminApi();
  const nav = useNavigate();
  const { data, reload } = useLoad(() => call<any[]>('/contests'), []);
  const [creating, setCreating] = useState(false);
  const [q, setQ] = useState('');
  const list = (data ?? []).filter((c) => `${c.name} ${c.organizer} ${c.category} ${c.org_name}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="page">
      <div className="page-head">
        <h1>Concours</h1>
        <input className="search" placeholder="Rechercher…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn btn-gold" onClick={() => setCreating(true)} data-testid="create-contest">+ CRÉER UN CONCOURS</button>
      </div>
      {data && !list.length && <Empty>Aucun concours.</Empty>}
      <div className="admin-cards">
        {list.map((c) => (
          <Link key={c.id} to={`/admin/concours/${c.id}`} className="acard">
            <div className="acard-poster" style={c.poster_url ? { backgroundImage: `url("${c.poster_url}")` } : undefined}>
              <span className={`badge status-${c.status}`}>{STATUS_LABEL[c.status]}</span>
              {!c.visible && <span className="badge badge-muted">Masqué</span>}
            </div>
            <div className="acard-body">
              <div className="acard-title">{c.logo_url && <img src={c.logo_url} alt="" />}<strong>{c.name}</strong></div>
              <small>{c.category} · {c.org_name}</small>
              <small>{c.event_date ? fmtDate(c.event_date, 'fr-FR', false) : 'Date à définir'}</small>
              <div className="acard-nums"><span>{c.participants} participants</span><span>{c.jurors} jurés</span><span>{c.criteria} critères</span><span>{c.evaluations} évaluations</span></div>
            </div>
          </Link>
        ))}
      </div>
      {creating && (
        <Modal title="Créer un concours" onClose={() => setCreating(false)} wide>
          <ContestForm me={me} onSaved={(c) => { setCreating(false); reload(); nav(`/admin/concours/${c.id}/criteres`); }} />
        </Modal>
      )}
    </div>
  );
}
