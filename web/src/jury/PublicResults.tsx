import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { fmtDate, fmtNum, Prefs } from '../lib/app';
import { useI18n } from '../lib/i18n';
import { ErrorBox, Loading } from './common';

/** Résultats publiés (classement définitif uniquement). */
export function PublicResults() {
  const { cid = '' } = useParams();
  const { locale } = useI18n();
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState<unknown>(null);
  useEffect(() => { api(`/api/public/contests/${cid}/results`).then(setD).catch(setErr); }, [cid]);
  if (err) return <ErrorBox error={err} />;
  if (!d) return <Loading />;
  return (
    <div className="jury-page">
      <header className="jury-header"><div className="jh-left"><Link to="/" className="back-btn"><span className="flip">←</span></Link>
        {d.contest.logo_url && <img src={d.contest.logo_url} className="jh-logo" alt="" />}<div className="jh-title">{d.contest.name}</div></div><Prefs compact /></header>
      <main className="jury-main narrow">
        <h1>Résultats officiels</h1>
        <p className="muted">{d.contest.organizer} · {fmtDate(d.contest.final_ranking_at, locale)}</p>
        <ol className="podium">
          {d.rows.map((r: any) => (
            <li key={r.code} className={`rank-${r.rank}`}>
              <span className="rk">{r.rank ?? '—'}</span>
              <span className="nm">{r.name || r.code}{r.tie ? ' (ex æquo)' : ''}</span>
              <span className="sc">{fmtNum(r.average, locale)} / {fmtNum(r.max_total, locale)}</span>
            </li>
          ))}
        </ol>
      </main>
    </div>
  );
}
