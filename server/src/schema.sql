-- JURY PRO — schéma PostgreSQL
-- Toutes les données d'un concours sont rattachées à contest_id (séparation stricte).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS app_meta (
  key   text PRIMARY KEY,
  value text NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  id             int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  platform_name  text NOT NULL DEFAULT 'JURY PRO',
  primary_color  text NOT NULL DEFAULT '#0b1a33',
  accent_color   text NOT NULL DEFAULT '#c9a227',
  logo_url       text
);
INSERT INTO settings (id) VALUES (1) ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS organizations (
  id          serial PRIMARY KEY,
  name        text NOT NULL UNIQUE,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- org_id NULL = super-administrateur (toutes organisations)
CREATE TABLE IF NOT EXISTS admins (
  id             serial PRIMARY KEY,
  org_id         int REFERENCES organizations(id) ON DELETE CASCADE,
  username       text NOT NULL UNIQUE,
  display_name   text NOT NULL,
  password_hash  text NOT NULL,
  active         boolean NOT NULL DEFAULT true,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS contests (
  id                 serial PRIMARY KEY,
  org_id             int NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  name               text NOT NULL,
  code_prefix        text NOT NULL DEFAULT 'P',
  description        text NOT NULL DEFAULT '',
  organizer          text NOT NULL DEFAULT '',
  category           text NOT NULL DEFAULT '',
  event_date         date,
  location           text NOT NULL DEFAULT '',
  status             text NOT NULL DEFAULT 'draft'
                     CHECK (status IN ('draft','upcoming','ongoing','closed')),
  visible            boolean NOT NULL DEFAULT true,
  logo_url           text,
  poster_url         text,
  display_mode       text NOT NULL DEFAULT 'anonymous'
                     CHECK (display_mode IN ('anonymous','named')),
  show_photos        boolean NOT NULL DEFAULT false,
  allow_decimals     boolean NOT NULL DEFAULT false,
  max_jurors         int CHECK (max_jurors IS NULL OR max_jurors > 0),
  results_published  boolean NOT NULL DEFAULT false,
  final_ranking      jsonb,
  final_ranking_at   timestamptz,
  closed_at          timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS criteria (
  id           serial PRIMARY KEY,
  contest_id   int NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
  position     int NOT NULL DEFAULT 0,
  label        text NOT NULL,
  description  text NOT NULL DEFAULT '',
  max_score    numeric(8,2) NOT NULL CHECK (max_score > 0),
  weight       numeric(6,3) NOT NULL DEFAULT 1 CHECK (weight > 0),
  score_type   text NOT NULL DEFAULT 'points' CHECK (score_type IN ('points','yesno')),
  required     boolean NOT NULL DEFAULT true
);
CREATE INDEX IF NOT EXISTS criteria_contest_idx ON criteria(contest_id);

CREATE TABLE IF NOT EXISTS grid_templates (
  id          serial PRIMARY KEY,
  org_id      int REFERENCES organizations(id) ON DELETE CASCADE,
  name        text NOT NULL,
  description text NOT NULL DEFAULT '',
  criteria    jsonb NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS jurors (
  id             serial PRIMARY KEY,
  org_id         int NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  username       text NOT NULL UNIQUE,
  display_name   text NOT NULL,
  email          text NOT NULL DEFAULT '',
  phone          text NOT NULL DEFAULT '',
  password_hash  text NOT NULL,
  active         boolean NOT NULL DEFAULT true,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS assignments (
  juror_id     int NOT NULL REFERENCES jurors(id) ON DELETE CASCADE,
  contest_id   int NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
  assigned_at  timestamptz NOT NULL DEFAULT now(),
  finished_at  timestamptz,
  PRIMARY KEY (juror_id, contest_id)
);

CREATE TABLE IF NOT EXISTS participants (
  id          serial PRIMARY KEY,
  contest_id  int NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
  code        text NOT NULL,
  full_name   text NOT NULL DEFAULT '',
  photo_url   text,
  order_no    int NOT NULL,
  notes       text NOT NULL DEFAULT '',
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (contest_id, code)
);
CREATE INDEX IF NOT EXISTS participants_contest_idx ON participants(contest_id);

-- Brouillons (sauvegarde automatique, statut « En cours »)
CREATE TABLE IF NOT EXISTS drafts (
  juror_id        int NOT NULL REFERENCES jurors(id) ON DELETE CASCADE,
  participant_id  int NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  contest_id      int NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
  scores          jsonb NOT NULL DEFAULT '{}',
  updated_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (juror_id, participant_id)
);

-- Évaluations validées. UNIQUE(juror, participant) => double validation impossible.
CREATE TABLE IF NOT EXISTS evaluations (
  id              serial PRIMARY KEY,
  contest_id      int NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
  juror_id        int NOT NULL REFERENCES jurors(id) ON DELETE RESTRICT,
  participant_id  int NOT NULL REFERENCES participants(id) ON DELETE RESTRICT,
  total           numeric(10,3) NOT NULL,
  max_total       numeric(10,3) NOT NULL,
  status          text NOT NULL DEFAULT 'validated' CHECK (status IN ('validated','reopened')),
  version         int NOT NULL DEFAULT 1,
  client_uuid     uuid NOT NULL,
  receipt         text NOT NULL,
  validated_at    timestamptz NOT NULL,     -- horodatage côté juré (hors-ligne possible)
  received_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (juror_id, participant_id),
  UNIQUE (client_uuid)
);
CREATE INDEX IF NOT EXISTS evaluations_contest_idx ON evaluations(contest_id);

CREATE TABLE IF NOT EXISTS evaluation_scores (
  evaluation_id  int NOT NULL REFERENCES evaluations(id) ON DELETE CASCADE,
  criterion_id   int NOT NULL REFERENCES criteria(id) ON DELETE RESTRICT,
  score          numeric(8,2),
  PRIMARY KEY (evaluation_id, criterion_id)
);

-- Historique : anciennes versions conservées lors d'une réouverture exceptionnelle
CREATE TABLE IF NOT EXISTS evaluation_history (
  id             serial PRIMARY KEY,
  evaluation_id  int NOT NULL REFERENCES evaluations(id) ON DELETE CASCADE,
  version        int NOT NULL,
  scores         jsonb NOT NULL,
  total          numeric(10,3) NOT NULL,
  validated_at   timestamptz NOT NULL,
  reopened_by    int REFERENCES admins(id),
  reason         text NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_log (
  id          bigserial PRIMARY KEY,
  actor_type  text NOT NULL,          -- admin | juror | system
  actor_id    int,
  actor_name  text,
  org_id      int,
  contest_id  int,
  action      text NOT NULL,
  details     jsonb NOT NULL DEFAULT '{}',
  ip          text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_contest_idx ON audit_log(contest_id);

-- =====================================================================
-- Refonte 2026 : évolutions ADDITIVES uniquement (aucune donnée supprimée).
-- =====================================================================
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS kind        text NOT NULL DEFAULT 'association';
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '';
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS logo_url    text;
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS email       text NOT NULL DEFAULT '';
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS phone       text NOT NULL DEFAULT '';
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS active      boolean NOT NULL DEFAULT true;

-- Rôle : 'admin' (administrateur) ou 'observer' (lecture seule). Super-admin = org_id NULL.
ALTER TABLE admins ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'admin';
ALTER TABLE admins ADD COLUMN IF NOT EXISTS last_login_at timestamptz;

ALTER TABLE contests ADD COLUMN IF NOT EXISTS end_date date;
-- Répartition : all = tous les jurés notent tous les participants ; auto / manual = table juror_participants
ALTER TABLE contests ADD COLUMN IF NOT EXISTS distribution_mode text NOT NULL DEFAULT 'all';
ALTER TABLE contests ADD COLUMN IF NOT EXISTS jurors_per_participant int;
ALTER TABLE contests ADD COLUMN IF NOT EXISTS use_weights boolean NOT NULL DEFAULT false;
-- Départage configuré par l'administrateur : liste ordonnée d'identifiants de critères (vide = ex æquo)
ALTER TABLE contests ADD COLUMN IF NOT EXISTS tiebreak_criteria int[] NOT NULL DEFAULT '{}';
-- Classement définitif : exige toutes les évaluations attendues (true) ou seulement la clôture (false)
ALTER TABLE contests ADD COLUMN IF NOT EXISTS final_requires_complete boolean NOT NULL DEFAULT true;
-- Concours existants dont la grille est déjà pondérée : pondération conservée et activée
UPDATE contests c SET use_weights = true
 WHERE NOT c.use_weights AND EXISTS (SELECT 1 FROM criteria k WHERE k.contest_id = c.id AND k.weight <> 1);

ALTER TABLE participants ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT true;

ALTER TABLE assignments ADD COLUMN IF NOT EXISTS last_seen_at timestamptz;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS last_login_at timestamptz;

-- Affectation fine juré ↔ participant (répartition automatique ou manuelle)
CREATE TABLE IF NOT EXISTS juror_participants (
  contest_id      int NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
  juror_id        int NOT NULL REFERENCES jurors(id) ON DELETE CASCADE,
  participant_id  int NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  PRIMARY KEY (juror_id, participant_id)
);
CREATE INDEX IF NOT EXISTS jp_contest_idx ON juror_participants(contest_id);

CREATE TABLE IF NOT EXISTS notifications (
  id          bigserial PRIMARY KEY,
  org_id      int REFERENCES organizations(id) ON DELETE CASCADE,
  contest_id  int REFERENCES contests(id) ON DELETE CASCADE,
  kind        text NOT NULL,
  title       text NOT NULL,
  body        text NOT NULL DEFAULT '',
  link        text,
  read_by     int[] NOT NULL DEFAULT '{}',
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notifications_org_idx ON notifications(org_id, created_at DESC);

ALTER TABLE settings ADD COLUMN IF NOT EXISTS default_lang   text NOT NULL DEFAULT 'fr';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS enabled_langs  text[] NOT NULL DEFAULT '{fr,en,ar}';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS default_theme  text NOT NULL DEFAULT 'light';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS notify_password_requests boolean NOT NULL DEFAULT true;
ALTER TABLE settings ADD COLUMN IF NOT EXISTS notify_juror_finished    boolean NOT NULL DEFAULT true;
ALTER TABLE settings ADD COLUMN IF NOT EXISTS notify_contest_complete  boolean NOT NULL DEFAULT true;
ALTER TABLE settings ADD COLUMN IF NOT EXISTS about_text text NOT NULL DEFAULT '';

/**
 * Paires (juré, participant) ATTENDUES pour un concours : source unique pour la progression,
 * les évaluations manquantes, le classement et le droit de noter.
 * - participant actif ; juré actif ; selon le mode de répartition ;
 * - plus toute évaluation déjà reçue (jamais perdue), sauf participant retiré.
 */
CREATE OR REPLACE FUNCTION expected_pairs(cid int)
RETURNS TABLE (juror_id int, participant_id int) LANGUAGE sql STABLE AS $$
  SELECT a.juror_id, p.id
    FROM assignments a
    JOIN jurors j ON j.id = a.juror_id
    JOIN contests c ON c.id = a.contest_id
    JOIN participants p ON p.contest_id = a.contest_id
   WHERE a.contest_id = cid AND p.active AND j.active
     AND (c.distribution_mode = 'all'
          OR EXISTS (SELECT 1 FROM juror_participants x WHERE x.juror_id = a.juror_id AND x.participant_id = p.id))
  UNION
  SELECT e.juror_id, e.participant_id
    FROM evaluations e JOIN participants p ON p.id = e.participant_id
   WHERE e.contest_id = cid AND p.active
$$;

-- Nouvelle charte (bleu nuit / violet / or) : appliquée seulement si les couleurs d'origine n'ont jamais été personnalisées
UPDATE settings SET primary_color = '#0d1442' WHERE primary_color = '#0b1a33';
UPDATE settings SET accent_color  = '#f5b800' WHERE accent_color  = '#c9a227';
ALTER TABLE settings ALTER COLUMN primary_color SET DEFAULT '#0d1442';
ALTER TABLE settings ALTER COLUMN accent_color  SET DEFAULT '#f5b800';
