import { useState } from 'react';
import { Link } from 'react-router-dom';
import { fmtDate, fmtNum } from '../lib/app';
import { Icon, type IconName } from '../lib/ui';
import { STATUS_LABEL, useAdminApi, useLive, useLoad } from './kit';

/** A. Tableau de bord : uniquement des données réelles, actualisées en direct. */
export function Dashboard() {
  const call = useAdminApi();
  const [cid, setCid] = useState('');
  const [year, setYear] = useState('');
  const qs = new URLSearchParams({ ...(cid && { contestId: cid }), ...(year && { year }) }).toString();
  const { data, reload } = useLoad(() => call(`/dashboard${qs ? `?${qs}` : ''}`), [qs]);
  const all = useLoad(() => call<any[]>('/contests'), []);
  useLive(() => { reload(); }, [qs]);
  if (!data) return <div className="spinner" />;
  const s = data.stats;
  const seasons = [...new Set<number>(data.years)].flatMap((y) => [`${y}-${y + 1}`, `${y}`]);

  const cards: [string, number, IconName, string][] = [
    ['Concours', s.contests, 'trophy', `${s.ongoing} en cours`],
    ['Participants', s.participants, 'users', 'actifs'],
    ['Jurés', s.jurors, 'gavel', 'affectés'],
    ['Évaluations réalisées', s.evaluations_done, 'check', `sur ${s.evaluations_expected} attendues`],
    ['Évaluations en attente', s.evaluations_pending, 'clock', s.evaluations_pending ? 'à recevoir' : 'tout est reçu'],
  ];
  return (
    <div className="page">
      <div className="dash-filters">
        <label className="contest-picker"><Icon name="trophy" size={18} />
          <select value={cid} onChange={(e) => setCid(e.target.value)} aria-label="Concours">
            <option value="">Tous les concours</option>
            {(all.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className="contest-picker"><Icon name="calendar" size={18} />
          <select value={year} onChange={(e) => setYear(e.target.value)} aria-label="Période">
            <option value="">Période : toutes</option>
            {seasons.map((y) => <option key={y} value={y}>Période : {y.replace('-', '–')}</option>)}
          </select>
        </label>
        <div className="spacer" />
        <Link to="/admin/concours?new=1" className="btn btn-gold"><Icon name="plus" size={18} /> Nouveau concours</Link>
      </div>

      <div className="kpis">
        {cards.map(([label, v, icon, sub], i) => (
          <div key={label} className={`kpi k${i}`}>
            <span className="kpi-ic"><Icon name={icon} size={22} /></span>
            <div><div className="kpi-v">{fmtNum(v)}</div><div className="kpi-l">{label}</div><small>{sub}</small></div>
          </div>
        ))}
      </div>

      <div className="dash-grid">
        <section className="panel">
          <h2>Avancement des évaluations</h2>
          <Donut done={s.evaluations_done} pending={s.evaluations_pending} />
        </section>

        <section className="panel">
          <div className="panel-head"><h2>Concours en cours</h2><div className="spacer" /><Link to="/admin/concours" className="see-all">Voir tout</Link></div>
          {data.contests.filter((c: any) => c.status === 'ongoing').map((c: any) => (
            <Link key={c.id} to={`/admin/concours/${c.id}/evaluations`} className="contest-row">
              {c.logo_url ? <img src={c.logo_url} alt="" /> : <span className="row-ic"><Icon name="trophy" /></span>}
              <div className="grow"><strong>{c.name}</strong><small>{c.done}/{c.expected} évaluations</small>
                <div className="progress"><div className="progress-fill" style={{ width: `${c.percent}%` }} /></div></div>
              <span className="pct">{c.percent} %</span>
            </Link>
          ))}
          {!data.contests.some((c: any) => c.status === 'ongoing') && <p className="muted">Aucun concours en cours.</p>}
        </section>

        <section className="panel">
          <div className="panel-head"><h2>Dernières évaluations <span className="live-pill">LIVE</span></h2><div className="spacer" /><Link to="/admin/evaluations" className="see-all">Voir tout</Link></div>
          <ul className="feed">
            {data.recent.map((r: any) => (
              <li key={r.id} className="flash-in">
                <span className="avatar sm">{r.juror_name.split(/\s+/).map((x: string) => x[0]).slice(0, 2).join('')}</span>
                <div className="grow"><strong>{r.juror_name}</strong> a évalué <strong>{r.display_mode === 'named' && r.participant_name ? r.participant_name : r.participant_code}</strong>
                  <small>{r.contest_name} · {fmtDate(r.received_at)}</small></div>
                <span className="score-pill">{fmtNum(r.total)}/{fmtNum(r.max_total)}</span>
              </li>
            ))}
          </ul>
          {!data.recent.length && <p className="muted">Aucune évaluation reçue.</p>}
        </section>

        <section className="panel">
          <h2>Alertes importantes</h2>
          <ul className="alerts">
            {data.alerts.map((a: any, i: number) => (
              <li key={i} className={`al-${a.level}`}>
                <Icon name={a.level === 'info' ? 'info' : 'alert'} size={18} />
                {a.link ? <Link to={a.link}>{a.text}</Link> : <span>{a.text}</span>}
              </li>
            ))}
          </ul>
          {!data.alerts.length && <p className="muted"><Icon name="check" size={16} /> Aucune alerte : tout est en ordre.</p>}
        </section>
      </div>

      {!cid && data.contests.length > 0 && (
        <section className="panel">
          <h2>Tous les concours de la période</h2>
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Concours</th><th>Statut</th><th className="num">Réalisées</th><th className="num">En attente</th><th>Avancement</th></tr></thead>
            <tbody>{data.contests.map((c: any) => (
              <tr key={c.id}><td><Link to={`/admin/concours/${c.id}`}>{c.name}</Link></td><td><span className={`badge status-${c.status}`}>{STATUS_LABEL[c.status]}</span></td>
                <td className="num">{c.done}</td><td className="num">{c.pending}</td>
                <td style={{ minWidth: 140 }}><div className="progress"><div className="progress-fill" style={{ width: `${c.percent}%` }} /></div></td></tr>
            ))}</tbody>
          </table></div>
        </section>
      )}
    </div>
  );
}

function Donut({ done, pending }: { done: number; pending: number }) {
  const total = done + pending;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const r = 52, C = 2 * Math.PI * r;
  return (
    <div className="donut-wrap">
      <svg viewBox="0 0 140 140" className="donut" role="img" aria-label={`${pct} % des évaluations réalisées`}>
        <circle cx="70" cy="70" r={r} className="donut-bg" />
        <circle cx="70" cy="70" r={r} className="donut-fg" strokeDasharray={`${(C * pct) / 100} ${C}`} transform="rotate(-90 70 70)" />
        <text x="70" y="68" textAnchor="middle" className="donut-v">{pct} %</text>
        <text x="70" y="88" textAnchor="middle" className="donut-l">réalisées</text>
      </svg>
      <ul className="legend">
        <li><i className="lg-done" /> Réalisées <strong>{done}</strong></li>
        <li><i className="lg-pend" /> En attente <strong>{pending}</strong></li>
        <li className="muted">Attendues <strong>{total}</strong></li>
      </ul>
    </div>
  );
}
