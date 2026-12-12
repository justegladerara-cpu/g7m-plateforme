-- Base de données de la plateforme G7M (Cloudflare D1). Premier module : la caisse.
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  email TEXT UNIQUE NOT NULL COLLATE NOCASE,
  nom TEXT NOT NULL,
  fonction TEXT NOT NULL DEFAULT '',
  departement TEXT NOT NULL DEFAULT '',
  -- Droits séparés par des virgules : admin, valider, caisse.saisie, caisse.lecture (d'autres modules viendront).
  droits TEXT NOT NULL DEFAULT '',
  pwd TEXT NOT NULL,
  actif INTEGER NOT NULL DEFAULT 1,
  doit_changer INTEGER NOT NULL DEFAULT 1,
  signature TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  ip TEXT
);

CREATE TABLE IF NOT EXISTS tentatives (
  cle TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS tentatives_cle ON tentatives (cle, at);

-- Brouillard de caisse : chaque ligne est un bon d'entrée (BE) ou de sortie (BS). Jamais supprimée.
CREATE TABLE IF NOT EXISTS mouvements (
  id INTEGER PRIMARY KEY,
  numero TEXT UNIQUE NOT NULL,
  sens TEXT NOT NULL CHECK (sens IN ('E','S')),
  date TEXT NOT NULL,
  libelle TEXT NOT NULL,
  compte TEXT NOT NULL,
  tiers TEXT NOT NULL DEFAULT '',
  montant INTEGER NOT NULL CHECK (montant > 0),
  doc_id INTEGER,
  annule INTEGER NOT NULL DEFAULT 0,
  motif_annulation TEXT,
  created_by INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS mouvements_date ON mouvements (date, id);

-- Pièces : demandes de décaissement, pièces manquantes, arrêtés, remises en banque, reçus, bordereaux.
CREATE TABLE IF NOT EXISTS documents (
  id INTEGER PRIMARY KEY,
  type TEXT NOT NULL,
  numero TEXT UNIQUE NOT NULL,
  date TEXT NOT NULL,
  objet TEXT NOT NULL DEFAULT '',
  tiers TEXT NOT NULL DEFAULT '',
  montant INTEGER NOT NULL DEFAULT 0,
  data TEXT NOT NULL DEFAULT '{}',
  statut TEXT NOT NULL,
  requis INTEGER NOT NULL,
  code TEXT UNIQUE,
  empreinte TEXT,
  valide_at TEXT,
  execute_at TEXT,
  motif TEXT,
  created_by INTEGER NOT NULL,
  etabli_par TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS documents_type ON documents (type, statut);

CREATE TABLE IF NOT EXISTS validations (
  id INTEGER PRIMARY KEY,
  doc_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  nom TEXT NOT NULL,
  fonction TEXT NOT NULL DEFAULT '',
  decision TEXT NOT NULL CHECK (decision IN ('valide','rejete')),
  commentaire TEXT NOT NULL DEFAULT '',
  at TEXT NOT NULL,
  ip TEXT,
  UNIQUE (doc_id, user_id)
);

-- Journal d'audit : qui a fait quoi, quand, depuis où.
CREATE TABLE IF NOT EXISTS journal (
  id INTEGER PRIMARY KEY,
  at TEXT NOT NULL,
  user_id INTEGER,
  action TEXT NOT NULL,
  cible TEXT,
  detail TEXT,
  ip TEXT
);

CREATE TABLE IF NOT EXISTS parametres (
  cle TEXT PRIMARY KEY,
  valeur TEXT NOT NULL
);

INSERT OR IGNORE INTO parametres (cle, valeur) VALUES
  ('solde_ouverture', '0'),
  ('date_ouverture', '2026-12-01'),
  ('seuil_double_signature', '50000'),
  ('plafond_depense_especes', '250000'),
  ('plafond_encaisse', '500000');
