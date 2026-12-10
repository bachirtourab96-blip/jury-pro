import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { fmtDate, fmtNum } from '../lib/app';
import { useI18n } from '../lib/i18n';
import { outbox } from '../lib/outbox';
import { JuryHeader, Loading, useJury, usePending } from './common';
import type { JP } from './ParticipantList';

/** ÉCRAN 5 — Confirmation de transmission + accusé de réception du serveur. */
export function Transmitted() {
  const { cid = '', pid = '' } = useParams();
  const { t, locale } = useI18n();
  const nav = useNavigate();
  const st = (useLocation().state ?? {}) as { evaluation?: any; pending?: any; label?: string };
  const { session, call } = useJury(cid);
  const pending = usePending(Number(cid), session?.jurorId);
  const [ev, setEv] = useState<any>(st.evaluation ?? null);
  const [label, setLabel] = useState(st.label ?? '');
  const [list, setList] = useState<JP[] | null>(null);
  const [contest, setContest] = useState<any>(null);
  const stillPending = st.pending && pending.some((p) => p.clientUuid === st.pending.clientUuid);

  useEffect(() => {
    if (!session) return;
    call<JP[]>('/participants').then(setList).catch(() => {});
    call<any>('/session').then((s) => setContest(s.contest)).catch(() => {});
    if (!ev && !st.pending) call<any>(`/participants/${pid}`).then((d) => { setEv(d.evaluation); setLabel(d.participant.label); }).catch(() => {});
  }, [cid, pid]);
  // Hors-ligne puis synchronisé : affiche l'accusé de réception reçu
  useEffect(() => {
    if (st.pending && !stillPending && !ev) setEv(outbox.receipt(st.pending.clientUuid));
  }, [stillPending]);

  if (!session) return null;
  if (!ev && !st.pending) return <Loading />;

  const done = new Set([...(list ?? []).filter((p) => p.status === 'validated').map((p) => p.id), ...pending.map((p) => p.participantId), Number(pid)]);
  const order = list ?? [];
  const idx = order.findIndex((p) => p.id === Number(pid));
  const next = [...order.slice(idx + 1), ...order.slice(0, Math.max(idx, 0))].find((p) => !done.has(p.id));
  const total = ev?.total ?? st.pending?.total;
  const max = ev?.max_total ?? st.pending?.maxTotal;
  const ok = !!ev && !stillPending;

  return (
    <div className="jury-page">
      <JuryHeader cid={cid} contest={contest} />
      <main className="jury-main narrow">
        <div className={`done-card ${ok ? 'ok' : 'pending'}`}>
          <div className="done-icon" aria-hidden>{ok ? '✓' : '⏳'}</div>
          <h1 data-testid="transmitted-title">{ok ? t('sentTitle') : t('pendingTitle')}</h1>
          {!ok && <p>{t('pendingMsg')}</p>}
          <dl className="kv">
            <div><dt>{t('participant')}</dt><dd>{label}</dd></div>
            <div><dt>{t('totalScore')}</dt><dd><strong>{fmtNum(total, locale)}</strong> / {fmtNum(max, locale)}</dd></div>
            <div><dt>{t('validatedAt')}</dt><dd>{fmtDate(ev?.validated_at ?? st.pending?.validatedAt, locale)}</dd></div>
            {ok && <div><dt>{t('receivedAt')}</dt><dd>{fmtDate(ev.received_at, locale)}</dd></div>}
            {ok && <div><dt>{t('receipt')}</dt><dd><code data-testid="receipt">{ev.receipt}</code></dd></div>}
          </dl>
        </div>
        <div className="done-actions">
          {next ? (
            <button className="btn btn-gold btn-xl" onClick={() => nav(`/c/${cid}/p/${next.id}`, { replace: true })} data-testid="next">{t('next')} →</button>
          ) : (
            <button className="btn btn-gold btn-xl" onClick={() => nav(`/c/${cid}/fin`, { replace: true })} data-testid="to-finish">{t('finishSession')}</button>
          )}
          <button className="btn btn-ghost btn-xl" onClick={() => nav(`/c/${cid}/participants`, { replace: true })}>{t('backToList')}</button>
        </div>
      </main>
    </div>
  );
}
