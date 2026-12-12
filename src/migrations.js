// Migrations de la base, appliquées une seule fois chacune, dans l'ordre, sans jamais supprimer de données.
// Une migration déjà en ligne ne se modifie plus : on en ajoute une nouvelle à la fin.
// Chaque instruction doit pouvoir être rejouée sans dommage (IF NOT EXISTS, OR IGNORE).
import { PLAN, JOURNAUX } from './compta/plan.js';

export const MIGRATIONS = [
  {
    version: 1,
    nom: 'Socle ERP : droits Comptabilité, plan comptable SYSCOHADA, journaux et écritures',
    sql: [
      // Droits : la caisse devient la Comptabilité (mêmes personnes, mêmes pouvoirs).
      "UPDATE users SET droits = replace(replace(droits, 'caisse.saisie', 'compta.saisie'), 'caisse.lecture', 'compta.lecture') WHERE droits LIKE '%caisse.%'",
      `CREATE TABLE IF NOT EXISTS comptes (numero TEXT PRIMARY KEY, intitule TEXT NOT NULL, classe INTEGER NOT NULL,
        actif INTEGER NOT NULL DEFAULT 1, created_at TEXT)`,
      `CREATE TABLE IF NOT EXISTS journaux (code TEXT PRIMARY KEY, intitule TEXT NOT NULL, type TEXT NOT NULL,
        compte TEXT, actif INTEGER NOT NULL DEFAULT 1)`,
      `CREATE TABLE IF NOT EXISTS ecritures (
        id INTEGER PRIMARY KEY, numero TEXT UNIQUE NOT NULL, journal TEXT NOT NULL, date TEXT NOT NULL,
        libelle TEXT NOT NULL, piece TEXT NOT NULL DEFAULT '', origine_type TEXT NOT NULL DEFAULT 'manuelle',
        origine_id INTEGER, origine_cle TEXT UNIQUE, extourne_de INTEGER, created_by INTEGER, created_at TEXT NOT NULL)`,
      'CREATE INDEX IF NOT EXISTS ecritures_date ON ecritures (date, id)',
      `CREATE TABLE IF NOT EXISTS lignes_ecriture (
        id INTEGER PRIMARY KEY, ecriture_id INTEGER NOT NULL, compte TEXT NOT NULL, tiers TEXT NOT NULL DEFAULT '',
        libelle TEXT NOT NULL DEFAULT '', debit INTEGER NOT NULL DEFAULT 0, credit INTEGER NOT NULL DEFAULT 0,
        CHECK (debit >= 0 AND credit >= 0))`,
      'CREATE INDEX IF NOT EXISTS lignes_compte ON lignes_ecriture (compte)',
      'CREATE INDEX IF NOT EXISTS lignes_ecriture_id ON lignes_ecriture (ecriture_id)',
    ],
    seed: async (env) => {
      const now = new Date().toISOString();
      await env.DB.batch(PLAN.map(([n, l]) => env.DB.prepare('INSERT OR IGNORE INTO comptes (numero,intitule,classe,actif,created_at) VALUES (?,?,?,1,?)').bind(n, l, Number(n[0]), now)));
      await env.DB.batch(JOURNAUX.map(([c, l, t, cpt]) => env.DB.prepare('INSERT OR IGNORE INTO journaux (code,intitule,type,compte) VALUES (?,?,?,?)').bind(c, l, t, cpt)));
    },
  },
];
