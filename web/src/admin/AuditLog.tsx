import { fmtDate } from '../lib/app';
import { useAdminApi, useLoad } from './kit';

const LABELS: Record<string, string> = {
  'jury.login': 'Connexion juré', 'jury.login_failed': 'Échec de connexion juré', 'jury.login_not_assigned': 'Tentative d’accès non autorisé',
  'evaluation.validated': 'Évaluation validée', 'evaluation.reopened': 'Évaluation rouverte', 'jury.session_finished': 'Session juré terminée',
  'admin.login': 'Connexion admin', 'admin.login_failed': 'Échec de connexion admin', 'contest.created': 'Concours créé', 'contest.updated': 'Concours modifié',
  'criteria.updated': 'Grille modifiée', 'participant.imported': 'Participants importés', 'juror.created': 'Juré créé', 'juror.password_reset': 'Mot de passe réinitialisé',
  'juror.disabled': 'Juré désactivé', 'results.finalized': 'Classement définitif', 'results.published': 'Résultats publiés', export: 'Export',
};

export function AuditLog() {
  const call = useAdminApi();
  const { data } = useLoad(() => call<any[]>('/audit'), []);
  return (
    <div className="page">
      <h1>Historique des actions</h1>
      <table className="table compact">
        <thead><tr><th>Date</th><th>Acteur</th><th>Action</th><th>Concours</th><th>Détails</th><th>IP</th></tr></thead>
        <tbody>
          {(data ?? []).map((l) => (
            <tr key={l.id} className={/failed|not_assigned/.test(l.action) ? 'warn-row' : ''}>
              <td>{fmtDate(l.created_at)}</td><td>{l.actor_type} · {l.actor_name ?? '—'}</td><td>{LABELS[l.action] ?? l.action}</td>
              <td>{l.contest_name ?? '—'}</td><td><code className="small">{Object.keys(l.details ?? {}).length ? JSON.stringify(l.details) : ''}</code></td><td>{l.ip}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
