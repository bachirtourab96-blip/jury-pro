import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError, download, tokens } from '../lib/api';

/** Appels API administrateur : jeton + déconnexion automatique si la session expire. */
export function useAdminApi() {
  const nav = useNavigate();
  return useCallback(
    async <T = any,>(path: string, o: { method?: string; body?: unknown; form?: FormData } = {}): Promise<T> => {
      try {
        return await api<T>(`/api/admin${path}`, { ...o, token: tokens.admin() });
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) {
          tokens.setAdmin(null);
          nav('/admin/login', { replace: true });
        }
        throw e;
      }
    },
    [nav],
  );
}

export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(() => {
    setLoading(true);
    return fn().then((d) => { setData(d); setError(null); }).catch(setError).finally(() => setLoading(false));
  }, deps); // eslint-disable-line
  useEffect(() => { reload(); }, [reload]);
  return { data, error, loading, reload, setData };
}

export const exportFile = (path: string) => download(`/api/admin${path}`, tokens.admin());

// ---------- temps réel (SSE) ----------
type Listener = (type: string, data: any) => void;
const LiveCtx = createContext<{ on: (l: Listener) => () => void; connected: boolean }>(null as any);

export function LiveProvider({ children }: { children: ReactNode }) {
  const listeners = useRef(new Set<Listener>());
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    const es = new EventSource(`/api/admin/stream?token=${encodeURIComponent(tokens.admin() ?? '')}`);
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);
    for (const type of ['evaluation', 'juror_finished', 'evaluation_reopened', 'contest_status', 'notification']) {
      es.addEventListener(type, (e) => {
        const d = JSON.parse((e as MessageEvent).data);
        listeners.current.forEach((l) => l(type, d));
      });
    }
    return () => es.close();
  }, []);
  const on = useCallback((l: Listener) => { listeners.current.add(l); return () => { listeners.current.delete(l); }; }, []);
  return <LiveCtx.Provider value={{ on, connected }}>{children}</LiveCtx.Provider>;
}
export function useLive(l: Listener, deps: unknown[]) {
  const { on } = useContext(LiveCtx);
  useEffect(() => on(l), deps); // eslint-disable-line
}
export const useLiveStatus = () => useContext(LiveCtx).connected;

// ---------- notifications ----------
type Toast = { id: number; text: string; kind: 'ok' | 'error' | 'info' };
const ToastCtx = createContext<(text: string, kind?: Toast['kind']) => void>(() => {});
export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const push = useCallback((text: string, kind: Toast['kind'] = 'ok') => {
    const id = Math.random();
    setList((l) => [...l, { id, text, kind }]);
    setTimeout(() => setList((l) => l.filter((x) => x.id !== id)), 4500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite">{list.map((t) => <div key={t.id} className={`toast toast-${t.kind}`}>{t.text}</div>)}</div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);
export const errText = (e: unknown) => (e as any)?.message ?? String(e);

// ---------- UI ----------
export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head"><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="Fermer">✕</button></div>
        {children}
      </div>
    </div>
  );
}

export function Stat({ label, value, accent }: { label: string; value: ReactNode; accent?: boolean }) {
  return <div className={`stat ${accent ? 'accent' : ''}`}><div className="stat-v">{value}</div><div className="stat-l">{label}</div></div>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function ImageField({ label, value, onChange }: { label: string; value: string | null | undefined; onChange: (v: string | null) => void }) {
  const call = useAdminApi();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  async function up(f: File) {
    const fd = new FormData();
    fd.append('file', f);
    setBusy(true);
    try {
      const r = await call('/upload', { method: 'POST', form: fd });
      onChange(r.url);
    } catch (e) {
      toast(errText(e), 'error');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="field">
      <span>{label}</span>
      <div className="image-field">
        {value ? <img src={value} alt="" /> : <div className="img-ph">—</div>}
        <label className="btn btn-ghost btn-sm">
          {busy ? '…' : 'Téléverser'}
          <input type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && up(e.target.files[0])} />
        </label>
        {value && <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange(null)}>Retirer</button>}
      </div>
    </div>
  );
}

export const STATUS_LABEL: Record<string, string> = { draft: 'Brouillon', upcoming: 'Prochainement', ongoing: 'Évaluations en cours', closed: 'Clôturé' };
