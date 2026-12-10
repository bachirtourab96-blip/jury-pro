import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { api, tokens } from '../lib/api';
import { fmtDate } from '../lib/app';
import { useI18n } from '../lib/i18n';
import { Icon, LangSelect, Logo, ThemeToggle, useOutside, type IconName } from '../lib/ui';
import { LiveProvider, Modal, ToastProvider, errText, useAdminApi, useLive, useLiveStatus, useToast } from './kit';
import { Dashboard } from './Dashboard';
import { ContestList } from './ContestList';
import { ContestDetail } from './ContestDetail';
import { Jurors } from './Jurors';
import { Organizations } from './Organizations';
import { AuditLog } from './AuditLog';
import { Settings } from './Settings';
import { ContestScoped } from './ContestPicker';
import { ParticipantsAdmin } from './ParticipantsAdmin';
import { GridsPage } from './Templates';
import { EvaluationsPanel } from './Tracking';
import { Results } from './Results';
import { Exports } from './Exports';

export type Me = {
  id: number; username: string; display_name: string; org_id: number | null; org_name: string | null; org_logo_url?: string | null;
  role: 'admin' | 'observer'; access: 'super' | 'admin' | 'observer'; mode: string; last_login_at?: string | null;
};
export const ACCESS_LABEL = { super: 'Super-administrateur', admin: "Administrateur d'organisation", observer: 'Observateur (lecture seule)' };

export default function AdminApp() {
  return (
    <ToastProvider>
      <Routes>
        <Route path="login" element={<AdminLogin />} />
        <Route path="*" element={tokens.admin() ? <Shell /> : <Navigate to="/admin/login" replace />} />
      </Routes>
    </ToastProvider>
  );
}

function AdminLogin() {
  const { t, te } = useI18n();
  const [u, setU] = useState('');
  const [p, setP] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      const r = await api('/api/admin/login', { body: { username: u, password: p } });
      tokens.setAdmin(r.token);
      window.location.replace('/admin');
    } catch (x) {
      setErr(te(x));
      setBusy(false);
    }
  }
  return (
    <div className="admin-login2 stage">
      <div className="stage-lights" aria-hidden="true"><i /><i /><i /></div>
      <div className="login2-top"><Link to="/" className="round-btn" aria-label={t('back')}><Icon name="arrowL" className="flip" /></Link><div className="spacer" /><LangSelect /><ThemeToggle /></div>
      <form className="login2-card panel-light" onSubmit={submit}>
        <Logo light={false} />
        <h1>{t('adminArea')}</h1>
        <label className="field"><span>{t('username')}</span>
          <div className="input-ic"><Icon name="user" size={18} /><input value={u} onChange={(e) => setU(e.target.value)} autoComplete="username" name="username" /></div></label>
        <label className="field"><span>{t('password')}</span>
          <div className="input-ic"><Icon name="lock" size={18} /><input type={show ? 'text' : 'password'} value={p} onChange={(e) => setP(e.target.value)} autoComplete="current-password" name="password" />
            <button type="button" className="eye" onClick={() => setShow(!show)} aria-label={show ? t('hidePw') : t('showPw')}><Icon name={show ? 'eyeOff' : 'eye'} size={18} /></button></div></label>
        {err && <div className="alert alert-error"><Icon name="alert" size={18} /> {err}</div>}
        <button className="btn btn-gold btn-xl wide" disabled={!u || !p || busy}>{busy ? '…' : t('login')}</button>
        <p className={`secure-note ${location.protocol === 'https:' ? 'ok' : ''}`}><Icon name="shield" size={16} /> {location.protocol === 'https:' ? t('secure') : t('secureLocal')}</p>
      </form>
    </div>
  );
}

function Shell() {
  const call = useAdminApi();
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => { call<Me>('/me').then(setMe).catch(() => {}); }, [call]);
  if (!me) return <div className="center-page"><div className="spinner" /></div>;
  return (
    <LiveProvider>
      <Layout me={me}>
        <Routes>
          <Route index element={<Dashboard />} />
          <Route path="organisations" element={<Organizations me={me} />} />
          <Route path="concours" element={<ContestList me={me} />} />
          <Route path="concours/:id/*" element={<ContestDetail me={me} />} />
          <Route path="participants" element={<ContestScoped title="Participants" render={(c) => <ParticipantsAdmin contest={c} />} />} />
          <Route path="jures" element={<Jurors me={me} />} />
          <Route path="grilles" element={<GridsPage />} />
          <Route path="evaluations" element={<ContestScoped title="Évaluations" render={(c, reload) => <EvaluationsPanel contest={c} onChange={reload} />} />} />
          <Route path="resultats" element={<ContestScoped title="Résultats & Classement" render={(c, reload) => <Results contest={c} onChange={reload} />} />} />
          <Route path="exports" element={<ContestScoped title="Rapports & Exports" render={(c) => <Exports contest={c} />} />} />
          <Route path="parametres" element={<Settings me={me} />} />
          <Route path="historique" element={<AuditLog />} />
          <Route path="modeles" element={<Navigate to="/admin/grilles" replace />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </Layout>
    </LiveProvider>
  );
}

const NAV: [string, string, IconName][] = [
  ['/admin', 'Tableau de bord', 'home'],
  ['/admin/organisations', 'Organisations', 'building'],
  ['/admin/concours', 'Concours', 'trophy'],
  ['/admin/participants', 'Participants', 'users'],
  ['/admin/jures', 'Jurés', 'gavel'],
  ['/admin/grilles', 'Grilles de notation', 'grid'],
  ['/admin/evaluations', 'Évaluations', 'clipboard'],
  ['/admin/resultats', 'Résultats & Classement', 'podium'],
  ['/admin/exports', 'Rapports & Exports', 'file'],
  ['/admin/parametres', 'Paramètres', 'settings'],
];

function Layout({ me, children }: { me: Me; children: ReactNode }) {
  const live = useLiveStatus();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);
  const current = [...NAV].reverse().find(([to]) => loc.pathname === to || (to !== '/admin' && loc.pathname.startsWith(to)));
  return (
    <div className={`admin2 ${open ? 'nav-open' : ''}`}>
      <aside className="sidebar2">
        <div className="sb2-brand"><Logo /><button className="round-btn sb2-close" onClick={() => setOpen(false)} aria-label="Fermer"><Icon name="x" /></button></div>
        <nav>
          {NAV.map(([to, label, icon]) => (
            <NavLink key={to} to={to} end={to === '/admin'} className={({ isActive }) => (isActive ? 'on' : '')}><Icon name={icon} /> <span>{label}</span></NavLink>
          ))}
        </nav>
        <div className="sb2-foot">
          <div className={`live-dot ${live ? 'on' : ''}`}>{live ? 'Temps réel connecté' : 'Temps réel déconnecté'}</div>
          {me.org_name && <div className="sb2-org">{me.org_logo_url && <img src={me.org_logo_url} alt="" />}<span>{me.org_name}</span></div>}
        </div>
      </aside>
      <div className="sb2-scrim" onClick={() => setOpen(false)} />
      <div className="admin2-main">
        <header className="admin2-top">
          <button className="round-btn burger2" onClick={() => setOpen(true)} aria-label="Menu"><Icon name="menu" /></button>
          <h1 className="top-title">{current?.[1] ?? 'Administration'}</h1>
          <div className="spacer" />
          <span className="top-opt"><LangSelect /><ThemeToggle /></span>
          <Bell />
          <ProfileMenu me={me} />
        </header>
        {me.access === 'observer' && <div className="alert alert-lock ro-banner"><Icon name="eye" size={18} /> Compte observateur : consultation uniquement, aucune modification n'est possible.</div>}
        {me.mode !== 'production' && <div className="alert alert-warn ro-banner"><Icon name="info" size={18} /> Base de {me.mode === 'demo' ? 'démonstration' : 'test'} : ces données ne sont jamais mélangées aux données réelles.</div>}
        <div className="admin2-content">{children}</div>
      </div>
    </div>
  );
}

function Bell() {
  const call = useAdminApi();
  const nav = useNavigate();
  const [data, setData] = useState<{ unread: number; items: any[] } | null>(null);
  const [open, setOpen] = useState(false);
  const ref = useOutside<HTMLDivElement>(() => setOpen(false));
  const load = () => call('/notifications').then(setData).catch(() => {});
  useEffect(() => { load(); const id = setInterval(load, 60_000); return () => clearInterval(id); }, []);
  useLive((type) => { if (type === 'notification' || type === 'juror_finished') load(); }, []);
  async function toggle() {
    setOpen(!open);
    if (!open && data?.unread) { await call('/notifications/read', { method: 'POST' }).catch(() => {}); setTimeout(load, 300); }
  }
  return (
    <div className="dd" ref={ref}>
      <button className="round-btn top-ic" onClick={toggle} aria-label={`Notifications (${data?.unread ?? 0})`} data-testid="bell">
        <Icon name="bell" />{!!data?.unread && <span className="bell-n">{data.unread > 9 ? '9+' : data.unread}</span>}
      </button>
      {open && (
        <div className="dd-menu notif-menu">
          <div className="notif-head">Notifications</div>
          {!data?.items.length && <p className="muted small" style={{ padding: 12 }}>Aucune notification.</p>}
          <ul>
            {data?.items.map((n) => (
              <li key={n.id} className={n.read ? '' : 'unread'}>
                <button onClick={() => { setOpen(false); n.link && nav(n.link); }}>
                  <Icon name={n.kind === 'password_request' ? 'key' : n.kind === 'juror_finished' ? 'check' : n.kind === 'evaluation_reopened' ? 'alert' : 'trophy'} />
                  <span><strong>{n.title}</strong><small>{n.body}</small><small className="muted">{fmtDate(n.created_at)}</small></span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function ProfileMenu({ me }: { me: Me }) {
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState(false);
  const ref = useOutside<HTMLDivElement>(() => setOpen(false));
  const initials = me.display_name.replace(/\(.*?\)/g, '').split(/\s+/).filter((s) => /^\p{L}/u.test(s)).map((s) => s[0]).slice(0, 2).join('').toUpperCase();
  return (
    <div className="dd" ref={ref}>
      <button className="profile-btn" onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open}>
        <span className="avatar">{initials}</span><span className="profile-txt"><strong>{me.display_name}</strong><small>{ACCESS_LABEL[me.access]}</small></span><Icon name="chevronD" size={16} />
      </button>
      {open && (
        <div className="dd-menu" role="menu">
          <div className="profile-card"><strong>{me.display_name}</strong><small>{me.username} · {me.org_name ?? 'Toutes organisations'}</small></div>
          <Link to="/admin/parametres" onClick={() => setOpen(false)}><Icon name="settings" size={18} /> Paramètres</Link>
          <button onClick={() => { setOpen(false); setPw(true); }}><Icon name="key" size={18} /> Changer mon mot de passe</button>
          <Link to="/admin/historique" onClick={() => setOpen(false)}><Icon name="activity" size={18} /> Historique des actions</Link>
          <button onClick={() => { tokens.setAdmin(null); window.location.replace('/admin/login'); }} className="danger"><Icon name="logout" size={18} /> Se déconnecter</button>
        </div>
      )}
      {pw && <PasswordModal onClose={() => setPw(false)} />}
    </div>
  );
}

export function PasswordModal({ onClose }: { onClose: () => void }) {
  const call = useAdminApi();
  const toast = useToast();
  const [f, setF] = useState({ current: '', password: '', confirm: '' });
  async function submit(e: FormEvent) {
    e.preventDefault();
    try { await call('/me/password', { method: 'PUT', body: { current: f.current, password: f.password } }); toast('Mot de passe modifié.'); onClose(); }
    catch (x) { toast(errText(x), 'error'); }
  }
  return (
    <Modal title="Changer mon mot de passe" onClose={onClose}>
      <form className="form-grid one" onSubmit={submit}>
        <label className="field"><span>Mot de passe actuel</span><input type="password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} autoComplete="current-password" /></label>
        <label className="field"><span>Nouveau mot de passe (10 caractères minimum)</span><input type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="new-password" /></label>
        <label className="field"><span>Confirmation</span><input type="password" value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} autoComplete="new-password" /></label>
        {f.confirm && f.confirm !== f.password && <small className="danger">Les mots de passe ne correspondent pas.</small>}
        <div className="form-actions"><button type="button" className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button className="btn btn-gold" disabled={!f.current || f.password.length < 10 || f.password !== f.confirm}>Enregistrer</button></div>
      </form>
    </Modal>
  );
}
