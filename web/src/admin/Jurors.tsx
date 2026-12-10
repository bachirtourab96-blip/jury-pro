import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { fmtDate, fmtNum } from '../lib/app';
import { Icon } from '../lib/ui';
import type { Me } from './AdminApp';
import { Modal, errText, useAdminApi, useLoad, useToast } from './kit';


export function Jurors({ me }: { me: Me }) {
  const call = useAdminApi();
  const toast = useToast();
  const { data, reload } = useLoad(() => call<any[]>('/jurors'), []);
  const contests = useLoad(() => call<any[]>('/contests'), []);
  const [sp, setSp] = useSearchParams();
  const [edit, setEdit] = useState<any | null>(null);
  const [detail, setDetail] = useState<any | null>(null);
  const [creds, setCreds] = useState<any[] | null>(null);
  const [q, setQ] = useState('');
  const [cf, setCf] = useState('');
  const [st, setSt] = useState('');
  useEffect(() => {
    const j = sp.get('j');
    if (j && data) setDetail(data.find((x) => x.id === Number(j)) ?? null);
  }, [sp, data]);
  const ro = me.access === 'observer';

  async function reset(j: any) {
    if (!confirm(`Générer un nouveau mot de passe pour ${j.display_name} ? L'ancien ne fonctionnera plus.`)) return;
    try { const r = await call(`/jurors/${j.id}/reset-password`, { body: {} }); setCreds([{ display_name: j.display_name, username: r.username, password: r.password }]); }
    catch (e) { toast(errText(e), 'error'); }
  }
  async function toggle(j: any) {
    if (j.active && !confirm(`Désactiver le compte de ${j.display_name} ? Il ne pourra plus se connecter. Ses évaluations sont conservées.`)) return;
    try {
      await call(`/jurors/${j.id}`, { method: 'PUT', body: { username: j.username, display_name: j.display_name, email: j.email, phone: j.phone, active: !j.active, contestIds: j.assignments.map((a: any) => a.contest_id) } });
      toast(j.active ? 'Compte désactivé.' : 'Compte réactivé.');
      reload();
    } catch (e) { toast(errText(e), 'error'); }
  }
  async function del(j: any) {
    if (!confirm(`Supprimer définitivement le compte de ${j.display_name} ?`)) return;
    try { await call(`/jurors/${j.id}`, { method: 'DELETE' }); toast('Compte supprimé.'); reload(); } catch (e) { toast(errText(e), 'error'); }
  }

  const list = (data ?? []).filter((j) => `${j.display_name} ${j.username} ${j.org_name} ${j.email}`.toLowerCase().includes(q.toLowerCase())
    && (!cf || j.assignments.some((a: any) => String(a.contest_id) === cf)) && (!st || (st === 'active') === j.active));
  return (
    <div className="page">
      <div className="page-head">
        <div className="searchbar small"><Icon name="search" size={18} /><input type="search" placeholder="Rechercher un juré…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="pill-select" value={cf} onChange={(e) => setCf(e.target.value)} aria-label="Concours"><option value="">Tous les concours</option>{(contests.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select className="pill-select" value={st} onChange={(e) => setSt(e.target.value)} aria-label="Statut"><option value="">Tous les comptes</option><option value="active">Actifs</option><option value="inactive">Désactivés</option></select>
        <div className="spacer" />
        {!ro && <ImportJurorsButton me={me} onDone={(l) => { setCreds(l); reload(); }} />}
        {!ro && <button className="btn btn-gold" onClick={() => setEdit({})} data-testid="add-juror"><Icon name="plus" size={18} /> Nouveau juré</button>}
      </div>
      <section className="panel">
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Juré</th><th>Identifiant</th>{me.access === 'super' && <th>Organisation</th>}<th>Concours</th><th>Compte</th><th className="num">Évaluations</th><th></th></tr></thead>
            <tbody>
              {list.map((j) => (
                <tr key={j.id} className={j.active ? '' : 'inactive'}>
                  <td><div className="name-cell"><span className="avatar sm">{j.display_name.split(/\s+/).map((x: string) => x[0]).slice(0, 2).join('')}</span><span><strong>{j.display_name}</strong><br /><small className="muted">{[j.email, j.phone].filter(Boolean).join(' · ')}</small></span></div></td>
                  <td><code>{j.username}</code></td>
                  {me.access === 'super' && <td>{j.org_name}</td>}
                  <td>
                    {j.assignments.map((a: any) => (
                      <div key={a.contest_id} className="assign-line"><span>{a.name}</span><span className="muted">{a.validated}/{a.total}</span>{a.finished_at && <span className="badge status-closed">terminé</span>}</div>
                    ))}
                    {!j.assignments.length && <span className="muted">Aucun</span>}
                  </td>
                  <td>{j.active ? <span className="badge status-ongoing">Actif</span> : <span className="badge badge-muted">Désactivé</span>}</td>
                  <td className="num"><button className="linklike" onClick={() => setSp({ j: String(j.id) })}>{j.evaluations}</button></td>
                  <td className="row-actions">
                    {!ro && <>
                      <button className="btn btn-ghost btn-sm" onClick={() => setEdit(j)}><Icon name="edit" size={15} /> Modifier</button>
                      <button className="btn btn-ghost btn-sm" onClick={() => reset(j)} title="Nouveau mot de passe"><Icon name="key" size={15} /></button>
                      <button className={`btn btn-ghost btn-sm ${j.active ? 'danger' : ''}`} onClick={() => toggle(j)}>{j.active ? 'Désactiver' : 'Réactiver'}</button>
                      {j.evaluations === 0 && <button className="btn btn-ghost btn-sm danger" onClick={() => del(j)} aria-label="Supprimer"><Icon name="trash" size={15} /></button>}
                    </>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data && !list.length && <div className="empty">Aucun juré.</div>}
      </section>
      {edit && <JurorModal me={me} juror={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
      {detail && <JurorEvaluations juror={detail} onClose={() => { setDetail(null); setSp({}); }} />}
      {creds && <CredentialsModal list={creds} onClose={() => setCreds(null)} />}
    </div>
  );
}

/** Identifiants à communiquer : affichés une seule fois (copie / impression possibles). */
export function CredentialsModal({ list, onClose }: { list: { display_name: string; username: string; password: string }[]; onClose: () => void }) {
  const text = list.map((c) => `${c.display_name}\t${c.username}\t${c.password}`).join('\n');
  return (
    <Modal title={list.length > 1 ? `${list.length} comptes jurés` : 'Identifiants du juré'} onClose={onClose} wide={list.length > 1}>
      <p>Identifiants à communiquer au(x) juré(s) :</p>
      <div className="table-wrap"><table className="table compact credentials-table">
        <thead><tr><th>Juré</th><th>Nom d'utilisateur</th><th>Mot de passe</th></tr></thead>
        <tbody>{list.map((c) => <tr key={c.username}><td>{c.display_name}</td><td><code>{c.username}</code></td><td><code data-testid="new-password">{c.password}</code></td></tr>)}</tbody>
      </table></div>
      <p className="muted small"><Icon name="lock" size={14} /> Les mots de passe ne seront plus affichés ensuite (ils peuvent être régénérés).</p>
      <div className="form-actions">
        <button className="btn btn-ghost" onClick={() => navigator.clipboard?.writeText(text)}>Copier</button>
        <button className="btn btn-ghost" onClick={() => print()}>Imprimer</button>
        <button className="btn btn-gold" onClick={onClose}>Terminé</button>
      </div>
    </Modal>
  );
}

/** Import de plusieurs jurés depuis Excel / CSV (identifiants et mots de passe générés si absents). */
export function ImportJurorsButton({ me, contest, onDone }: { me: Me; contest?: any; onDone: (list: any[]) => void }) {
  const call = useAdminApi();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [orgAsk, setOrgAsk] = useState<File | null>(null);
  const orgs = useLoad(() => (me.access === 'super' && !contest ? call<any[]>('/organizations') : Promise.resolve([])), []);
  async function send(f: File, orgId?: number) {
    const fd = new FormData();
    fd.append('file', f);
    if (contest) { fd.append('contestId', String(contest.id)); fd.append('org_id', String(contest.org_id)); }
    else if (orgId) fd.append('org_id', String(orgId));
    setBusy(true);
    try { const r = await call('/jurors/import', { method: 'POST', form: fd }); toast(`${r.imported} juré(s) importé(s).`); onDone(r.jurors); }
    catch (e) { toast(errText(e), 'error'); } finally { setBusy(false); setOrgAsk(null); }
  }
  const pick = (f: File) => (me.access === 'super' && !contest ? setOrgAsk(f) : send(f));
  return (
    <>
      <label className="btn btn-ghost btn-sm" title="Colonnes : Nom, Identifiant, E-mail, Téléphone, Mot de passe (seul le nom est obligatoire)">
        <Icon name="upload" size={16} /> {busy ? 'Import…' : 'Importer des jurés'}
        <input type="file" hidden accept=".csv,.xlsx,.txt" onChange={(e) => { e.target.files?.[0] && pick(e.target.files[0]); e.target.value = ''; }} data-testid="import-jurors" />
      </label>
      {orgAsk && (
        <Modal title="Organisation des jurés importés" onClose={() => setOrgAsk(null)}>
          <div className="check-list">{(orgs.data ?? []).map((o) => <button key={o.id} className="btn btn-ghost" onClick={() => send(orgAsk, o.id)}>{o.name}</button>)}</div>
        </Modal>
      )}
    </>
  );
}

export function JurorModal({ me, juror, onClose, onSaved }: { me: Me; juror: any; onClose: () => void; onSaved: () => void }) {
  const call = useAdminApi();
  const toast = useToast();
  const contests = useLoad(() => call<any[]>('/contests'), []);
  const orgs = useLoad(() => (me.access === 'super' ? call<any[]>('/organizations') : Promise.resolve([])), []);
  const isNew = !juror.id;
  const [f, setF] = useState({
    username: juror.username ?? '', display_name: juror.display_name ?? '', email: juror.email ?? '', phone: juror.phone ?? '',
    password: '', active: juror.active ?? true, org_id: juror.org_id ?? null,
    contestIds: (juror.contestIds ?? juror.assignments?.map((a: any) => a.contest_id) ?? []) as number[],
  });
  const [suggest, setSuggest] = useState('');
  const [created, setCreated] = useState<any[] | null>(null);
  useEffect(() => {
    if (!isNew || f.display_name.trim().length < 2) return setSuggest('');
    const t = setTimeout(() => call(`/jurors/suggest-username?name=${encodeURIComponent(f.display_name)}`).then((r) => setSuggest(r.username)).catch(() => {}), 350);
    return () => clearTimeout(t);
  }, [f.display_name]);
  const toggle = (id: number) => setF({ ...f, contestIds: f.contestIds.includes(id) ? f.contestIds.filter((x) => x !== id) : [...f.contestIds, id] });

  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      if (isNew) {
        const r = await call('/jurors', { body: { ...f, org_id: f.org_id ? Number(f.org_id) : null } });
        setCreated([r]);
      } else {
        const { password, org_id, ...rest } = f;
        await call(`/jurors/${juror.id}`, { method: 'PUT', body: rest });
        toast('Juré enregistré.');
        onSaved();
      }
    } catch (x) { toast(errText(x), 'error'); }
  }

  if (created) return <CredentialsModal list={created} onClose={onSaved} />;
  const orgFilter = f.org_id ? Number(f.org_id) : null;
  return (
    <Modal title={isNew ? 'Nouveau juré' : `Modifier ${juror.display_name}`} onClose={onClose} wide>
      <form className="form-grid" onSubmit={submit}>
        {isNew && me.access === 'super' && (
          <label className="field"><span>Organisation *</span>
            <select value={f.org_id ?? ''} onChange={(e) => setF({ ...f, org_id: e.target.value as any })} required>
              <option value="">— Choisir —</option>
              {(orgs.data ?? []).filter((o) => o.active).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </label>
        )}
        <label className="field"><span>Nom et prénom *</span><input value={f.display_name} onChange={(e) => setF({ ...f, display_name: e.target.value })} required autoFocus name="display_name" /></label>
        <label className="field"><span>Nom d'utilisateur</span><input value={f.username} onChange={(e) => setF({ ...f, username: e.target.value.trim() })} pattern="[A-Za-z0-9._\-]{3,50}" placeholder={suggest ? `Automatique : ${suggest}` : 'Automatique'} name="username" required={!isNew} /></label>
        {isNew && <label className="field"><span>Mot de passe</span><input value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} minLength={6} placeholder="Généré automatiquement" name="password" /><small>Laissez vide : un mot de passe sûr est généré et affiché une seule fois.</small></label>}
        <label className="field"><span>E-mail</span><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
        <label className="field"><span>Téléphone</span><input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
        {!isNew && <label className="field check"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /><span>Compte actif</span></label>}
        <fieldset className="field span2">
          <legend>Concours affectés</legend>
          <div className="check-grid">
            {(contests.data ?? []).filter((c) => (c.status !== 'closed' || f.contestIds.includes(c.id)) && (!orgFilter || me.access !== 'super' || c.org_id === orgFilter || f.contestIds.includes(c.id))).map((c) => (
              <label key={c.id} className="check"><input type="checkbox" checked={f.contestIds.includes(c.id)} onChange={() => toggle(c.id)} /> {c.name} {me.access === 'super' && <small className="muted">({c.org_name})</small>}</label>
            ))}
          </div>
        </fieldset>
        <div className="form-actions span2"><button type="button" className="btn btn-ghost" onClick={onClose}>Annuler</button><button className="btn btn-gold">Enregistrer</button></div>
      </form>
    </Modal>
  );
}

function JurorEvaluations({ juror, onClose }: { juror: any; onClose: () => void }) {
  const call = useAdminApi();
  const { data } = useLoad(() => call<any[]>(`/jurors/${juror.id}/evaluations`), [juror.id]);
  return (
    <Modal title={`Évaluations — ${juror.display_name}`} onClose={onClose} wide>
      <div className="assign-summary">
        {juror.assignments.map((a: any) => {
          const pct = a.total ? Math.round((a.validated / a.total) * 100) : 0;
          return <div key={a.contest_id} className="mini-stat"><strong>{a.name}</strong><span>{a.validated}/{a.total} — {pct} %</span><div className="progress"><div className="progress-fill" style={{ width: `${pct}%` }} /></div></div>;
        })}
      </div>
      <table className="table compact">
        <thead><tr><th>Concours</th><th>Participant</th><th className="num">Total</th><th>Statut</th><th>Reçue</th><th>Accusé</th></tr></thead>
        <tbody>
          {(data ?? []).map((e) => (
            <tr key={e.id}><td>{e.contest_name}</td><td>{e.code} {e.full_name}</td><td className="num">{fmtNum(e.total)}/{fmtNum(e.max_total)}</td>
              <td>{e.status === 'validated' ? 'Validée' : 'Rouverte'}{e.version > 1 ? ` (v${e.version})` : ''}</td><td>{fmtDate(e.received_at)}</td><td><code>{e.receipt}</code></td></tr>
          ))}
        </tbody>
      </table>
      {data && !data.length && <p className="muted">Aucune évaluation.</p>}
    </Modal>
  );
}
