import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, ApiError, tokens } from '../lib/api';
import { useOnline } from '../lib/app';
import { Icon, LangSelect, Logo, useOutside } from '../lib/ui';
import { useI18n } from '../lib/i18n';
import { outbox } from '../lib/outbox';

/** Session juré liée à un concours. Redirige vers l'identification si absente/invalide. */
export function useJury(cid: string) {
  const nav = useNavigate();
  const session = tokens.jury(cid);
  const has = !!session;
  useEffect(() => {
    if (!has) nav(`/c/${cid}/login`, { replace: true });
  }, [cid, has, nav]);
  const call = useCallback(
    async <T,>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> => {
      const s = tokens.jury(cid);
      // c & j : clés de cache distinctes par concours/juré pour la consultation hors connexion
      const sep = path.includes('?') ? '&' : '?';
      try {
        return await api<T>(`/api/jury${path}${opts.method || opts.body ? '' : `${sep}c=${cid}&j=${s?.jurorId}`}`, { ...opts, token: s?.token });
      } catch (e) {
        if (e instanceof ApiError && (e.status === 401 || e.code === 'NOT_ASSIGNED')) {
          tokens.setJury(cid, null);
          nav(`/c/${cid}/login`, { replace: true, state: { error: e.code } });
        }
        throw e;
      }
    },
    [cid, nav],
  );
  return { session, call };
}

export function usePending(cid: number, jid?: number) {
  const [list, setList] = useState(() => (jid ? outbox.forContest(cid, jid) : []));
  useEffect(() => {
    const up = () => setList(jid ? outbox.forContest(cid, jid) : []);
    up();
    const off = outbox.subscribe(up);
    return () => {
      off();
    };
  }, [cid, jid]);
  return list;
}

/** En-tête jury : concours (avec sélecteur si plusieurs affectations), état de connexion, langue, déconnexion. */
export function JuryHeader({ cid, contest, back, title, onLogout }: {
  cid: string; contest?: { name: string; logo_url?: string | null }; back?: string; title?: ReactNode; onLogout?: () => void;
}) {
  const online = useOnline();
  const { t } = useI18n();
  const nav = useNavigate();
  const [mine, setMine] = useState<{ id: number; name: string; status: string }[]>([]);
  const [open, setOpen] = useState(false);
  const ref = useOutside<HTMLDivElement>(() => setOpen(false));
  useEffect(() => {
    const s = tokens.jury(cid);
    if (s) api<any[]>(`/api/jury/contests?c=${cid}&j=${s.jurorId}`, { token: s.token }).then(setMine).catch(() => {});
  }, [cid]);
  async function switchTo(id: number) {
    setOpen(false);
    if (String(id) === cid) return;
    if (!tokens.jury(id)) {
      try {
        const r = await api('/api/jury/switch', { body: { contestId: id }, token: tokens.jury(cid)?.token });
        tokens.setJury(id, { token: r.token, jurorId: r.juror.id, name: r.juror.display_name });
      } catch (e) {
        alert((e as any)?.message ?? String(e));
        return;
      }
    }
    nav(`/c/${id}/participants`);
  }
  const logout = onLogout ?? (() => { tokens.setJury(cid, null); nav('/'); });
  return (
    <header className="jury-header2">
      <div className="jh-left">
        {back && <Link to={back} className="round-btn ghost" aria-label={t('back')}><Icon name="arrowL" className="flip" /></Link>}
        <Link to="/" className="jh-brand" aria-label="JURY PRO"><Logo compact /></Link>
        {contest?.logo_url && <img src={contest.logo_url} alt="" className="jh-logo" />}
        <div className="jh-text">
          {title ?? (
            <div className="dd" ref={ref}>
              <button className="contest-switch" onClick={() => mine.length > 1 && setOpen(!open)} aria-haspopup={mine.length > 1 ? 'listbox' : undefined} aria-expanded={open}>
                <small>{t('contest')} :</small> <strong>{contest?.name ?? '…'}</strong>{mine.length > 1 && <Icon name="chevronD" size={16} />}
              </button>
              {open && (
                <ul className="dd-menu" role="listbox">
                  {mine.map((m) => (
                    <li key={m.id}><button role="option" aria-selected={String(m.id) === cid} className={String(m.id) === cid ? 'on' : ''} disabled={m.status !== 'ongoing' && String(m.id) !== cid} onClick={() => switchTo(m.id)}>
                      {m.name} {m.status !== 'ongoing' && <small className="muted">· {t(`st_${m.status}` as any)}</small>}
                    </button></li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="jh-right">
        <span className={`net2 ${online ? 'on' : 'off'}`} title={online ? t('online') : t('offline')}><Icon name={online ? 'wifi' : 'wifiOff'} size={16} /><span>{online ? t('online') : t('offline')}</span></span>
        <LangSelect />
        <button className="round-btn ghost" onClick={logout} title={t('logout')} aria-label={t('logout')}><Icon name="logout" size={18} /></button>
      </div>
    </header>
  );
}

export function Loading() {
  const { t } = useI18n();
  return <div className="center-page"><div className="spinner" aria-label={t('loading')} /></div>;
}

export function ErrorBox({ error, retry }: { error: unknown; retry?: () => void }) {
  const { t, te } = useI18n();
  return (
    <div className="center-page">
      <div className="card error-card">
        <p>{te(error)}</p>
        {retry && <button className="btn" onClick={retry}>{t('retry')}</button>}
      </div>
    </div>
  );
}

export function ProgressBar({ value, label }: { value: number; label?: string }) {
  return (
    <div className="progress" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className="progress-fill" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}
