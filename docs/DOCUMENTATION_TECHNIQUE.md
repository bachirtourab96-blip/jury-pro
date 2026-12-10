# JURY PRO — Documentation technique

## 1. Architecture

```
┌──────────────────────────────┐      HTTPS / JSON       ┌──────────────────────────────┐
│  web/ (React 19 + TypeScript)│ ───────────────────────▶│ server/ (Node 22, Express 5) │
│  PWA : service worker,       │ ◀── SSE (temps réel) ── │  API REST + contrôle d'accès │
│  file d'attente hors ligne   │                         │  exports PDF (pdfkit)        │
│  • /          app jury       │                         │  exports/imports Excel       │
│  • /admin     administration │                         └──────────────┬───────────────┘
└──────────────────────────────┘                                        │ pg
                                                              ┌─────────▼─────────┐
                                                              │ PostgreSQL 14+     │
                                                              └────────────────────┘
```

Un seul processus Node sert l'API (`/api/*`), les fichiers téléversés (`/uploads/*`) et l'application web compilée.
L'administration est chargée à la demande (code séparé) pour que l'application jury reste légère sur tablette.

| Dossier | Contenu |
|---|---|
| `server/src/schema.sql` | Schéma complet (idempotent) |
| `server/src/routes/public.ts` | Accueil, fiche concours, résultats publiés |
| `server/src/routes/jury.ts` | Connexion juré, participants, brouillons, validation, fin de session |
| `server/src/routes/admin.ts` | Toute l'administration |
| `server/src/routes/exports.ts` | PDF / Excel |
| `server/src/lib/scoring.ts` | Contrôle des notes et calcul du total (source de vérité serveur) |
| `server/src/lib/views.ts` | Vue participant côté juré (masquage anonyme), classement |
| `server/src/scripts/seed-demo.ts` | Jeu de démonstration |
| `server/src/scripts/create-admin.ts` | Création du super-administrateur en production |
| `web/src/jury/*` | Les 6 écrans du parcours juré |
| `web/src/admin/*` | Espace administration |
| `web/src/lib/outbox.ts` | File d'attente hors connexion |
| `web/public/sw.js` | Service worker |
| `e2e/jury-flow.mjs` | Test de bout en bout (Playwright) |

## 2. Base de données

Tables : `organizations`, `admins` (org_id NULL = super-admin), `contests`, `criteria`, `grid_templates`, `jurors`,
`assignments` (juré ↔ concours, `finished_at`), `participants`, `drafts`, `evaluations`, `evaluation_scores`,
`evaluation_history`, `audit_log`, `settings` (identité visuelle, langues, notifications), `app_meta` (mode de la base),
`juror_participants` (répartition automatique/manuelle), `notifications`.

Fonction SQL `expected_pairs(contest_id)` : **seule source de vérité** des couples (juré, participant) attendus
(participants actifs × jurés actifs, filtrés par la répartition, + évaluations déjà reçues). Elle sert au suivi, au tableau de bord,
au classement, aux exports et aux contrôles d'accès juré. Toutes les migrations de `schema.sql` sont additives et idempotentes.

Garanties portées par la base :
- `evaluations UNIQUE (juror_id, participant_id)` → **double validation impossible** (même en concurrence).
- `evaluations UNIQUE (client_uuid)` → rejeu idempotent d'une transmission hors ligne.
- Tous les objets d'un concours référencent `contest_id` ; le serveur refuse toute note sur un critère étranger au concours.
- `app_meta.mode` : une base créée en `demo` refuse de démarrer en `production` (et inversement).

## 3. Sécurité et règles métier

- **Authentification** : mots de passe bcrypt, jetons JWT (juré 12 h, admin 8 h), limitation des tentatives de connexion.
- **Jeton juré lié à un concours** : à chaque requête le serveur revérifie que le compte est actif **et** toujours affecté au concours (un retrait d'affectation coupe l'accès immédiatement).
- **Ordre des contrôles à la connexion** : identifiants (message générique) → compte actif → affectation → statut du concours.
- **Rôles** : super-administrateur (`org_id` NULL), administrateur d'organisation, observateur (`admins.role='observer'` : toute requête non-GET refusée par `requireAdmin`), juré. Rôle et organisation sont relus en base à chaque requête ; une organisation désactivée bloque ses administrateurs et ses jurés.
- **Répartition** : un juré ne voit et ne peut noter que les participants de `expected_pairs` (vérifié côté serveur).
- **Mot de passe oublié** : aucune modification de compte ; réponse identique que le compte existe ou non ; notification à l'organisation.
- **Cloisonnement** : un administrateur d'organisation ne voit que ses concours, jurés et journaux ; le super-administrateur voit tout et peut affecter un même juré à des concours de plusieurs organisations.
- **Confidentialité des notes** : l'API jury ne renvoie que les évaluations du juré connecté ; aucune route jury n'expose de moyenne, de classement ou la note d'un autre juré.
- **Mode anonyme** : le nom et la photo ne quittent jamais le serveur vers l'application jury.
- **Verrouillages** : mode d'affichage verrouillé dès l'ouverture des évaluations ; grille et type de notes figés dès la première évaluation ; suppression/renumérotation des participants interdites après le démarrage.
- **Évaluation validée = verrouillée**. Modification exceptionnelle : un administrateur la rouvre avec une justification (≥ 5 caractères) ; l'ancienne version est archivée dans `evaluation_history`, la session du juré est rouverte, il re-valide (version + 1).
- **Classement définitif** : uniquement si le concours est clôturé et qu'aucune évaluation attendue ne manque ; il est figé (instantané JSON) et le concours ne peut plus être rouvert. Publication possible ensuite (`/resultats/:id`, sans aucune note individuelle).
- **Évaluations attendues** = `expected_pairs` (voir §2).
- **Départage** : aucune règle automatique ; l'administrateur choisit une liste ordonnée de critères (`tiebreak_criteria`) et si le classement définitif exige toutes les évaluations (`final_requires_complete`).
- **Journal** : connexions (réussies, échouées, non autorisées), validations, réouvertures, modifications, exports.
- En-têtes de sécurité (helmet, CSP stricte). HTTPS assuré par le proxy inverse (voir §6) ; `FORCE_HTTPS=1` ajoute `upgrade-insecure-requests`.

## 4. Calcul des notes

Pour chaque critère : note ∈ [0 ; max], entière sauf si le concours autorise les décimales (2 décimales max),
critère « Oui/Non » = 0 ou max. Total = Σ (note × pondération), sur Σ (max × pondération).
Critère facultatif non renseigné = non compté. Le client calcule en direct ; **le serveur recalcule et fait foi**.
Classement = moyenne des totaux des jurés, égalités détectées à 0,001 près (rang partagé + mention « Égalité »).

## 5. Temps réel et hors connexion

- **SSE** `GET /api/admin/stream` : évènements `evaluation`, `juror_finished`, `evaluation_reopened`, `contest_status`, filtrés par organisation. Le tableau de bord, le suivi et les résultats se mettent à jour sans recharger.
- **Brouillons** : sauvegarde locale immédiate + serveur (toutes les 0,7 s d'inactivité) → statut « En cours ».
- **Hors connexion** : le service worker sert l'application et les dernières données consultées ; une évaluation validée hors ligne est conservée dans `localStorage` avec un `clientUuid`, affichée « En attente de transmission », puis renvoyée automatiquement (retour réseau, toutes les 15 s, à la reconnexion). Le serveur renvoie un **accusé de réception** signé (HMAC) `JP-<id>-<version>-<empreinte>` affiché au juré.
- La fin de session est bloquée tant qu'une évaluation reste en file.

## 6. Déploiement en production

```bash
# Variables : voir server/.env.example
export DB_PASSWORD=... JWT_SECRET=$(openssl rand -hex 32)
docker compose up -d --build
docker compose exec app npx tsx src/scripts/create-admin.ts superadmin 'MotDePasseLong!' "Super-administrateur"
```

Placer un proxy inverse HTTPS devant le port 4000 (Caddy, Nginx, Traefik). Pour Nginx, désactiver la mise en tampon du flux SSE :
`location /api/admin/stream { proxy_pass http://app:4000; proxy_buffering off; proxy_read_timeout 1h; }`

Sauvegardes : `pg_dump` quotidien de la base + copie du volume `uploads`.
**Ne jamais lancer `seed:demo` sur la base de production** : le script refuse `APP_MODE=production`, et la base de production est marquée et refuserait d'être ouverte en mode démo.

## 7. API (résumé)

Public : `GET /api/public/info`, `/contests`, `/contests/:id`, `/contests/:id/results`.

Jury : `POST /login`, `POST /forgot-password`, (Bearer juré) `GET /contests`, `POST /switch`, `GET /session`, `GET /participants`, `GET /participants/:id`, `PUT /participants/:id/draft`, `POST /evaluations`, `POST /finish`.

Admin (Bearer admin) : `/login`, `/me`, `/stream`, `/dashboard`, `/organizations`, `/admins`, `/settings`, `/upload`,
`/contests[/:id]`, `/contests/:id/criteria`, `/templates`, `/contests/:id/apply-template/:tid`,
`/contests/:id/participants[/:pid|/import|/renumber]`, `/jurors[/:id|/:id/reset-password|/:id/evaluations]`,
`/contests/:id/jurors[/:jid]`, `/jurors/import`, `/jurors/suggest-username`, `/contests/:id/distribution[/preview]`,
`/contests/:id/tracking`, `/contests/:id/participants/reorder`, `/notifications[/read]`, `/me/password`, `/contests/:id/evaluations`, `/evaluations/:id/reopen`, `/evaluations/:id/history`,
`/contests/:id/results`, `/contests/:id/finalize`, `/contests/:id/publish`, `/audit`,
`/contests/:id/export/{results.xlsx|participants.xlsx|missing.pdf|report.pdf|ranking.pdf|juror/:jid.pdf|participant/:pid.pdf}`.

Erreurs : `{ code, message }` (ex. `INVALID_CREDENTIALS`, `NOT_ASSIGNED`, `ALREADY_VALIDATED`, `INVALID_SCORES` + `errors[]`).

## 8. Tests

| Scénario | Couvert par |
|---|---|
| 1–3 accueil, sélection, identification | API + E2E |
| 4 juré non affecté refusé, accès coupé si désaffecté | API + E2E |
| 5–6 anonyme / nominatif | API (vérifie l'absence des noms dans les réponses) + E2E |
| 7–9 liste, page par participant, grilles différentes | API + E2E |
| 10 calcul, négatif, maximum, obligatoires, décimales, pondération, Oui/Non | API + E2E |
| 11–12 transmission et réception temps réel (flux SSE) | API + E2E |
| 13 notes des autres jurés invisibles | API |
| 14 verrouillage, double validation simultanée, rejeu, réouverture + historique | API + E2E |
| 15–16 participant suivant, fin de session signalée | API + E2E |
| 17 étanchéité entre concours et organisations | API |
| Refonte : organisations isolées, observateur en lecture seule, import de jurés, répartition limitant l'accès juré, mot de passe oublié, départage configuré, participants retirés, tableau de bord | API |
| Refonte : création de concours, participant et juré par l'interface | E2E |
| 18 iPad / tablette Android (émulation Playwright), RTL, mode sombre, hors ligne | E2E |

Limite : le test 18 est réalisé par émulation (Chromium avec profils iPad Pro 11, iPad Mini et Galaxy Tab S4), pas sur appareils physiques ; un essai sur une vraie tablette iOS (Safari) et Android (Chrome) reste recommandé avant le premier concours.

## 9. Déploiement sur Railway

1. Nouveau projet → *Deploy from GitHub repo* → `jury-pro` (le `Dockerfile` et `railway.json` sont détectés).
2. *+ Create* → *Database* → *PostgreSQL*.
3. Variables du service `jury-pro` :
   - `APP_MODE=production`
   - `DATABASE_URL=${{Postgres.DATABASE_URL}}`
   - `JWT_SECRET` : 64 caractères aléatoires
   - `ADMIN_USERNAME` / `ADMIN_PASSWORD` (10+ caractères) : super-administrateur créé au premier démarrage si aucun n'existe
   - `FORCE_HTTPS=1`, `TZ=Africa/Djibouti`, `UPLOAD_DIR=/data/uploads`
4. Clic droit sur le service → *Attach volume* → point de montage `/data` (conserve logos, affiches, photos).
5. *Settings → Networking → Generate Domain*.

Démonstration en ligne : second service identique avec sa propre base PostgreSQL, `APP_MODE=demo` et `AUTO_SEED_DEMO=1` (le jeu de démonstration est chargé si la base est vide). Ne jamais réutiliser la base de production.
