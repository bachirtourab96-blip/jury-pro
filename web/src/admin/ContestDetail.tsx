import { NavLink, Route, Routes, useParams } from 'react-router-dom';
import type { Me } from './AdminApp';
import { ContestForm } from './ContestForm';
import { CriteriaEditor } from './CriteriaEditor';
import { ParticipantsAdmin } from './ParticipantsAdmin';
import { ContestJurors } from './ContestJurors';
import { Tracking } from './Tracking';
import { Results } from './Results';
import { Exports } from './Exports';
import { STATUS_LABEL, errText, useAdminApi, useLoad, useToast } from './kit';

export function ContestDetail({ me }: { me: Me }) {
  const { id = '' } = useParams();
  const call = useAdminApi();
  const toast = useToast();
  const { data: c, reload, error } = useLoad(() => call(`/contests/${id}`), [id]);
  if (error) return <div className="alert alert-error">{errText(error)}</div>;
  if (!c) return <div className="spinner" />;

  async function setStatus(status: string, msg: string) {
    if (!confirm(msg)) return;
    try {
      const body = { ...c, status };
      for (const k of ['id', 'org_name', 'created_at', 'closed_at', 'final_ranking', 'final_ranking_at', 'results_published', 'evaluation_count', 'locks', 'org_id']) delete body[k];
      await call(`/contests/${id}`, { method: 'PUT', body });
      toast(`Statut : ${STATUS_LABEL[status]}`);
      reload();
    } catch (e) {
      toast(errText(e), 'error');
    }
  }

  const tab = (to: string, label: string) => (
    <NavLink to={`/admin/concours/${id}${to}`} end className={({ isActive }) => (isActive ? 'on' : '')}>{label}</NavLink>
  );
  return (
    <div className="page">
      <div className="contest-head">
        {c.logo_url && <img src={c.logo_url} alt="" />}
        <div className="grow">
          <h1>{c.name}</h1>
          <p className="muted">{c.category} · {c.organizer} · <span className={`badge status-${c.status}`}>{STATUS_LABEL[c.status]}</span>
            {' '}<span className="badge badge-muted">{c.display_mode === 'named' ? 'Nominatif' : 'Anonyme'}</span>
            {!c.visible && <span className="badge badge-muted">Masqué de l'accueil</span>}</p>
        </div>
        <div className="head-actions">
          {(c.status === 'draft' || c.status === 'upcoming') && (
            <button className="btn btn-gold" onClick={() => setStatus('ongoing', 'Ouvrir les évaluations ? Le mode d’affichage sera verrouillé.')}>Ouvrir les évaluations</button>
          )}
          {c.status === 'ongoing' && (
            <button className="btn btn-danger" onClick={() => setStatus('closed', 'Clôturer le concours ? Les jurés ne pourront plus noter.')}>Clôturer le concours</button>
          )}
          {c.status === 'closed' && !c.final_ranking && (
            <button className="btn btn-ghost" onClick={() => setStatus('ongoing', 'Rouvrir les évaluations ?')}>Rouvrir</button>
          )}
        </div>
      </div>
      <nav className="tabs">
        {tab('', 'Informations')}
        {tab('/criteres', 'Critères')}
        {tab('/participants', 'Participants')}
        {tab('/jures', 'Jurés')}
        {tab('/suivi', 'Suivi en temps réel')}
        {tab('/resultats', 'Résultats')}
        {tab('/exports', 'Exports')}
      </nav>
      <Routes>
        <Route index element={<section className="panel"><ContestForm key={c.status + c.evaluation_count} me={me} contest={c} onSaved={reload} /></section>} />
        <Route path="criteres" element={<CriteriaEditor contest={c} onChange={reload} />} />
        <Route path="participants" element={<ParticipantsAdmin contest={c} />} />
        <Route path="jures" element={<ContestJurors contest={c} me={me} />} />
        <Route path="suivi" element={<Tracking contest={c} />} />
        <Route path="resultats" element={<Results contest={c} onChange={reload} />} />
        <Route path="exports" element={<Exports contest={c} />} />
      </Routes>
    </div>
  );
}
