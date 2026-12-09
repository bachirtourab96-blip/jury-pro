import { useEffect, useState, type FormEvent } from 'react';
import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { api, tokens } from '../lib/api';
import { Prefs, useApp } from '../lib/app';
import { useI18n } from '../lib/i18n';
import { LiveProvider, ToastProvider, useAdminApi, useLiveStatus } from './kit';
import { Dashboard } from './Dashboard';
import { ContestList } from './ContestList';
import { ContestDetail } from './ContestDetail';
import { Jurors } from './Jurors';
import { Templates } from './Templates';
import { Organizations } from './Organizations';
import { AuditLog } from './AuditLog';

export type Me = { id: number; username: string; display_name: string; org_id: number | null; org_name: string | null; mode: string };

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
  const { settings } = useApp();
  const [u, setU] = useState('');
  const [p, setP] = useState('');
  const [err, setErr] = useState<string | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    try {
      const r = await api('/api/admin/login', { body: { username: u, password: p } });
      tokens.setAdmin(r.token);
      window.location.replace('/admin');
    } catch (x) {
      setErr(te(x));
    }
  }
  return (
    <div className="login-page admin-login">
      <div className="login-top"><a href="/" className="back-btn"><span className="flip">←</span></a><Prefs compact /></div>
      <form className="login-card" onSubmit={submit}>
        <img src={settings.logo_url || '/icon.svg'} className="login-logo" alt="" />
        <h1>{t('a_login')}</h1>
        <label className="field"><span>{t('username')}</span><input value={u} onChange={(e) => setU(e.target.value)} autoComplete="username" name="username" /></label>
        <label className="field"><span>{t('password')}</span><input type="password" value={p} onChange={(e) => setP(e.target.value)} autoComplete="current-password" name="password" /></label>
        {err && <div className="alert alert-error">{err}</div>}
        <button className="btn btn-primary btn-xl" disabled={!u || !p}>{t('login')}</button>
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
          <Route path="concours" element={<ContestList me={me} />} />
          <Route path="concours/:id/*" element={<ContestDetail me={me} />} />
          <Route path="jures" element={<Jurors me={me} />} />
          <Route path="modeles" element={<Templates />} />
          {me.org_id === null && <Route path="organisations" element={<Organizations />} />}
          <Route path="historique" element={<AuditLog />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </Layout>
    </LiveProvider>
  );
}

function Layout({ me, children }: { me: Me; children: React.ReactNode }) {
  const { t } = useI18n();
  const { settings } = useApp();
  const live = useLiveStatus();
  const [open, setOpen] = useState(false);
  const link = (to: string, label: string, end = false) => (
    <NavLink to={to} end={end} onClick={() => setOpen(false)} className={({ isActive }) => (isActive ? 'on' : '')}>{label}</NavLink>
  );
  return (
    <div className={`admin ${open ? 'nav-open' : ''}`}>
      <aside className="sidebar">
        <div className="sb-brand"><img src={settings.logo_url || '/icon.svg'} alt="" /><div><strong>{settings.platform_name}</strong><small>{t('a_space')}</small></div></div>
        <nav>
          {link('/admin', t('a_dashboard'), true)}
          {link('/admin/concours', t('a_contests'))}
          {link('/admin/jures', t('a_jurors'))}
          {link('/admin/modeles', t('a_templates'))}
          {me.org_id === null && link('/admin/organisations', `${t('a_orgs')} · ${t('a_settings')}`)}
          {link('/admin/historique', t('a_audit'))}
        </nav>
        <div className="sb-foot">
          <div className={`live-dot ${live ? 'on' : ''}`}>{live ? 'Temps réel connecté' : 'Temps réel déconnecté'}</div>
          <div className="me"><strong>{me.display_name}</strong><small>{me.org_name ?? 'Super-administrateur'}</small></div>
          <button className="btn btn-ghost btn-sm" onClick={() => { tokens.setAdmin(null); window.location.replace('/admin/login'); }}>{t('logout')}</button>
        </div>
      </aside>
      <div className="admin-main">
        <div className="admin-top">
          <button className="icon-btn burger" onClick={() => setOpen(!open)} aria-label="Menu">☰</button>
          <div className="spacer" />
          <Prefs compact />
        </div>
        <div className="admin-content">{children}</div>
      </div>
    </div>
  );
}
