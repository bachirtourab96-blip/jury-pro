import { useState } from 'react';
import { Link, NavLink, Route, Routes, useParams } from 'react-router-dom';
import { Icon, type IconName } from '../lib/ui';
import type { Me } from './AdminApp';
import { ContestForm } from './ContestForm';
import { CriteriaEditor } from './CriteriaEditor';
import { ParticipantsAdmin } from './ParticipantsAdmin';
import { ContestJurors } from './ContestJurors';
import { Distribution } from './Distribution';
import { EvaluationsPanel } from './Tracking';
import { Results } from './Results';
import { Exports } from './Exports';
import { STATUS_LABEL, errText, useAdminApi, useLive, useLoad, useToast } from './kit';

/** Fiche concours : 5 rubriques seulement. */
export function ContestDetail({ me }: { me: Me }) {
  const { id = '' } = useParams();
  const call = useAdminApi();
  const toast = useToast();
  const { data: c, reload, error } = useLoad(() => call(`/contests/${id}`), [id]);
  useLive((t, d) => d.contestId === Number(id) && (t === 'evaluation' || t === 'contest_status') && reload(), [id]);
  if (error) return <div className="alert alert-error">{errText(error)}</div>;
  if (!c) return <div className="spinner" />;
  const ro = me.access === 'observer';

  async function setStatus(status: string, msg: string) {
    if (!confirm(msg)) return;
    try {
      await call(`/contests/${id}`, { method: 'PUT', body: { status } });
      toast(`Statut : ${STATUS_LABEL[status]}`);
      reload();
    } catch (e) {
      toast(errText(e), 'error');
    }
  }

  const steps: [string, boolean, string][] = [
    ['Participants', c.participants > 0, 'participants'],
    ['Jurés', c.jurors > 0, 'jures'],
    ['Critères', c.criteria > 0, 'criteres'],
  ];
  const tab = (to: string, label: string, icon: IconName, n?: number) => (
    <NavLink to={`/admin/concours/${id}${to}`} end className={({ isActive }) => (isActive ? 'on' : '')}><Icon name={icon} size={18} /> {label}{n !== undefined && <span className="tab-n">{n}</span>}</NavLink>
  );
  return (
    <div className="page">
      <div className="contest-head2">
        <Link to="/admin/concours" className="round-btn ghost dark" aria-label="Retour"><Icon name="arrowL" className="flip" /></Link>
        {c.logo_url ? <img src={c.logo_url} alt="" /> : <span className="row-ic big"><Icon name="trophy" size={28} /></span>}
        <div className="grow">
          <h1>{c.name}</h1>
          <p><span className={`badge status-${c.status}`}>{STATUS_LABEL[c.status]}</span>
            <span className="badge badge-muted">{c.display_mode === 'named' ? 'Nominatif' : 'Anonyme'}</span>
            {!c.visible && <span className="badge badge-muted">Privé</span>}
            <span className="muted small">{c.org_name}{c.category ? ` · ${c.category}` : ''}</span></p>
        </div>
        {!ro && (
          <div className="head-actions">
            {(c.status === 'draft' || c.status === 'upcoming') && (
              <button className="btn btn-gold" onClick={() => setStatus('ongoing', 'Ouvrir les évaluations ? Les jurés pourront noter et le mode d’affichage sera verrouillé.')}><Icon name="check" size={18} /> Ouvrir les évaluations</button>
            )}
            {c.status === 'ongoing' && (
              <button className="btn btn-danger" onClick={() => setStatus('closed', `Clôturer le concours ? Les jurés ne pourront plus noter.${c.progress.pending ? `\n\nAttention : ${c.progress.pending} évaluation(s) attendue(s) n'ont pas encore été reçues.` : ''}`)}><Icon name="lock" size={18} /> Clôturer</button>
            )}
            {c.status === 'closed' && !c.final_ranking && (
              <button className="btn btn-ghost" onClick={() => setStatus('ongoing', 'Rouvrir les évaluations ?')}>Rouvrir</button>
            )}
          </div>
        )}
      </div>

      {c.status !== 'closed' && steps.some((s) => !s[1]) && (
        <div className="setup-steps">
          <strong>Configuration :</strong>
          {steps.map(([label, ok, to]) => (
            <Link key={to} to={`/admin/concours/${id}/${to}`} className={ok ? 'ok' : ''}><Icon name={ok ? 'check' : 'clock'} size={16} /> {label}</Link>
          ))}
        </div>
      )}
      {c.status === 'ongoing' && (
        <div className="prog-strip"><span>Avancement : <strong>{c.progress.done}/{c.progress.expected}</strong> évaluations</span>
          <div className="progress"><div className="progress-fill" style={{ width: `${c.progress.percent}%` }} /></div><strong>{c.progress.percent} %</strong></div>
      )}

      <nav className="tabs2">
        {tab('', 'Informations', 'info')}
        {tab('/participants', 'Participants', 'users', c.participants)}
        {tab('/jures', 'Jurés', 'gavel', c.jurors)}
        {tab('/criteres', 'Critères de notation', 'grid', c.criteria)}
        {tab('/evaluations', 'Évaluations et résultats', 'podium')}
      </nav>
      <Routes>
        <Route index element={<section className="panel"><ContestForm key={c.status + c.evaluation_count} me={me} contest={c} onSaved={reload} /></section>} />
        <Route path="participants" element={<ParticipantsAdmin contest={c} onChange={reload} />} />
        <Route path="jures" element={<><ContestJurors contest={c} me={me} onChange={reload} /><Distribution contest={c} onChange={reload} /></>} />
        <Route path="criteres" element={<CriteriaEditor contest={c} onChange={reload} />} />
        <Route path="evaluations" element={<ResultsTabs contest={c} reload={reload} />} />
        {/* anciens liens */}
        <Route path="suivi" element={<ResultsTabs contest={c} reload={reload} />} />
        <Route path="resultats" element={<ResultsTabs contest={c} reload={reload} initial="results" />} />
        <Route path="exports" element={<ResultsTabs contest={c} reload={reload} initial="exports" />} />
      </Routes>
    </div>
  );
}

function ResultsTabs({ contest, reload, initial = 'tracking' }: { contest: any; reload: () => void; initial?: 'tracking' | 'results' | 'exports' }) {
  const [v, setV] = useState(initial);
  return (
    <>
      <div className="seg" role="tablist">
        <button role="tab" aria-selected={v === 'tracking'} className={v === 'tracking' ? 'on' : ''} onClick={() => setV('tracking')}><Icon name="activity" size={16} /> Suivi en direct</button>
        <button role="tab" aria-selected={v === 'results'} className={v === 'results' ? 'on' : ''} onClick={() => setV('results')}><Icon name="podium" size={16} /> Classement</button>
        <button role="tab" aria-selected={v === 'exports'} className={v === 'exports' ? 'on' : ''} onClick={() => setV('exports')}><Icon name="download" size={16} /> Exports</button>
      </div>
      {v === 'tracking' && <EvaluationsPanel contest={contest} onChange={reload} />}
      {v === 'results' && <Results contest={contest} onChange={reload} />}
      {v === 'exports' && <Exports contest={contest} />}
    </>
  );
}
