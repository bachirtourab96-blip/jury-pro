import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from './api';
import { useI18n, type Lang } from './i18n';

type Settings = { platform_name: string; primary_color: string; accent_color: string; logo_url: string | null; default_lang?: Lang; enabled_langs?: Lang[]; default_theme?: 'light' | 'dark'; about_text?: string };
type Ctx = { mode: string; settings: Settings; theme: 'light' | 'dark'; toggleTheme: () => void; reloadInfo: () => void };

const defaults: Settings = { platform_name: 'JURY PRO', primary_color: '#0d1442', accent_color: '#f5b800', logo_url: null };
const AppCtx = createContext<Ctx>(null as any);

export function AppProvider({ children }: { children: ReactNode }) {
  const { setDefaultLang } = useI18n();
  const [mode, setMode] = useState('');
  const [settings, setSettings] = useState<Settings>(defaults);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => (localStorage.getItem('jp.theme.user') as any) || 'light');
  const load = () =>
    api('/api/public/info')
      .then((r) => {
        setMode(r.mode);
        setSettings(r.settings);
        // Préférences par défaut de la plateforme, si l'utilisateur n'a encore rien choisi
        if (!localStorage.getItem('jp.lang') && r.settings.default_lang) setDefaultLang(r.settings.default_lang);
        if (!localStorage.getItem('jp.theme.user') && r.settings.default_theme) setTheme(r.settings.default_theme);
        const enabled: Lang[] = r.settings.enabled_langs ?? [];
        const cur = localStorage.getItem('jp.lang') as Lang | null;
        if (cur && enabled.length && !enabled.includes(cur)) setDefaultLang(r.settings.default_lang ?? enabled[0]);
      })
      .catch(() => {});
  useEffect(() => {
    load();
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  useEffect(() => {
    const r = document.documentElement.style;
    r.setProperty('--navy', settings.primary_color);
    r.setProperty('--gold', settings.accent_color);
    document.title = settings.platform_name;
  }, [settings]);
  return (
    <AppCtx.Provider value={{ mode, settings, theme, toggleTheme: () => setTheme((t) => { const n = t === 'dark' ? 'light' : 'dark'; localStorage.setItem('jp.theme.user', n); return n; }), reloadInfo: load }}>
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
