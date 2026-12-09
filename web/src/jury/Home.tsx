import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { Prefs, fmtDate, useApp } from '../lib/app';
import { useI18n, type Key } from '../lib/i18n';
import { ErrorBox } from './common';

type Contest = { id: number; name: string; organizer: string; category: string; event_date: string | null; status: string; logo_url: string | null; poster_url: string | null; location: string };

/** ÉCRAN 1 — Page d'accueil : tous les concours disponibles. */
export function Home() {
  const { t, locale } = useI18n();
  const { settings } = useApp();
  const nav = useNavigate();
  const [list, setList] = useState<Contest[] | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const load = () => {
    setErr(null);
    api<Contest[]>('/api/public/contests').then(setList).catch(setErr);
  };
  useEffect(load, []);

  return (
    <div className="home">
      <div className="home-hero">
        <div className="home-top">
          <div className="brand">
            <img src={settings.logo_url || '/icon.svg'} alt="" />
            <span>{settings.platform_name}</span>
          </div>
          <Prefs />
        </div>
        <h1>{t('welcome')}</h1>
        <p className="lead">{t('welcomeSub')}</p>
      </div>
      <main className="home-grid">
        {err ? <ErrorBox error={err} retry={load} /> : null}
        {!list && !err && [0, 1, 2].map((i) => <div key={i} className="contest-card skeleton" />)}
        {list?.length === 0 && <p className="empty">{t('noContest')}</p>}
        {list?.map((c, i) => (
          <button key={c.id} className={`contest-card st-${c.status}`} style={{ animationDelay: `${i * 60}ms` }}
            onClick={() => nav(`/c/${c.id}/login`)} data-testid={`contest-${c.id}`}>
            <div className="cc-poster" style={c.poster_url ? { backgroundImage: `url("${c.poster_url}")` } : undefined}>
              <span className={`badge status-${c.status}`}>{t(`st_${c.status}` as Key)}</span>
            </div>
            <div className="cc-body">
              {c.logo_url && <img className="cc-logo" src={c.logo_url} alt="" />}
              <h2>{c.name}</h2>
              <dl>
                <div><dt>{t('category')}</dt><dd>{c.category || '—'}</dd></div>
                <div><dt>{t('organizer')}</dt><dd>{c.organizer || '—'}</dd></div>
                <div><dt>{t('date')}</dt><dd>{c.event_date ? fmtDate(c.event_date, locale, false) : '—'}</dd></div>
              </dl>
            </div>
          </button>
        ))}
      </main>
      <footer className="home-foot"><a href="/admin">{t('a_space')}</a></footer>
    </div>
  );
}
