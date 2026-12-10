import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useApp } from './app';
import { useI18n, type Lang } from './i18n';

/* Icônes vectorielles (trait 1,8 px), sans dépendance externe. */
const P: Record<string, ReactNode> = {
  home: <><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /><path d="M10 21v-6h4v6" /></>,
  trophy: <><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" /><path d="M17 5h3v2a4 4 0 0 1-4 4M7 5H4v2a4 4 0 0 0 4 4" /></>,
  building: <><rect x="4" y="3" width="16" height="18" rx="1.5" /><path d="M9 7h1M14 7h1M9 11h1M14 11h1M9 15h1M14 15h1M10 21v-3h4v3" /></>,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6" /></>,
  gavel: <><path d="m14 5 5 5M11.5 7.5l5 5M8 11l5 5M13 4l7 7-2.5 2.5-7-7Z" /><path d="m10.5 9.5-7 7 3 3 7-7" /></>,
  grid: <><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18M3 15h18M9 3v18" /></>,
  clipboard: <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4V3h6v1M9 11l2 2 4-4M9 17h6" /></>,
  podium: <><path d="M3 21V14h6v7M9 21V9h6v12M15 21v-5h6v5" /><path d="m12 3 .9 1.8 2 .3-1.5 1.4.4 2L12 7.6l-1.8.9.4-2-1.5-1.4 2-.3Z" /></>,
  file: <><path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8Z" /><path d="M14 3v5h5M9 13h6M9 17h6" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></>,
  bell: <><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
  eyeOff: <><path d="M9.9 4.2A10 10 0 0 1 12 4c6.5 0 10 8 10 8a17 17 0 0 1-2.2 3.2M6.6 6.6A17 17 0 0 0 2 12s3.5 8 10 8a9.7 9.7 0 0 0 5.4-1.6" /><path d="M14.1 14.1a3 3 0 1 1-4.2-4.2M2 2l20 20" /></>,
  lock: <><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  shield: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" /><path d="m9 12 2 2 4-4" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  chevronR: <path d="m9 6 6 6-6 6" />,
  chevronL: <path d="m15 6-6 6 6 6" />,
  chevronD: <path d="m6 9 6 6 6-6" />,
  arrowL: <><path d="M19 12H5M12 19l-7-7 7-7" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  check: <path d="m5 12 5 5L20 7" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  alert: <><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" /><path d="M12 9v4M12 17h.01" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
  pin: <><path d="M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z" /><circle cx="12" cy="9" r="2.5" /></>,
  logout: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  moon: <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />,
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  save: <><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z" /><path d="M17 21v-8H7v8M7 3v5h8" /></>,
  upload: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" /></>,
  download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" /></>,
  edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></>,
  trash: <><path d="M3 6h18M8 6V4h8v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /></>,
  key: <><circle cx="7.5" cy="15.5" r="4.5" /><path d="m10.7 12.3 9.8-9.8M17 6l3 3M15 8l2 2" /></>,
  shuffle: <><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5" /></>,
  activity: <path d="M22 12h-4l-3 9L9 3l-3 9H2" />,
  wifi: <><path d="M5 12.6a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M2 8.8a15 15 0 0 1 20 0" /><circle cx="12" cy="19.5" r=".8" /></>,
  wifiOff: <><path d="M2 2l20 20M8.5 16a5 5 0 0 1 7 0M5 12.6a10 10 0 0 1 4.5-2.6M14.6 10.2A10 10 0 0 1 19 12.6M2 8.8a15 15 0 0 1 4.2-2.6M10.7 5.1A15 15 0 0 1 22 8.8" /></>,
  star: <path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9Z" />,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5h.01" /></>,
  layers: <><path d="m12 2 10 5-10 5L2 7Z" /><path d="m2 17 10 5 10-5M2 12l10 5 10-5" /></>,
};
export type IconName = keyof typeof P;

export function Icon({ name, size = 20, className = '' }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg className={`ic ${className}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {P[name]}
    </svg>
  );
}

/** Logo JURY PRO : étoile dorée + nom de la plateforme (ou logo personnalisé de l'identité visuelle). */
export function Logo({ compact = false, light = true }: { compact?: boolean; light?: boolean }) {
  const { settings } = useApp();
  const name = settings.platform_name || 'JURY PRO';
  const [a, ...rest] = name.split(' ');
  return (
    <span className={`logo ${light ? 'light' : 'dark'}`}>
      {settings.logo_url ? (
        <img src={settings.logo_url} alt="" className="logo-img" />
      ) : (
        <svg className="logo-star" viewBox="0 0 48 48" aria-hidden="true">
          <defs>
            <linearGradient id="lg-star" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#ffe08a" /><stop offset=".55" stopColor="var(--gold)" /><stop offset="1" stopColor="#b8860b" />
            </linearGradient>
          </defs>
          <circle cx="24" cy="24" r="22" fill="none" stroke="url(#lg-star)" strokeWidth="1.6" opacity=".7" />
          <path d="m24 7 4.9 10.1 11.1 1.6-8 7.8 1.9 11-9.9-5.2-9.9 5.2 1.9-11-8-7.8 11.1-1.6Z" fill="url(#lg-star)" />
        </svg>
      )}
      {!compact && <span className="logo-text"><b>{a}</b>{rest.length ? <em> {rest.join(' ')}</em> : null}</span>}
    </span>
  );
}

const LANG_LABEL: Record<Lang, string> = { fr: 'FR', en: 'EN', ar: 'ع' };
const LANG_NAME: Record<Lang, string> = { fr: 'Français', en: 'English', ar: 'العربية' };

/** Sélecteur de langue (menu déroulant « FR ▾ »). */
export function LangSelect() {
  const { lang, setLang, t } = useI18n();
  const { settings } = useApp();
  const langs = ((settings as any).enabled_langs ?? ['fr', 'en', 'ar']) as Lang[];
  const [open, setOpen] = useState(false);
  const ref = useOutside<HTMLDivElement>(() => setOpen(false));
  return (
    <div className="dd" ref={ref}>
      <button className="dd-btn lang-btn" onClick={() => setOpen(!open)} aria-haspopup="listbox" aria-expanded={open} aria-label={t('language')}>
        <Icon name="globe" size={16} /> {LANG_LABEL[lang]} <Icon name="chevronD" size={14} />
      </button>
      {open && (
        <ul className="dd-menu" role="listbox">
          {langs.map((l) => (
            <li key={l}><button role="option" aria-selected={l === lang} className={l === lang ? 'on' : ''} onClick={() => { setLang(l); setOpen(false); }}>
              <span className="dd-code">{LANG_LABEL[l]}</span> {LANG_NAME[l]}
            </button></li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ThemeToggle() {
  const { theme, toggleTheme } = useApp();
  const { t } = useI18n();
  return (
    <button className="round-btn" onClick={toggleTheme} aria-label={t('theme')} title={t('theme')}>
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
    </button>
  );
}

export function useOutside<T extends HTMLElement>(fn: () => void) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && fn();
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [fn]);
  return ref;
}

/** Décor de scène : projecteurs et halo (CSS), utilisé sur les écrans jury. */
export function Stage({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`stage ${className}`}>
      <div className="stage-lights" aria-hidden="true"><i /><i /><i /></div>
      {children}
    </div>
  );
}

/** Microphone de scène stylisé (écran de notation). */
export function Microphone({ className = '' }: { className?: string }) {
  return (
    <svg className={`mic ${className}`} viewBox="0 0 120 260" aria-hidden="true">
      <defs>
        <linearGradient id="mic-head" x1="0" x2="1">
          <stop offset="0" stopColor="#5b6487" /><stop offset=".45" stopColor="#d9def0" /><stop offset="1" stopColor="#4a5275" />
        </linearGradient>
        <linearGradient id="mic-body" x1="0" x2="1">
          <stop offset="0" stopColor="#141a36" /><stop offset=".5" stopColor="#3a4370" /><stop offset="1" stopColor="#10152d" />
        </linearGradient>
        <radialGradient id="mic-glow"><stop offset="0" stopColor="var(--gold)" stopOpacity=".55" /><stop offset="1" stopColor="var(--gold)" stopOpacity="0" /></radialGradient>
        <pattern id="mic-mesh" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 3h6M3 0v6" stroke="#2c3459" strokeWidth=".7" /></pattern>
      </defs>
      <circle cx="60" cy="52" r="58" fill="url(#mic-glow)" />
      <ellipse cx="60" cy="50" rx="34" ry="40" fill="url(#mic-head)" />
      <ellipse cx="60" cy="50" rx="34" ry="40" fill="url(#mic-mesh)" opacity=".55" />
      <rect x="25" y="70" width="70" height="10" rx="5" fill="#c9a227" opacity=".9" />
      <path d="M38 86h44l-8 120a8 8 0 0 1-8 7H54a8 8 0 0 1-8-7Z" fill="url(#mic-body)" />
      <rect x="52" y="120" width="16" height="4" rx="2" fill="var(--gold)" opacity=".8" />
      <path d="M58 213v40" stroke="#2a3155" strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}
