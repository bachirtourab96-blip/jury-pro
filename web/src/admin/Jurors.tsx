import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { fmtDate, fmtNum } from '../lib/app';
import type { Me } from './AdminApp';
import { Modal, errText, useAdminApi, useLoad, useToast } from './kit';

const genPassword = () => {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  return Array.from(crypto.getRandomValues(new Uint32Array(10)), (n) => a[n % a.length]).join('');
};

export function Jurors({ me }: { me: Me }) {
  const call = useAdminApi();
  const toast = useToast();
  const { data, reload } = useLoad(() => call<any[]>('/jurors'), []);
  const [sp, setSp] = useSearchParams();
  const [edit, setEdit] = useState<any | null>(null);
  const [detail, setDetail] = useState<any | null>(null);
  const [q, setQ] = useState('');
  useEffect(() => {
    const j = sp.get('j');
    if (j && data) setDetail(data.find((x) => x.id === Number(j)) ?? null);
  }, [sp, data]);

  async function reset(j: any) {
    const pw = prompt(`Nouveau mot de passe pour ${j.username} (6 caractères min.) :`, genPassword());
    if (!pw) return;
    try { await call(`/jurors/${j.id}/reset-password`, { body: { password: pw } }); toast(`Mot de passe réinitialisé. À communiquer au juré : ${pw}`, 'info'); }
    catch (e) { toast(errText(e), 'error'); }
  }
  async function toggle(j: any) {
    try {
      await call(`/jurors/${j.id}`, { method: 'PUT', body: { username: j.username, display_name: j.display_name, email: j.email, phone: j.phone, active: !j.active, contestIds: j.assignments.map((a: any) => a.contest_id) } });
      toast(j.active ? 'Compte désactivé.' : 'Compte réactivé.');
      reload();
    } catch (e) { toast(errText(e), 'error'); }
  }

  const list = (data ?? []).filter((j) => `${j.display_name} ${j.username} ${j.org_name}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="page">
      <div className="page-head">
        <h1>Gestion des jurés</h1>
        <input className="search" placeholder="Rechercher…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn btn-gold" onClick={() => setEdit({})} data-testid="add-juror">+ Ajouter un juré</button>
      </div>
      <table className="table">
        <thead><tr><th>Juré</th><th>Identifiant</th>{me.org_id === null && <th>Organisation</th>}<th>Concours affectés / progression</th><th>Statut</th><th></th></tr></thead>
        <tbody>
          {list.map((j) => (
            <tr key={j.id} className={j.active ? '' : 'inactive'}>
              <td><strong>{j.display_name}</strong><br /><small className="muted">{j.email} {j.phone}</small></td>
              <td><code>{j.username}</code></td>
              {me.org_id === null && <td>{j.org_name}</td>}
              <td>
                {j.assignments.map((a: any) => (
                  <div key={a.contest_id} className="assign-line">
                    <span>{a.name}</span>
                    <span className="muted">{a.validated}/{a.total}</span>
                    {a.finished_at && <span className="badge status-closed">terminé</span>}
                  </div>
                ))}
                {!j.assignments.length && <span className="muted">Aucun</span>}
              </td>
              <td>{j.active ? <span className="badge status-ongoing">Actif</span> : <span className="badge badge-muted">Désactivé</span>}</td>
              <td className="row-actions">
                <button className="btn btn-ghost btn-sm" onClick={() => setSp({ j: String(j.id) })}>Évaluations</button>
                <button className="btn btn-ghost btn-sm" onClick={() => setEdit(j)}>Modifier</button>
                <button className="btn btn-ghost btn-sm" onClick={() => reset(j)}>Mot de passe</button>
                <button className="btn btn-ghost btn-sm danger" onClick={() => toggle(j)}>{j.active ? 'Désactiver' : 'Réactiver'}</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {edit && <JurorModal me={me} juror={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
      {detail && <JurorEvaluations juror={detail} onClose={() => { setDetail(null); setSp({}); }} />}
    </div>
  );
}

export function JurorModal({ me, juror, onClose, onSaved }: { me: Me; juror: any; onClose: () => void; onSaved: () => void }) {
  const call = useAdminApi();
  const toast = useToast();
  const contests = useLoad(() => call<any[]>('/contests'), []);
  const orgs = useLoad(() => (me.org_id === null ? call<any[]>('/organizations') : Promise.resolve([])), []);
  const isNew = !juror.id;
  const [f, setF] = useState({
    username: juror.username ?? '', display_name: juror.display_name ?? '', email: juror.email ?? '', phone: juror.phone ?? '',
    password: isNew ? genPassword() : '', active: juror.active ?? true, org_id: juror.org_id ?? null,
    contestIds: (juror.contestIds ?? juror.assignments?.map((a: any) => a.contest_id) ?? []) as number[],
  });
  const [created, setCreated] = useState<{ u: string; p: string } | null>(null);
  const toggle = (id: number) => setF({ ...f, contestIds: f.contestIds.includes(id) ? f.contestIds.filter((x) => x !== id) : [...f.contestIds, id] });

  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      if (isNew) {
        await call('/jurors', { body: { ...f, org_id: f.org_id ? Number(f.org_id) : null } });
        setCreated({ u: f.username, p: f.password });
      } else {
        const { password, org_id, ...rest } = f;
        await call(`/jurors/${juror.id}`, { method: 'PUT', body: rest });
        toast('Juré enregistré.');
        onSaved();
      }
    } catch (x) { toast(errText(x), 'error'); }
  }

  if (created) return (
    <Modal title="Compte juré créé" onClose={onSaved}>
      <p>Identifiants à communiquer au juré :</p>
      <div className="credentials"><div><span>Nom d'utilisateur</span><code>{created.u}</code></div><div><span>Mot de passe</span><code>{created.p}</code></div></div>
      <p className="muted small">Le mot de passe n'est plus affichable ensuite (il peut être réinitialisé).</p>
      <div className="form-actions"><button className="btn btn-gold" onClick={onSaved}>Terminé</button></div>
    </Modal>
  );

  return (
    <Modal title={isNew ? 'Ajouter un juré' : `Modifier ${juror.display_name}`} onClose={onClose} wide>
      <form className="form-grid" onSubmit={submit}>
        {isNew && me.org_id === null && (
          <label className="field"><span>Organisation *</span>
            <select value={f.org_id ?? ''} onChange={(e) => setF({ ...f, org_id: e.target.value as any })} required>
              <option value="">— Choisir —</option>
              {(orgs.data ?? []).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </label>
        )}
        <label className="field"><span>Nom affiché *</span><input value={f.display_name} onChange={(e) => setF({ ...f, display_name: e.target.value })} required /></label>
        <label className="field"><span>Nom d'utilisateur *</span><input value={f.username} onChange={(e) => setF({ ...f, username: e.target.value.trim() })} required pattern="[A-Za-z0-9._\-]{3,50}" /></label>
        {isNew && <label className="field"><span>Mot de passe initial *</span><div className="inline"><input value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required minLength={6} /><button type="button" className="btn btn-ghost btn-sm" onClick={() => setF({ ...f, password: genPassword() })}>Générer</button></div></label>}
        <label className="field"><span>E-mail</span><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
        <label className="field"><span>Téléphone</span><input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
        {!isNew && <label className="field check"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /><span>Compte actif</span></label>}
        <fieldset className="field span2">
          <legend>Affectation aux concours</legend>
          <div className="check-grid">
            {(contests.data ?? []).filter((c) => c.status !== 'closed' || f.contestIds.includes(c.id)).map((c) => (
              <label key={c.id} className="check"><input type="checkbox" checked={f.contestIds.includes(c.id)} onChange={() => toggle(c.id)} /> {c.name} <small className="muted">({c.org_name})</small></label>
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
