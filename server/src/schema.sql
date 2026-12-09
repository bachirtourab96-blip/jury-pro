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
