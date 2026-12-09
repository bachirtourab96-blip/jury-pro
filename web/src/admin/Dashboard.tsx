import { Link } from 'react-router-dom';
import { fmtDate, fmtNum } from '../lib/app';
import { Stat, useAdminApi, useLive, useLoad } from './kit';

export function Dashboard() {
  const call = useAdminApi();
  const { data, reload } = useLoad(() => call('/dashboard'), []);
  const contests = useLoad(() => call<any[]>('/contests'), []);
  useLive(() => { reload(); contests.reload(); }, []);
  if (!data) return <div className="spinner" />;
  const s = data.stats;
  return (
    <div className="page">
      <h1>Tableau de bord général</h1>
      <div className="stats">
        <Stat label="Concours au total" value={s.contests} />
        <Stat label="Concours en cours" value={s.ongoing} accent />
        <Stat label="Concours à venir" value={s.upcoming} />
        <Stat label="Concours clôturés" value={s.closed} />
        <Stat label="Organisations" value={s.organizations} />
        <Stat label="Jurés" value={s.jurors} />
        <Stat label="Participants" value={s.participants} />
        <Stat label="Évaluations reçues" value={s.evaluations} accent />
      </div>

      <div className="two-col">
        <section className="panel">
          <h2>Concours en cours</h2>
          {(contests.data ?? []).filter((c) => c.status === 'ongoing').map((c) => {
            const expected = c.participants * c.jurors;
            const pct = expected ? Math.round((c.evaluations / expected) * 100) : 0;
            return (
              <Link key={c.id} to={`/admin/concours/${c.id}/suivi`} className="contest-row">
                {c.logo_url && <img src={c.logo_url} alt="" />}
                <div className="grow"><strong>{c.name}</strong><small>{c.evaluations}/{expected} évaluations · {c.jurors} jurés</small>
                  <div className="progress"><div className="progress-fill" style={{ width: `${pct}%` }} /></div></div>
                <span className="pct">{pct} %</span>
              </Link>
            );
          })}
          {!(contests.data ?? []).some((c) => c.status === 'ongoing') && <p className="muted">Aucun concours en cours.</p>}
        </section>
        <section className="panel">
          <h2>Dernières évaluations reçues <span className="live-pill">LIVE</span></h2>
          <table className="table compact">
            <thead><tr><th>Concours</th><th>Participant</th><th>Juré</th><th className="num">Total</th><th>Reçue</th></tr></thead>
            <tbody>
              {data.recent.map((r: any) => (
                <tr key={r.id} className="flash-in"><td>{r.contest_name}</td><td>{r.participant_code}</td><td>{r.juror_name}</td>
                  <td className="num">{fmtNum(r.total)}/{fmtNum(r.max_total)}</td><td>{fmtDate(r.received_at)}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
