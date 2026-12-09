export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public body: any) {
    super(message);
  }
}

export type Area = 'jury' | 'admin';

const ADMIN_KEY = 'jp.admin.token';
const juryKey = (contestId: number | string) => `jp.jury.${contestId}`;

export const tokens = {
  admin: () => localStorage.getItem(ADMIN_KEY),
  setAdmin: (t: string | null) => (t ? localStorage.setItem(ADMIN_KEY, t) : localStorage.removeItem(ADMIN_KEY)),
  jury: (cid: number | string) => {
    const raw = localStorage.getItem(juryKey(cid));
    return raw ? (JSON.parse(raw) as { token: string; jurorId: number; name: string }) : null;
  },
  setJury: (cid: number | string, v: { token: string; jurorId: number; name: string } | null) =>
    v ? localStorage.setItem(juryKey(cid), JSON.stringify(v)) : localStorage.removeItem(juryKey(cid)),
};

type Opts = { method?: string; body?: unknown; token?: string | null; form?: FormData; signal?: AbortSignal };

export async function api<T = any>(path: string, o: Opts = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (o.token) headers.Authorization = `Bearer ${o.token}`;
  let body: BodyInit | undefined;
  if (o.form) body = o.form;
  else if (o.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(o.body);
  }
  let res: Response;
  try {
    res = await fetch(path, { method: o.method ?? (body ? 'POST' : 'GET'), headers, body, signal: o.signal });
  } catch (e: any) {
    if (e?.name === 'AbortError') throw e;
    throw new ApiError(0, 'OFFLINE', 'Connexion au serveur impossible.', null);
  }
  const data = res.headers.get('content-type')?.includes('json') ? await res.json() : null;
  if (!res.ok) throw new ApiError(res.status, data?.code ?? 'ERROR', data?.message ?? `Erreur ${res.status}`, data);
  return data as T;
}

/** Téléchargement authentifié (exports PDF/Excel). */
export async function download(path: string, token: string | null) {
  const res = await fetch(path, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!res.ok) {
    const d = await res.json().catch(() => null);
    throw new ApiError(res.status, d?.code ?? 'ERROR', d?.message ?? 'Export impossible.', d);
  }
  const blob = await res.blob();
  const name = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? 'export';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export const uuid = () =>
  (crypto as any).randomUUID?.() ??
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
