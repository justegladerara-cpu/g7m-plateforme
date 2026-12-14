export const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY,
  email text NOT NULL UNIQUE,
  name text NOT NULL DEFAULT '',
  password_hash text NOT NULL,
  failed_logins integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS companies (
  id text PRIMARY KEY,
  raison_sociale text NOT NULL,
  rccm text NOT NULL DEFAULT '',
  niu text NOT NULL DEFAULT '',
  adresse text NOT NULL DEFAULT '',
  ville text NOT NULL DEFAULT 'Pointe-Noire',
  telephone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  convention text NOT NULL DEFAULT 'Commerce',
  logo text,
  mention_legale text NOT NULL DEFAULT '',
  modele text NOT NULL DEFAULT 'essentiel',
  plan text NOT NULL DEFAULT 'business',
  plan_renouvellement text,
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  next_bulletin integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS memberships (
  id text PRIMARY KEY,
  company_id text NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL,
  is_owner boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, user_id)
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company_id text REFERENCES companies(id) ON DELETE SET NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS invitations (
  id text PRIMARY KEY,
  company_id text NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  email text NOT NULL,
  role text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'invite',
  invited_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS employees (
  id text PRIMARY KEY,
  company_id text NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  matricule text NOT NULL DEFAULT '',
  nom text NOT NULL,
  prenom text NOT NULL DEFAULT '',
  sexe text NOT NULL DEFAULT '',
  date_naissance text,
  telephone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  adresse text NOT NULL DEFAULT '',
  poste text NOT NULL DEFAULT '',
  departement text NOT NULL DEFAULT '',
  personnel text NOT NULL DEFAULT 'national',
  type_contrat text NOT NULL DEFAULT 'CDI',
  date_embauche text,
  date_sortie text,
  statut text NOT NULL DEFAULT 'actif',
  situation text NOT NULL DEFAULT 'celibataire',
  enfants integer NOT NULL DEFAULT 0,
  salaire_base double precision NOT NULL DEFAULT 0,
  sursalaire double precision NOT NULL DEFAULT 0,
  prime_rentabilite double precision NOT NULL DEFAULT 0,
  prime_diplome double precision NOT NULL DEFAULT 0,
  prime_logement double precision NOT NULL DEFAULT 0,
  indemnite_conges double precision NOT NULL DEFAULT 0,
  autres_gains double precision NOT NULL DEFAULT 0,
  indem_transport double precision NOT NULL DEFAULT 0,
  indem_representation double precision NOT NULL DEFAULT 0,
  banque text NOT NULL DEFAULT '',
  rib text NOT NULL DEFAULT '',
  numero_cnss text NOT NULL DEFAULT '',
  conges_report double precision NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS employees_company ON employees(company_id);
ALTER TABLE employees ADD COLUMN IF NOT EXISTS base_anciennete double precision NOT NULL DEFAULT 0;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS dernier_conge text;
CREATE TABLE IF NOT EXISTS password_resets (
  token_hash text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE employees ADD COLUMN IF NOT EXISTS reg_classification_id text NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS payroll_inputs (
  company_id text NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  employee_id text NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  annee integer NOT NULL,
  mois integer NOT NULL,
  data jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, employee_id, annee, mois)
);

CREATE TABLE IF NOT EXISTS payslips (
  id text PRIMARY KEY,
  company_id text NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  employee_id text NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  annee integer NOT NULL,
  mois integer NOT NULL,
  numero text NOT NULL,
  brut double precision NOT NULL,
  net double precision NOT NULL,
  cout double precision NOT NULL,
  cnss double precision NOT NULL,
  its double precision NOT NULL,
  camu double precision NOT NULL,
  patronal double precision NOT NULL,
  data jsonb NOT NULL,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, employee_id, annee, mois)
);
CREATE INDEX IF NOT EXISTS payslips_period ON payslips(company_id, annee, mois);

CREATE TABLE IF NOT EXISTS contracts (
  id text PRIMARY KEY,
  company_id text NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  employee_id text NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  type text NOT NULL,
  nature text NOT NULL DEFAULT 'initial',
  categorie text NOT NULL DEFAULT 'ouvrier',
  date_debut text NOT NULL,
  date_fin text,
  fin_essai text,
  essai_renouvele boolean NOT NULL DEFAULT false,
  statut text NOT NULL DEFAULT 'actif',
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS leaves (
  id text PRIMARY KEY,
  company_id text NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  employee_id text NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  type text NOT NULL,
  date_debut text NOT NULL,
  date_fin text NOT NULL,
  jours double precision NOT NULL,
  statut text NOT NULL DEFAULT 'en_attente',
  notes text NOT NULL DEFAULT '',
  decided_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS documents (
  id text PRIMARY KEY,
  company_id text NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  employee_id text NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  type text NOT NULL,
  nom text NOT NULL,
  version integer NOT NULL DEFAULT 1,
  date_expiration text,
  filename text NOT NULL,
  mime text NOT NULL,
  size integer NOT NULL,
  storage_key text NOT NULL,
  uploaded_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS download_tokens (
  token_hash text PRIMARY KEY,
  document_id text NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS declarations (
  id text PRIMARY KEY,
  company_id text NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  type text NOT NULL,
  annee integer NOT NULL,
  mois integer NOT NULL DEFAULT 0,
  statut text NOT NULL DEFAULT 'a_deposer',
  montant double precision NOT NULL DEFAULT 0,
  date_depot text,
  reference text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, type, annee, mois)
);

CREATE TABLE IF NOT EXISTS audit_log (
  id bigserial PRIMARY KEY,
  company_id text REFERENCES companies(id) ON DELETE CASCADE,
  user_id text REFERENCES users(id) ON DELETE SET NULL,
  action text NOT NULL,
  detail text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_company ON audit_log(company_id, created_at DESC);
`;
