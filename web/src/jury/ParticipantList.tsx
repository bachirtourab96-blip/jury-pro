import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { tokens } from '../lib/api';
import { useI18n, type Key } from '../lib/i18n';
import { ErrorBox, JuryHeader, Loading, ProgressBar, useJury, usePending } from './common';

export type JP = { id: number; code: string; label: string; name?: string; order_no: number; photo_url?: string; status: 'todo' | 'in_progress' | 'validated'; reopened: boolean };

/** ÉCRAN 3 — Liste des participants (anonyme ou nominative selon l'administration). */
export function ParticipantList() {
  const { cid = '' } = useParams();
  const { t, te } = useI18n();
  const nav = useNavigate();
  const { session, call } = useJury(cid);
  const [info, setInfo] = useState<any>(null);
  const [list, setList] = useState<JP[] | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [filter, setFilter] = useState<'all' | 'todo' | 'done'>('all');
  const pending = usePending(Number(cid), session?.jurorId);

  const load = () => {
    setErr(null);
    Promise.all([call('/session'), call<JP[]>('/participants')]).then(([s, l]) => { setInfo(s); setList(l); }).catch(setErr);
  };
  useEffect(() => { if (session) load(); }, [cid]);
  // Rafraîchit les statuts lorsque la file hors connexion se vide
  useEffect(() => { if (session && list && pending.length === 0) load(); }, [pending.length]);

  const rows = useMemo(() => {
    const pend = new Set(pending.map((p) => p.participantId));
    return (list ?? []).map((p) => ({ ...p, view: pend.has(p.id) && p.status !== 'validated' ? 'pending' : p.status }));
  }, [list, pending]);

  if (!session) return null;
  if (err && !list) return <ErrorBox error={err} retry={load} />;
  if (!list || !info) return <Loading />;

  const validated = rows.filter((r) => r.view === 'validated').length;
  const percent = rows.length ? Math.round((validated / rows.length) * 100) : 0;
  const shown = rows.filter((r) => (filter === 'all' ? true : filter === 'done' ? r.view === 'validated' || r.view === 'pending' : r.view === 'todo' || r.view === 'in_progress'));
  const logout = () => { tokens.setJury(cid, null); nav('/'); };

  return (
    <div className="jury-page">
      <JuryHeader contest={info.contest} back="/" right={<button className="btn btn-ghost btn-sm" onClick={logout}>{t('logout')}</button>} />
      <main className="jury-main">
        <div className="list-head">
          <div>
            <h1>{t('participantsTitle')}</h1>
            <p className="muted">{info.juror.display_name}</p>
          </div>
          <div className="progress-box">
            <div className="progress-num"><strong>{validated}</strong>/{rows.length} {t('evaluated')} · {percent} %</div>
            <ProgressBar value={percent} label={t('progress')} />
          </div>
        </div>

        {pending.length > 0 && <div className="alert alert-warn">{pending.length} {t('pendingCount')}</div>}
        {info.finished_at && <div className="alert alert-ok">{t('sessionClosed')}</div>}
        {!info.finished_at && rows.length > 0 && validated === rows.length && (
          <button className="btn btn-gold btn-xl wide" onClick={() => nav(`/c/${cid}/fin`)}>{t('allValidatedCta')}</button>
        )}

        <div className="chips" role="tablist">
          {(['all', 'todo', 'done'] as const).map((f) => (
            <button key={f} role="tab" aria-selected={filter === f} className={`chip ${filter === f ? 'on' : ''}`} onClick={() => setFilter(f)}>
              {t(f === 'all' ? 'filterAll' : f === 'todo' ? 'filterTodo' : 'filterDone')}
            </button>
          ))}
        </div>

        {err ? <div className="alert alert-error">{te(err)}</div> : null}
        <ul className="participant-grid">
          {shown.map((p) => (
            <li key={p.id}>
              <button className={`participant-card ps-${p.view}`} onClick={() => nav(`/c/${cid}/p/${p.id}`)} data-testid={`participant-${p.code}`}>
                {p.photo_url ? <img src={p.photo_url} alt="" className="pc-photo" /> : <div className="pc-num">{String(p.order_no).padStart(2, '0')}</div>}
                <div className="pc-body">
                  <div className="pc-label">{p.label}</div>
                  <div className="pc-meta">{t('order')} {p.order_no}{p.name ? ` · ${p.code}` : ''}</div>
                  <span className={`pstatus ps-${p.view}`}>{t(`ps_${p.view}` as Key)}</span>
                </div>
              </button>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
