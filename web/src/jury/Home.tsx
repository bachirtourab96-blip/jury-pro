import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { fmtDate, useApp } from '../lib/app';
import { useI18n, type Key } from '../lib/i18n';
import { Icon, LangSelect, Logo, Stage, ThemeToggle } from '../lib/ui';

export type PublicContest = {
  id: number; name: string; organizer: string; org_name: string; category: string; description: string;
  event_date: string | null; end_date: string | null; status: 'ongoing' | 'upcoming' | 'closed'; results_published: boolean;
  logo_url: string | null; poster_url: string | null; location: string;
};
type Filter = 'all' | 'ongoing' | 'upcoming' | 'closed';
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** ÉCRAN 1 — Accueil : concours visibles, recherche instantanée, filtres, actualisation automatique. */
export function Home() {
  const { t } = useI18n();
  const [list, setList] = useState<PublicContest[] | null>(null);
  const [err, setErr] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [about, setAbout] = useState(false);

  const load = useCallback(() => {
    api<PublicContest[]>('/api/public/contests').then((l) => { setList(l); setErr(false); }).catch(() => setErr(true));
  }, []);
  useEffect(() => {
    load();
    // Actualisation automatique : toutes les 60 s et au retour sur l'onglet
    const id = setInterval(load, 60_000);
    const vis = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', vis); };
  }, [load]);

  const counts = useMemo(() => {
    const c = { all: 0, ongoing: 0, upcoming: 0, closed: 0 } as Record<Filter, number>;
    (list ?? []).forEach((x) => { c.all++; c[x.status]++; });
    return c;
  }, [list]);
  const shown = useMemo(() => {
    const qn = norm(query.trim());
    return (list ?? []).filter((c) => (filter === 'all' || c.status === filter)
      && (!qn || norm(`${c.name} ${c.organizer} ${c.org_name} ${c.category} ${c.location} ${c.description}`).includes(qn)));
  }, [list, query, filter]);

  return (
    <div className="home2">
      <Stage className="home-stage">
        <header className="topnav">
          <Link to="/" className="topnav-logo" aria-label="JURY PRO"><Logo /></Link>
          <nav className="topnav-links" aria-label="Menu">
            <a href="#top" className="on" onClick={(e) => { e.preventDefault(); scrollTo({ top: 0, behavior: 'smooth' }); }}>{t('nav_home')}</a>
            <a href="#concours" onClick={(e) => { e.preventDefault(); document.getElementById('concours')?.scrollIntoView({ behavior: 'smooth' }); }}>{t('nav_contests')}</a>
            <button onClick={() => setAbout(true)}>{t('nav_about')}</button>
          </nav>
          <div className="topnav-right">
            <LangSelect />
            <ThemeToggle />
            <a href="/admin" className="round-btn" title={t('adminArea')} aria-label={t('adminArea')}><Icon name="user" size={18} /></a>
          </div>
        </header>

        <section className="hero2" id="top">
          <h1>{t('welcomeA')} <span className="gold-text">JURY PRO</span></h1>
          <p className="lead">{t('welcomeLead')}</p>
          <div className="searchbar">
            <Icon name="search" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('searchContest')} aria-label={t('searchContest')} />
            {query && <button onClick={() => setQuery('')} aria-label="✕"><Icon name="x" size={16} /></button>}
          </div>
          <div className="filters" role="tablist">
            {(['all', 'ongoing', 'upcoming', 'closed'] as Filter[]).map((f) => (
              <button key={f} role="tab" aria-selected={filter === f} className={`fchip ${filter === f ? 'on' : ''}`} onClick={() => setFilter(f)}>
                {t(`f_${f}` as Key)} <span className="fcount">{counts[f]}</span>
              </button>
            ))}
          </div>
        </section>
      </Stage>

      <main className="contest-list" id="concours">
        {err && !list && <div className="alert alert-error">{t('e_OFFLINE')} <button className="btn btn-sm" onClick={load}>{t('retry')}</button></div>}
        {!list && !err && [0, 1].map((i) => <div key={i} className="hcard skeleton" />)}
        {list && shown.length === 0 && <p className="empty">{list.length ? t('noMatch') : t('noContest')}</p>}
        {shown.map((c, i) => <ContestCard key={c.id} c={c} i={i} />)}
      </main>

      <footer className="home-foot2">
        <Logo />
        <span>© {new Date().getFullYear()} · <button className="linklike" onClick={() => setAbout(true)}>{t('nav_about')}</button> · <a href="/admin">{t('adminArea')}</a></span>
      </footer>

      {about && <About onClose={() => setAbout(false)} />}
    </div>
  );
}

function ContestCard({ c, i }: { c: PublicContest; i: number }) {
  const { t, locale } = useI18n();
  const nav = useNavigate();
  const go = () => nav(c.status === 'closed' && c.results_published ? `/resultats/${c.id}` : `/c/${c.id}/login`);
  const poster = c.poster_url || c.logo_url;
  const dates = c.event_date
    ? c.end_date && c.end_date !== c.event_date
      ? `${t('fromTo')} ${fmtDate(c.event_date, locale, false)} ${t('toDate')} ${fmtDate(c.end_date, locale, false)}`
      : fmtDate(c.event_date, locale, false)
    : null;
  return (
    <article className={`hcard st-${c.status}`} style={{ animationDelay: `${i * 70}ms` }} onClick={go}>
      <div className="hcard-poster">
        {poster ? <img src={poster} alt="" loading="lazy" /> : <div className="hcard-ph"><Icon name="trophy" size={48} /></div>}
      </div>
      <div className="hcard-body">
        <div className="hcard-top">
          {c.logo_url && c.poster_url && <img src={c.logo_url} alt="" className="hcard-logo" />}
          <h2>{c.name}</h2>
          <span className={`sbadge s-${c.status}`}><i />{t(`f_${c.status}` as Key)}</span>
        </div>
        {c.description && <p className="hcard-desc">{c.description}</p>}
        <ul className="hcard-meta">
          {(c.organizer || c.org_name) && <li><Icon name="building" size={16} />{c.organizer || c.org_name}</li>}
          {dates && <li><Icon name="calendar" size={16} />{dates}</li>}
          {c.location && <li><Icon name="pin" size={16} />{c.location}</li>}
          {c.category && <li><Icon name="layers" size={16} />{c.category}</li>}
        </ul>
        <div className="hcard-actions">
          <button className="btn btn-gold" onClick={(e) => { e.stopPropagation(); go(); }} data-testid={`contest-${c.id}`}>
            {c.status === 'closed' && c.results_published ? t('viewResults') : t('access')} <Icon name="chevronR" size={18} className="flip" />
          </button>
        </div>
      </div>
    </article>
  );
}

function About({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const { settings } = useApp();
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal about" role="dialog" aria-modal="true" aria-label={t('aboutTitle')}>
        <div className="modal-head"><Logo light={false} /><button className="icon-btn" onClick={onClose} aria-label="✕"><Icon name="x" /></button></div>
        <h2>{t('aboutTitle')}</h2>
        <p>{settings.about_text || t('aboutText')}</p>
        <ul className="about-points">
          <li><Icon name="shield" /> {t('secure')}</li>
          <li><Icon name="wifiOff" /> {t('offline')} ✓</li>
          <li><Icon name="globe" /> Français · English · العربية</li>
        </ul>
      </div>
    </div>
  );
}
