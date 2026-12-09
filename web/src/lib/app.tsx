import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from './api';
import { useI18n, type Lang } from './i18n';

type Settings = { platform_name: string; primary_color: string; accent_color: string; logo_url: string | null };
type Ctx = { mode: string; settings: Settings; theme: 'light' | 'dark'; toggleTheme: () => void; reloadInfo: () => void };

const defaults: Settings = { platform_name: 'JURY PRO', primary_color: '#0b1a33', accent_color: '#c9a227', logo_url: null };
const AppCtx = createContext<Ctx>(null as any);

export function AppProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState('');
  const [settings, setSettings] = useState<Settings>(defaults);
  const [theme, setTheme] = useState<'light' | 'dark'>(
    () => (localStorage.getItem('jp.theme') as any) || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
  );
  const load = () =>
    api('/api/public/info')
      .then((r) => {
        setMode(r.mode);
        setSettings(r.settings);
      })
      .catch(() => {});
  useEffect(() => {
    load();
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('jp.theme', theme);
  }, [theme]);
  useEffect(() => {
    const r = document.documentElement.style;
    r.setProperty('--navy', settings.primary_color);
    r.setProperty('--gold', settings.accent_color);
    document.title = settings.platform_name;
  }, [settings]);
  return (
    <AppCtx.Provider value={{ mode, settings, theme, toggleTheme: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')), reloadInfo: load }}>
      {children}
    </AppCtx.Provider>
  );
}
export const useApp = () => useContext(AppCtx);

export function DemoBanner() {
  const { mode } = useApp();
  const { t } = useI18n();
  if (mode !== 'demo' && mode !== 'test') return null;
  return <div className="demo-banner" role="note">{t('demoBanner')}</div>;
}

export function Prefs({ compact = false }: { compact?: boolean }) {
  const { lang, setLang, t } = useI18n();
  const { theme, toggleTheme } = useApp();
  return (
    <div className={`prefs ${compact ? 'compact' : ''}`}>
      <div className="lang-switch" role="group" aria-label={t('language')}>
        {(['fr', 'ar', 'en'] as Lang[]).map((l) => (
          <button key={l} className={l === lang ? 'on' : ''} onClick={() => setLang(l)} aria-pressed={l === lang}>
            {l === 'fr' ? 'FR' : l === 'ar' ? 'ع' : 'EN'}
          </button>
        ))}
      </div>
      <button className="icon-btn" onClick={toggleTheme} aria-label={t('theme')} title={t('theme')}>
        {theme === 'dark' ? '☀' : '☾'}
      </button>
    </div>
  );
}

export function useOnline() {
  const [on, setOn] = useState(navigator.onLine);
  useEffect(() => {
    const a = () => setOn(true);
    const b = () => setOn(false);
    addEventListener('online', a);
    addEventListener('offline', b);
    return () => {
      removeEventListener('online', a);
      removeEventListener('offline', b);
    };
  }, []);
  return on;
}

export function fmtNum(n: number | null | undefined, locale = 'fr-FR') {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(n);
}
export function fmtDate(s: string | null | undefined, locale = 'fr-FR', time = true) {
  if (!s) return '—';
  const d = new Date(s.length === 10 ? `${s}T12:00:00` : s);
  return d.toLocaleString(locale, time ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'long' });
}
