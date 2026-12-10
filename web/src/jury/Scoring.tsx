import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { uuid } from '../lib/api';
import { fmtNum } from '../lib/app';
import { useI18n } from '../lib/i18n';
import { outbox, type Pending } from '../lib/outbox';
import { ErrorBox, JuryHeader, Loading, ProgressBar, useJury, usePending } from './common';
import { Icon, Microphone } from '../lib/ui';

type Crit = { id: number; label: string; description: string; max_score: number; weight: number; score_type: 'points' | 'yesno'; required: boolean };

const parse = (s: string | undefined) => {
  if (s === undefined || s.trim() === '') return null;
  const n = Number(s.replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
};

/** ÉCRAN 4 — Notation : la grille s'adapte au concours sélectionné. */
export function Scoring() {
  const { cid = '', pid = '' } = useParams();
  const { t, te, locale } = useI18n();
  const nav = useNavigate();
  const { session, call } = useJury(cid);
  const pending = usePending(Number(cid), session?.jurorId);
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState<unknown>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [contest, setContest] = useState<any>(null);
  const draftKey = `jp.draft.${cid}.${session?.jurorId}.${pid}`;
  const timer = useRef<number>(undefined);

  const load = () => {
    setErr(null);
    Promise.all([call<any>(`/participants/${pid}`), call<any>('/session')])
      .then(([d, s]) => {
        setData(d);
        setContest(s.contest);
        const local = localStorage.getItem(draftKey);
        const src: Record<string, number | null> = local ? JSON.parse(local) : d.draft?.scores ?? d.evaluation?.scores ?? {};
        setValues(Object.fromEntries(Object.entries(src).filter(([, v]) => v !== null && v !== undefined).map(([k, v]) => [k, String(v)])));
      })
      .catch(setErr);
  };
  useEffect(() => { if (session) { setTouched(false); setConfirm(false); load(); } }, [cid, pid]);

  const criteria: Crit[] = data?.criteria ?? [];
  const pendingHere = pending.find((p) => p.participantId === Number(pid));
  const locked = data?.evaluation?.status === 'validated' || !!pendingHere;
  const reopened = data?.evaluation?.status === 'reopened';

  const calc = useMemo(() => {
    let total = 0;
    let max = 0;
    let filled = 0;
    const errors: Record<number, string> = {};
    const missing: number[] = [];
    for (const c of criteria) {
      max += c.max_score * c.weight;
      const v = parse(values[c.id]);
      if (v === null) {
        if (c.required) missing.push(c.id);
        continue;
      }
      if (Number.isNaN(v)) errors[c.id] = '!';
      else if (v < 0) errors[c.id] = '≥ 0';
      else if (v > c.max_score) errors[c.id] = `≤ ${fmtNum(c.max_score, locale)}`;
      else if (c.score_type === 'points' && !data.allow_decimals && !Number.isInteger(v)) errors[c.id] = '0, 1, 2…';
      else if (Math.round(v * 100) !== v * 100) errors[c.id] = '0,01';
      else {
        total += v * c.weight;
        filled++;
      }
    }
    return { total: Math.round(total * 1000) / 1000, max, errors, missing, filled };
  }, [criteria, values, data, locale]);

  function setVal(id: number, raw: string) {
    if (locked) return;
    // Saisie directe : chiffres et séparateur décimal uniquement (aucune note négative possible)
    const clean = raw.replace(/[^0-9.,]/g, '').replace(/([.,].*)[.,]/g, '$1');
    const next = { ...values, [id]: clean };
    setValues(next);
    const scores = Object.fromEntries(Object.entries(next).map(([k, v]) => [k, parse(v as string) ?? null]).filter(([, v]) => v === null || Number.isFinite(v as number)));
    localStorage.setItem(draftKey, JSON.stringify(scores));
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      call(`/participants/${pid}/draft`, { method: 'PUT', body: { scores } })
        .then(() => setSaved(new Date().toLocaleTimeString(locale, { timeStyle: 'short' })))
        .catch(() => setSaved(null));
    }, 700);
  }

  /** Boutons − / + : pas de 1 (ou 0,5 si décimales autorisées), bornés entre 0 et le maximum. */
  function bump(c: Crit, dir: 1 | -1) {
    const step = data.allow_decimals ? 0.5 : 1;
    const cur = parse(values[c.id]);
    const base = cur === null || Number.isNaN(cur) ? (dir > 0 ? 0 : c.max_score) : cur + dir * step;
    const v = Math.min(c.max_score, Math.max(0, Math.round(base / step) * step));
    setVal(c.id, String(v).replace('.', ','));
  }

  async function saveDraftNow() {
    const scores = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, parse(v) ?? null]).filter(([, v]) => v === null || Number.isFinite(v as number)));
    localStorage.setItem(draftKey, JSON.stringify(scores));
    clearTimeout(timer.current);
    try {
      await call(`/participants/${pid}/draft`, { method: 'PUT', body: { scores } });
      setSaved(new Date().toLocaleTimeString(locale, { timeStyle: 'short' }));
    } catch {
      setSaved(`${t('offline')} · ${new Date().toLocaleTimeString(locale, { timeStyle: 'short' })}`);
    }
  }

  function askValidate() {
    setTouched(true);
    if (calc.missing.length || Object.keys(calc.errors).length) {
      document.querySelector('.crit2.invalid input, .crit2.invalid button')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setConfirm(true);
  }

  async function send() {
    setBusy(true);
    const p: Pending = {
      clientUuid: uuid(),
      contestId: Number(cid),
      jurorId: session!.jurorId,
      participantId: Number(pid),
      participantLabel: data.participant.label,
      scores: Object.fromEntries(criteria.map((c) => [String(c.id), parse(values[c.id]) ?? null])),
      total: calc.total,
      maxTotal: calc.max,
      validatedAt: new Date().toISOString(),
    };
    try {
      const ev = await outbox.send(p);
      localStorage.removeItem(draftKey);
      nav(`/c/${cid}/p/${pid}/transmis`, { replace: true, state: { evaluation: ev, pending: ev ? null : p, label: data.participant.label } });
    } catch (e) {
      setErr(e);
      setConfirm(false);
    } finally {
      setBusy(false);
    }
  }

  if (!session) return null;
  if (err && !data) return <ErrorBox error={err} retry={load} />;
  if (!data) return <Loading />;
  const P = data.participant;
  const pct = calc.max ? (calc.total / calc.max) * 100 : 0;

  const step = data.allow_decimals ? 0.5 : 1;
  return (
    <div className="jury-page scoring2">
      <JuryHeader cid={cid} contest={contest} back={`/c/${cid}/participants`}
        title={<div className="jh-title2"><strong>{contest?.name}</strong> <span>– {t('notation')}</span></div>} />
      <div className="score-stage" aria-hidden="true"><div className="stage-lights"><i /><i /><i /></div><Microphone /></div>
      <main className="jury-main score-main">
        <section className="pnav">
          <div className="pnav-id">
            {P.photo_url ? <img src={P.photo_url} alt="" className="pb-photo" /> : <div className="pb-num">{String(P.order_no).padStart(2, '0')}</div>}
            <div>
              <h1 data-testid="participant-label">{P.label}</h1>
              <p>{t('order')} {P.order_no}{P.name ? ` · ${P.code}` : ''}</p>
            </div>
          </div>
          <div className="pnav-arrows">
            <span><strong>{P.position}/{P.count}</strong> {t('participantsN')}</span>
            <button className="round-btn" disabled={!P.prev_id} onClick={() => nav(`/c/${cid}/p/${P.prev_id}`)} aria-label={t('prev')}><Icon name="chevronL" className="flip" /></button>
            <button className="round-btn" disabled={!P.next_id} onClick={() => nav(`/c/${cid}/p/${P.next_id}`)} aria-label={t('nextShort')}><Icon name="chevronR" className="flip" /></button>
          </div>
        </section>

        <section className="panel-light grid-panel">
          <div className="grid-head">
            <h2><Icon name="clipboard" /> {t('gridTitle')}</h2>
            <div className="grid-total">{t('total')} : <strong>{fmtNum(calc.total, locale)}</strong> / {fmtNum(calc.max, locale)}</div>
          </div>

          {locked && <div className="alert alert-lock"><Icon name="lock" size={18} /> {pendingHere ? t('pendingMsg') : t('lockedMsg')}</div>}
          {reopened && <div className="alert alert-warn">{t('reopenedMsg')}</div>}
          {err ? <div className="alert alert-error" role="alert">{te(err)}{(err as any)?.body?.errors?.map((x: any) => <div key={x.criterionId}>{x.message}</div>)}</div> : null}

          <ol className="crit-list2">
            {criteria.map((c, i) => {
              const v = values[c.id] ?? '';
              const bad = touched && (calc.errors[c.id] || calc.missing.includes(c.id));
              const live = calc.errors[c.id];
              return (
                <li key={c.id} className={`crit2 ${bad || live ? 'invalid' : ''}`}>
                  <span className="crit2-idx">{i + 1}</span>
                  <div className="crit2-info">
                    <div className="crit2-label">
                      {c.label}
                      {c.required ? <span className="req" title={t('required')}>*</span> : <span className="opt">{t('optional')}</span>}
                      {data.use_weights && c.weight !== 1 && <span className="opt">× {fmtNum(c.weight, locale)}</span>}
                    </div>
                    {c.description && <div className="crit2-desc">{c.description}</div>}
                  </div>
                  {c.score_type === 'yesno' ? (
                    <div className="yesno" role="radiogroup" aria-label={c.label}>
                      <button type="button" role="radio" aria-checked={v === String(c.max_score)} className={v === String(c.max_score) ? 'on' : ''} disabled={locked} onClick={() => setVal(c.id, String(c.max_score))}>
                        {t('yes')} <small>({fmtNum(c.max_score, locale)})</small>
                      </button>
                      <button type="button" role="radio" aria-checked={v === '0'} className={v === '0' ? 'on' : ''} disabled={locked} onClick={() => setVal(c.id, '0')}>
                        {t('no')} <small>(0)</small>
                      </button>
                    </div>
                  ) : (
                    <div className="stepper">
                      <button type="button" className="step-btn" disabled={locked} onClick={() => bump(c, -1)} aria-label={`${t('decreaseScore')} ${c.label}`}><Icon name="minus" /></button>
                      <input
                        type="text"
                        inputMode={data.allow_decimals ? 'decimal' : 'numeric'}
                        enterKeyHint="next"
                        aria-label={`${c.label} (${t('max')} ${c.max_score})`}
                        value={v}
                        disabled={locked}
                        placeholder="—"
                        onChange={(e) => setVal(c.id, e.target.value)}
                        onFocus={(e) => e.target.select()}
                        data-testid={`score-${i + 1}`}
                      />
                      <button type="button" className="step-btn" disabled={locked} onClick={() => bump(c, 1)} aria-label={`${t('increaseScore')} ${c.label}`}><Icon name="plus" /></button>
                      <span className="score-max">/ {fmtNum(c.max_score, locale)}</span>
                    </div>
                  )}
                  {(live || (touched && calc.missing.includes(c.id))) && (
                    <div className="crit-error">{live ? `${t('max')} ${fmtNum(c.max_score, locale)} · ${live}` : t('required')}</div>
                  )}
                </li>
              );
            })}
          </ol>
          {data.allow_decimals && <p className="muted small">± {fmtNum(step, locale)} · {t('max')} 2 déc.</p>}
        </section>
      </main>

      <footer className="score-bar2">
        <div className="sb-total">
          <span>{t('totalGeneral')}</span>
          <strong data-testid="total">{fmtNum(calc.total, locale)}</strong>
          <span>/ {fmtNum(calc.max, locale)}</span>
          <ProgressBar value={pct} />
          <small className="muted">
            {touched && calc.missing.length > 0 ? <span className="danger">{calc.missing.length} {t('missingRequired')}</span> : saved && !locked ? `✓ ${t('savedLocal')} ${saved}` : ' '}
          </small>
        </div>
        <div className="sb-actions">
          <button className="btn btn-outline" onClick={() => nav(`/c/${cid}/participants`)}><Icon name="arrowL" size={18} className="flip" /> {t('back')}</button>
          {!locked && <button className="btn btn-outline" onClick={saveDraftNow} data-testid="save-draft"><Icon name="save" size={18} /> {t('saveDraft')}</button>}
          {!locked && <button className="btn btn-gold btn-lg" onClick={askValidate} data-testid="validate"><Icon name="check" size={18} /> {t('validate')}</button>}
        </div>
      </footer>

      {confirm && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="cf-title">
          <div className="modal">
            <h2 id="cf-title">{t('confirmTitle')} — {P.label}</h2>
            <table className="recap">
              <tbody>
                {criteria.map((c) => (
                  <tr key={c.id}>
                    <td>{c.label}{c.weight !== 1 ? ` (×${fmtNum(c.weight, locale)})` : ''}</td>
                    <td className="num">{values[c.id] ? fmtNum(parse(values[c.id]), locale) : '—'} / {fmtNum(c.max_score, locale)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr><td>{t('total')}</td><td className="num"><strong>{fmtNum(calc.total, locale)}</strong> / {fmtNum(calc.max, locale)}</td></tr>
              </tfoot>
            </table>
            <p className="confirm-msg">{t('confirmMsg')}</p>
            <div className="modal-actions">
              <button className="btn btn-ghost btn-lg" onClick={() => setConfirm(false)} disabled={busy}>{t('backToScoring')}</button>
              <button className="btn btn-gold btn-lg" onClick={send} disabled={busy} data-testid="confirm">{busy ? t('sending') : t('confirmSend')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
