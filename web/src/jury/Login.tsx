import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api, tokens } from '../lib/api';
import { fmtDate } from '../lib/app';
import { useI18n, type Key } from '../lib/i18n';
import { outbox } from '../lib/outbox';
import { Icon, LangSelect, Logo, ThemeToggle } from '../lib/ui';
import type { PublicContest } from './Home';

/** ÉCRAN 2 — Identification : affiche du concours à gauche, connexion à droite. */
export function Login() {
  const { cid = '' } = useParams();
  const { t, te, locale } = useI18n();
  const nav = useNavigate();
  const loc = useLocation() as { state?: { error?: string } };
  const [contest, setContest] = useState<PublicContest | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(loc.state?.error ? te({ code: loc.state.error }) : null);
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState<'closed' | 'open' | 'sent'>('closed');
  const existing = tokens.jury(cid);
  const secure = location.protocol === 'https:';

  useEffect(() => {
    api<PublicContest>(`/api/public/contests/${cid}`).then(setContest).catch((e) => setError(te(e)));
  }, [cid]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!username.trim() || !password) return;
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
  async function sendForgot() {
    if (!username.trim()) return;
    await api('/api/jury/forgot-password', { body: { contestId: Number(cid), username: username.trim() } }).catch(() => {});
    setForgot('sent');
  }

  const poster = contest?.poster_url || contest?.logo_url;
  return (
    <div className="login2">
      <aside className="login2-poster">
        <div className="stage-lights" aria-hidden="true"><i /><i /><i /></div>
        {poster ? <img src={poster} alt={contest?.name ?? ''} /> : <div className="poster-ph"><Logo compact /><span>{contest?.name}</span></div>}
        {contest && (
          <div className="poster-caption">
            <span className={`sbadge s-${contest.status}`}><i />{t(`f_${contest.status}` as Key)}</span>
            <strong>{contest.name}</strong>
            <small>{[contest.organizer || contest.org_name, contest.event_date && fmtDate(contest.event_date, locale, false)].filter(Boolean).join(' · ')}</small>
          </div>
        )}
      </aside>

      <section className="login2-panel">
        <div className="login2-top">
          <Link to="/" className="round-btn ghost" aria-label={t('back')}><Icon name="arrowL" className="flip" /></Link>
          <div className="spacer" />
          <LangSelect />
          <ThemeToggle />
        </div>
        <form className="login2-card" onSubmit={submit} noValidate>
          <Logo light={false} />
          <h1>{t('juryArea')}</h1>
          <p className="muted">{t('loginTo')} <strong>{contest?.name ?? '…'}</strong></p>

          {existing && (
            <div className="continue-box">
              <button type="button" className="btn btn-gold btn-lg wide" onClick={() => nav(`/c/${cid}/participants`)}>
                {t('continueAs')} {existing.name}
              </button>
              <p className="muted small">{t('otherAccount')}</p>
            </div>
          )}

          <label className="field">
            <span>{t('username')}</span>
            <div className="input-ic"><Icon name="user" size={18} />
              <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" autoCorrect="off"
                spellCheck={false} required name="username" placeholder={t('username')} />
            </div>
          </label>
          <label className="field">
            <span>{t('password')}</span>
            <div className="input-ic"><Icon name="lock" size={18} />
              <input type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password"
                required name="password" placeholder="••••••••" />
              <button type="button" className="eye" onClick={() => setShow(!show)} aria-label={show ? t('hidePw') : t('showPw')} aria-pressed={show}>
                <Icon name={show ? 'eyeOff' : 'eye'} size={18} />
              </button>
            </div>
          </label>
          <div className="login2-row">
            <button type="button" className="linklike" onClick={() => setForgot(forgot === 'closed' ? 'open' : 'closed')}>{t('forgot')}</button>
          </div>
          {forgot === 'open' && (
            <div className="forgot-box">
              <p>{t('forgotHelp')}</p>
              <button type="button" className="btn btn-sm btn-primary" disabled={!username.trim()} onClick={sendForgot}>{t('forgotSend')}</button>
            </div>
          )}
          {forgot === 'sent' && <div className="alert alert-ok" role="status">{t('forgotDone')}</div>}
          {error && <div className="alert alert-error" role="alert"><Icon name="alert" size={18} /> {error}</div>}
          <button className="btn btn-gold btn-xl wide" disabled={busy || !username || !password}>{busy ? '…' : t('login')}</button>
          <p className={`secure-note ${secure ? 'ok' : ''}`}><Icon name={secure ? 'shield' : 'lock'} size={16} /> {secure ? t('secure') : t('secureLocal')}</p>
          <p className="muted small center">{t('loginHelp')}</p>
        </form>
      </section>
    </div>
  );
}
