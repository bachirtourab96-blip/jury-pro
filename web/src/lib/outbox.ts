import { api, ApiError, tokens } from './api';

/**
 * File d'attente hors connexion des évaluations validées.
 * Chaque envoi porte un clientUuid : le serveur l'accepte une seule fois et renvoie
 * le même accusé de réception en cas de rejeu → aucune double validation possible.
 */
export type Pending = {
  clientUuid: string;
  contestId: number;
  jurorId: number;
  participantId: number;
  participantLabel: string;
  scores: Record<string, number | null>;
  total: number;
  maxTotal: number;
  validatedAt: string;
  error?: string;
};

const KEY = 'jp.outbox';
const RECEIPTS = 'jp.receipts';
const listeners = new Set<() => void>();

const read = (): Pending[] => JSON.parse(localStorage.getItem(KEY) ?? '[]');
const write = (v: Pending[]) => {
  localStorage.setItem(KEY, JSON.stringify(v));
  listeners.forEach((l) => l());
};

export const outbox = {
  all: read,
  forContest: (cid: number, jid: number) => read().filter((p) => p.contestId === cid && p.jurorId === jid),
  add(p: Pending) {
    write([...read().filter((x) => x.clientUuid !== p.clientUuid), p]);
  },
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  receipt(clientUuid: string) {
    return (JSON.parse(localStorage.getItem(RECEIPTS) ?? '{}') as Record<string, any>)[clientUuid] ?? null;
  },
  /** Envoie une évaluation ; renvoie l'accusé de réception ou null si hors connexion (mise en file). */
  async send(p: Pending): Promise<any | null> {
    const session = tokens.jury(p.contestId);
    try {
      const r = await api('/api/jury/evaluations', {
        token: session?.token,
        body: { participantId: p.participantId, clientUuid: p.clientUuid, validatedAt: p.validatedAt, scores: p.scores },
      });
      const rec = JSON.parse(localStorage.getItem(RECEIPTS) ?? '{}');
      rec[p.clientUuid] = r.evaluation;
      localStorage.setItem(RECEIPTS, JSON.stringify(rec));
      write(read().filter((x) => x.clientUuid !== p.clientUuid));
      return r.evaluation;
    } catch (e) {
      if (e instanceof ApiError && (e.status === 0 || e.status === 503 || e.status >= 500)) {
        this.add(p);
        return null;
      }
      if (e instanceof ApiError && e.status === 401) {
        // Session expirée : l'évaluation reste en file, elle partira à la prochaine connexion
        this.add({ ...p, error: 'SESSION_EXPIRED' });
        return null;
      }
      write(read().filter((x) => x.clientUuid !== p.clientUuid));
      throw e;
    }
  },
  async flush() {
    for (const p of read()) {
      try {
        await this.send(p);
      } catch (e: any) {
        // Refus définitif du serveur (ex. déjà validée) : on le retire de la file
        console.warn('Synchronisation refusée', e?.message);
      }
    }
  },
};

let started = false;
export function startOutboxSync() {
  if (started) return;
  started = true;
  window.addEventListener('online', () => outbox.flush());
  setInterval(() => navigator.onLine && read().length && outbox.flush(), 15000);
  if (navigator.onLine) outbox.flush();
}
