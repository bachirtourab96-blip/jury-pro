import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api, tokens } from '../lib/api';
import { Prefs } from '../lib/app';
import { useI18n, type Key } from '../lib/i18n';
import { outbox } from '../lib/outbox';

/** ÉCRAN 2 — Identification propre au concours sélectionné. */
export function Login() {
  const { cid = '' } = useParams();
  const { t, te } = useI18n();
  const nav = useNavigate();
  const loc = useLocation() as { state?: { error?: string } };
  const [contest, setContest] = useState<any>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(loc.state?.error ? te({ code: loc.state.error }) : null);
  const [busy, setBusy] = useState(false);
  const existing = tokens.jury(cid);

  useEffect(() => {
    api(`/api/public/contests/${cid}`).then(setContest).catch((e) => setError(te(e)));
  }, [cid]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api('/api/jury/login', { body: { contestId: Number(cid), username: username.trim(), password } });
      tokens.setJury(cid, { token: r.token, jurorId: r.juror.id, name: r.juror.display_name });
      outbox.flush();
      nav(`/c/${cid}/participants`, { replace: true });
    } catch (err) {
      setError(te(err));
      setPassword('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-top">
        <Link to="/" className="back-btn" aria-label={t('back')}><span className="flip">←</span></Link>
        <Prefs compact />
      </div>
      <form className="login-card" onSubmit={submit} noValidate>
        {contest?.logo_url ? <img src={contest.logo_url} className="login-logo" alt="" /> : <div className="login-logo ph" />}
        <h1>{contest?.name ?? '…'}</h1>
        {contest && <p className="muted">{contest.organizer} · <span className={`badge status-${contest.status}`}>{t(`st_${contest.status}` as Key)}</span></p>}

        {existing && (
          <div className="continue-box">
            <button type="button" className="btn btn-gold btn-xl" onClick={() => nav(`/c/${cid}/participants`)}>
              {t('continueAs')} {existing.name}
            </button>
            <p className="muted small">{t('otherAccount')}</p>
          </div>
        )}

        <label className="field">
          <span>{t('username')}</span>
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required name="username" />
        </label>
        <label className="field">
          <span>{t('password')}</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required name="password" />
        </label>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <button className="btn btn-primary btn-xl" disabled={busy || !username || !password}>{busy ? '…' : t('login')}</button>
        <p className="muted small center">{t('loginHelp')}</p>
      </form>
    </div>
  );
}
