import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { tokens } from '../lib/api';
import { fmtDate } from '../lib/app';
import { useI18n } from '../lib/i18n';
import { ErrorBox, JuryHeader, Loading, ProgressBar, useJury, usePending } from './common';

/** ÉCRAN 6 — Fin des évaluations. */
export function Finish() {
  const { cid = '' } = useParams();
  const { t, te, locale } = useI18n();
  const nav = useNavigate();
  const { session, call } = useJury(cid);
  const pending = usePending(Number(cid), session?.jurorId);
  const [s, setS] = useState<any>(null);
  const [err, setErr] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const load = () => call<any>('/session').then(setS).catch(setErr);
  useEffect(() => { if (session) load(); }, [cid, pending.length]);

  if (!session) return null;
  if (err && !s) return <ErrorBox error={err} retry={load} />;
  if (!s) return <Loading />;
  const complete = s.progress.total > 0 && s.progress.validated === s.progress.total;

  async function finish() {
    setBusy(true);
    setErr(null);
    try {
      const r = await call<any>('/finish', { method: 'POST', body: {} });
      setS({ ...s, finished_at: r.finished_at });
    } catch (e) {
      setErr(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="jury-page">
      <JuryHeader cid={cid} contest={s.contest} back={`/c/${cid}/participants`} />
      <main className="jury-main narrow">
        <div className="finish-card">
          {complete ? (
            <>
              <div className="trophy" aria-hidden>★</div>
              <h1>{t('congrats')}</h1>
              <p className="lead">{t('allDone')}</p>
            </>
          ) : (
            <h1>{s.progress.validated}/{s.progress.total}</h1>
          )}
          <dl className="kv">
            <div><dt>{t('nbEvaluated')}</dt><dd>{s.progress.validated} / {s.progress.total}</dd></div>
            <div><dt>{t('nbValidated')}</dt><dd>{s.progress.validated}</dd></div>
            <div><dt>{t('progress')}</dt><dd><strong>{s.progress.percent} %</strong></dd></div>
            <div><dt>{t('endDate')}</dt><dd>{s.finished_at ? fmtDate(s.finished_at, locale) : fmtDate(new Date().toISOString(), locale)}</dd></div>
          </dl>
          <ProgressBar value={s.progress.percent} />
          {pending.length > 0 && <div className="alert alert-warn">{pending.length} {t('pendingCount')}</div>}
          {err ? <div className="alert alert-error">{te(err)}</div> : null}
          {s.finished_at ? (
            <>
              <div className="alert alert-ok" data-testid="session-closed">{t('sessionClosed')}</div>
              <button className="btn btn-primary btn-xl" onClick={() => { tokens.setJury(cid, null); nav('/'); }}>{t('logout')}</button>
            </>
          ) : (
            <button className="btn btn-gold btn-xl" disabled={!complete || busy || pending.length > 0} onClick={finish} data-testid="finish">{t('finishSession')}</button>
          )}
        </div>
      </main>
    </div>
  );
}
