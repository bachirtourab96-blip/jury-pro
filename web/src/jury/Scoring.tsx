import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { uuid } from '../lib/api';
import { fmtNum } from '../lib/app';
import { useI18n } from '../lib/i18n';
import { outbox, type Pending } from '../lib/outbox';
import { ErrorBox, JuryHeader, Loading, ProgressBar, useJury, usePending } from './common';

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

  function askValidate() {
    setTouched(true);
    if (calc.missing.length || Object.keys(calc.errors).length) {
      document.querySelector('.crit-row.invalid input, .crit-row.invalid button')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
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

  return (
    <div className="jury-page scoring">
      <JuryHeader contest={contest} back={`/c/${cid}/participants`} />
      <main className="jury-main narrow">
        <section className="participant-banner">
          {P.photo_url ? <img src={P.photo_url} alt="" className="pb-photo" /> : <div className="pb-num">{String(P.order_no).padStart(2, '0')}</div>}
          <div>
            <h1 data-testid="participant-label">{P.label}</h1>
            <p className="muted">{t('order')} {P.order_no} · {P.position}/{P.count}</p>
          </div>
        </section>

        {locked && <div className="alert alert-lock">🔒 {pendingHere ? t('pendingMsg') : t('lockedMsg')}</div>}
        {reopened && <div className="alert alert-warn">{t('reopenedMsg')}</div>}
        {err ? <div className="alert alert-error" role="alert">{te(err)}{(err as any)?.body?.errors?.map((x: any) => <div key={x.criterionId}>{x.message}</div>)}</div> : null}

        <ol className="crit-list">
          {criteria.map((c, i) => {
            const v = values[c.id] ?? '';
            const bad = touched && (calc.errors[c.id] || calc.missing.includes(c.id));
            const live = calc.errors[c.id];
            return (
              <li key={c.id} className={`crit-row ${bad || live ? 'invalid' : ''}`}>
                <div className="crit-info">
                  <div className="crit-label">
                    <span className="crit-idx">{i + 1}</span>
                    {c.label}
                    {c.required ? <span className="req" title={t('required')}>*</span> : <span className="opt">{t('optional')}</span>}
                  </div>
                  {c.description && <div className="crit-desc">{c.description}</div>}
                  {c.weight !== 1 && <div className="crit-desc">{t('weight')} × {fmtNum(c.weight, locale)}</div>}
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
                  <div className="score-input">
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
      </main>

      <footer className="score-bar">
        <div className="sb-total">
          <span>{t('total')}</span>
          <strong data-testid="total">{fmtNum(calc.total, locale)}</strong>
          <span>/ {fmtNum(calc.max, locale)}</span>
          <ProgressBar value={pct} />
          <small className="muted">
            {touched && calc.missing.length > 0 ? <span className="danger">{calc.missing.length} {t('missingRequired')}</span> : saved && !locked ? `✓ ${t('savedLocal')} ${saved}` : ' '}
          </small>
        </div>
        {!locked && (
          <button className="btn btn-gold btn-xl" onClick={askValidate} data-testid="validate">{t('validate')}</button>
        )}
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
