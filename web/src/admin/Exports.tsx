import { useState } from 'react';
import { errText, exportFile, useAdminApi, useLoad, useToast } from './kit';

/** H. Exportation PDF / Excel. */
export function Exports({ contest }: { contest: any }) {
  const call = useAdminApi();
  const toast = useToast();
  const jurors = useLoad(() => call<any[]>(`/contests/${contest.id}/jurors`), [contest.id]);
  const parts = useLoad(() => call<any[]>(`/contests/${contest.id}/participants`), [contest.id]);
  const [j, setJ] = useState('');
  const [p, setP] = useState('');
  const [busy, setBusy] = useState('');
  const go = async (path: string) => {
    setBusy(path);
    try { await exportFile(`/contests/${contest.id}/export/${path}`); } catch (e) { toast(errText(e), 'error'); } finally { setBusy(''); }
  };
  const Btn = ({ path, label, kind }: { path: string; label: string; kind: string }) => (
    <button className="export-btn" onClick={() => go(path)} disabled={!!busy}><span className={`ext ext-${kind}`}>{kind.toUpperCase()}</span>{busy === path ? 'Génération…' : label}</button>
  );
  return (
    <section className="panel">
      <h2>Exports {contest.final_ranking ? '(classement définitif)' : '(classement provisoire)'}</h2>
      <div className="export-grid">
        <Btn path="report.pdf" label="Rapport final du concours" kind="pdf" />
        <Btn path="ranking.pdf" label="Classement (PDF)" kind="pdf" />
        <Btn path="results.xlsx" label="Résultats Excel complets (classement, notes, jurés, manquantes, grille)" kind="xlsx" />
        <Btn path="participants.xlsx" label="Liste des participants" kind="xlsx" />
        <Btn path="missing.pdf" label="Évaluations manquantes" kind="pdf" />
      </div>
      <div className="export-grid">
        <div className="export-pick">
          <label className="field"><span>Récapitulatif par juré</span>
            <select value={j} onChange={(e) => setJ(e.target.value)}><option value="">— Choisir un juré —</option>{(jurors.data ?? []).map((x) => <option key={x.id} value={x.id}>{x.display_name}</option>)}</select></label>
          <button className="btn btn-ghost" disabled={!j || !!busy} onClick={() => go(`juror/${j}.pdf`)}>Télécharger le PDF</button>
        </div>
        <div className="export-pick">
          <label className="field"><span>Relevé individuel d'un participant</span>
            <select value={p} onChange={(e) => setP(e.target.value)}><option value="">— Choisir un participant —</option>{(parts.data ?? []).map((x) => <option key={x.id} value={x.id}>{x.code} {x.full_name}</option>)}</select></label>
          <button className="btn btn-ghost" disabled={!p || !!busy} onClick={() => go(`participant/${p}.pdf`)}>Télécharger le PDF</button>
        </div>
      </div>
    </section>
  );
}
