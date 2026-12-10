import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useI18n, type Key } from '../lib/i18n';
import { Icon } from '../lib/ui';
import { ErrorBox, JuryHeader, Loading, ProgressBar, useJury, usePending } from './common';

export type JP = { id: number; code: string; label: string; name?: string; order_no: number; photo_url?: string; status: 'todo' | 'in_progress' | 'validated'; reopened: boolean };
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** ÉCRAN 3 — Participants à évaluer (anonymes ou nominatifs selon le concours). Aucune note d'autre juré n'est chargée. */
export function ParticipantList() {
  const { cid = '' } = useParams();
  const { t, te } = useI18n();
  const nav = useNavigate();
  const { session, call } = useJury(cid);
  const [info, setInfo] = useState<any>(null);
  const [list, setList] = useState<JP[] | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [filter, setFilter] = useState<'all' | 'todo' | 'done'>('all');
  const [query, setQuery] = useState('');
  const pending = usePending(Number(cid), session?.jurorId);

  const load = () => {
    setErr(null);
    Promise.all([call('/session'), call<JP[]>('/participants')]).then(([s, l]) => { setInfo(s); setList(l); }).catch(setErr);
  };
  useEffect(() => {
    if (!session) return;
    load();
    // Actualisation automatique (répartition modifiée, réouverture par l'administration…) et présence « connecté »
    const id = setInterval(() => navigator.onLine && load(), 45_000);
    return () => clearInterval(id);
  }, [cid]);
  // Rafraîchit les statuts lorsque la file hors connexion se vide
  useEffect(() => { if (session && list && pending.length === 0) load(); }, [pending.length]);

  const rows = useMemo(() => {
    const pend = new Set(pending.map((p) => p.participantId));
    return (list ?? []).map((p) => ({ ...p, view: pend.has(p.id) && p.status !== 'validated' ? 'pending' : p.status }));
  }, [list, pending]);

  if (!session) return null;
  if (err && !list) return <ErrorBox error={err} retry={load} />;
  if (!list || !info) return <Loading />;

  const isDone = (v: string) => v === 'validated' || v === 'pending';
  const validated = rows.filter((r) => r.view === 'validated').length;
  const doneCount = rows.filter((r) => isDone(r.view)).length;
  const percent = rows.length ? Math.round((validated / rows.length) * 100) : 0;
  const counts = { all: rows.length, todo: rows.length - doneCount, done: doneCount };
  const qn = norm(query.trim());
  const shown = rows
    .filter((r) => (filter === 'all' ? true : filter === 'done' ? isDone(r.view) : !isDone(r.view)))
    .filter((r) => !qn || norm(`${r.label} ${r.code} ${r.order_no}`).includes(qn));

  return (
    <div className="jury-page jury-stage">
      <JuryHeader cid={cid} contest={info.contest} />
      <main className="jury-main">
        <section className="panel-light list-panel">
          <div className="list-head2">
            <div>
              <h1>{t('participantsTitle')}</h1>
              <p className="muted"><Icon name="user" size={16} /> {info.juror.display_name}</p>
            </div>
            <div className="progress-box2">
              <div className="progress-num"><strong>{validated} / {rows.length}</strong> {t('evaluated')} – <strong>{percent} %</strong></div>
              <ProgressBar value={percent} label={t('progress')} />
            </div>
          </div>

          {pending.length > 0 && <div className="alert alert-warn">{pending.length} {t('pendingCount')}</div>}
          {info.finished_at && <div className="alert alert-ok">{t('sessionClosed')}</div>}
          {!info.finished_at && rows.length > 0 && validated === rows.length && (
            <button className="btn btn-gold btn-xl wide" onClick={() => nav(`/c/${cid}/fin`)}>{t('allValidatedCta')}</button>
          )}

          <div className="list-tools">
            <div className="filters dark" role="tablist">
              {(['all', 'todo', 'done'] as const).map((f) => (
                <button key={f} role="tab" aria-selected={filter === f} className={`fchip ${filter === f ? 'on' : ''}`} onClick={() => setFilter(f)}>
                  {t(f === 'all' ? 'filterAll' : f === 'todo' ? 'filterTodo' : 'filterDone')} <span className="fcount">({counts[f]})</span>
                </button>
              ))}
            </div>
            <div className="searchbar small">
              <Icon name="search" size={18} />
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('searchParticipant')} aria-label={t('searchParticipant')} />
            </div>
          </div>

          {err ? <div className="alert alert-error">{te(err)}</div> : null}
          {rows.length === 0 && <p className="empty">{t('noParticipant')}</p>}
          <ul className="plist">
            {shown.map((p) => (
              <li key={p.id}>
                <button className={`pcard ps-${p.view}`} onClick={() => nav(`/c/${cid}/p/${p.id}`)} data-testid={`participant-${p.code}`}>
                  {p.photo_url ? <img src={p.photo_url} alt="" className="pcard-photo" /> : <span className="pcard-num">{String(p.order_no).padStart(2, '0')}</span>}
                  <span className="pcard-body">
                    <span className="pcard-label">{p.label}</span>
                    <span className="pcard-meta">{t('order')} {p.order_no}{p.name ? ` · ${p.code}` : ''}</span>
                  </span>
                  <span className={`pstatus ps-${p.view}`}>{t(`ps_${p.view}` as Key)}</span>
                  <Icon name="chevronR" className="pcard-chev flip" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
