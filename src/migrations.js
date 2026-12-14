// Migrations de la base, appliquées une seule fois chacune, dans l'ordre, sans jamais supprimer de données.
// Une migration déjà en ligne ne se modifie plus : on en ajoute une nouvelle à la fin.
// Chaque instruction doit pouvoir être rejouée sans dommage (IF NOT EXISTS, OR IGNORE).
import { PLAN, JOURNAUX, MODES_PAIEMENT } from './compta/plan.js';

const esc = (v) => (v === null || v === undefined ? 'NULL' : `'${String(v).replace(/'/g, "''")}'`);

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
  {
    version: 2,
    nom: 'Comptabilité complète : tiers, factures, paiements, fournisseurs, banques, chèques, fichiers, fiscalité',
    sql: [
      `CREATE TABLE IF NOT EXISTS tiers (
        id INTEGER PRIMARY KEY, type TEXT NOT NULL CHECK (type IN ('client','fournisseur')), code TEXT UNIQUE NOT NULL,
        nom TEXT NOT NULL, niu TEXT NOT NULL DEFAULT '', rccm TEXT NOT NULL DEFAULT '', adresse TEXT NOT NULL DEFAULT '',
        telephone TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '', contact TEXT NOT NULL DEFAULT '',
        delai_paiement INTEGER NOT NULL DEFAULT 30, compte TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '',
        actif INTEGER NOT NULL DEFAULT 1, created_by INTEGER, created_at TEXT NOT NULL)`,
      'CREATE INDEX IF NOT EXISTS tiers_type ON tiers (type, nom)',
      `CREATE TABLE IF NOT EXISTS taxes (code TEXT PRIMARY KEY, libelle TEXT NOT NULL, taux REAL NOT NULL,
        compte_collecte TEXT, compte_deductible TEXT, actif INTEGER NOT NULL DEFAULT 1, source TEXT NOT NULL DEFAULT '')`,
      `CREATE TABLE IF NOT EXISTS factures (
        id INTEGER PRIMARY KEY, numero TEXT UNIQUE, client_id INTEGER NOT NULL, date_emission TEXT NOT NULL, date_echeance TEXT NOT NULL,
        objet TEXT NOT NULL DEFAULT '', reference_client TEXT NOT NULL DEFAULT '', conditions TEXT NOT NULL DEFAULT '',
        compte_produit TEXT NOT NULL DEFAULT '706', taxe TEXT NOT NULL DEFAULT 'EXO', taux REAL NOT NULL DEFAULT 0,
        total_ht INTEGER NOT NULL DEFAULT 0, total_taxes INTEGER NOT NULL DEFAULT 0, total_ttc INTEGER NOT NULL DEFAULT 0,
        montant_paye INTEGER NOT NULL DEFAULT 0, statut TEXT NOT NULL DEFAULT 'brouillon', requis INTEGER NOT NULL DEFAULT 1, tour INTEGER NOT NULL DEFAULT 1,
        sfec_statut TEXT NOT NULL DEFAULT 'non_transmise', sequence INTEGER, annee INTEGER,
        code TEXT UNIQUE, empreinte TEXT, emise_at TEXT, motif TEXT, created_by INTEGER, etabli_par TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS facture_lignes (id INTEGER PRIMARY KEY, facture_id INTEGER NOT NULL, ordre INTEGER NOT NULL,
        designation TEXT NOT NULL, quantite REAL NOT NULL, unite TEXT NOT NULL DEFAULT '', prix_unitaire INTEGER NOT NULL, montant_ht INTEGER NOT NULL)`,
      'CREATE INDEX IF NOT EXISTS facture_lignes_f ON facture_lignes (facture_id)',
      `CREATE TABLE IF NOT EXISTS paiements (
        id INTEGER PRIMARY KEY, numero TEXT UNIQUE NOT NULL, facture_id INTEGER NOT NULL, client_id INTEGER NOT NULL, date TEXT NOT NULL,
        montant INTEGER NOT NULL CHECK (montant > 0), mode TEXT NOT NULL, reference TEXT NOT NULL DEFAULT '', banque_id INTEGER,
        recu_id INTEGER, operation_id INTEGER, cheque_id INTEGER, notes TEXT NOT NULL DEFAULT '', annule INTEGER NOT NULL DEFAULT 0,
        motif_annulation TEXT, created_by INTEGER, created_at TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS factures_fournisseurs (
        id INTEGER PRIMARY KEY, numero TEXT UNIQUE NOT NULL, fournisseur_id INTEGER NOT NULL, reference TEXT NOT NULL,
        date_facture TEXT NOT NULL, date_echeance TEXT NOT NULL, nature TEXT NOT NULL, compte_charge TEXT NOT NULL,
        departement TEXT NOT NULL DEFAULT '', demandeur TEXT NOT NULL DEFAULT '', taxe TEXT NOT NULL DEFAULT 'EXO', taux REAL NOT NULL DEFAULT 0,
        total_ht INTEGER NOT NULL, total_taxes INTEGER NOT NULL DEFAULT 0, total_ttc INTEGER NOT NULL, montant_regle INTEGER NOT NULL DEFAULT 0,
        statut TEXT NOT NULL DEFAULT 'en_attente', requis INTEGER NOT NULL DEFAULT 1, tour INTEGER NOT NULL DEFAULT 1, code TEXT UNIQUE, empreinte TEXT, valide_at TEXT,
        motif TEXT, created_by INTEGER, etabli_par TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, UNIQUE (fournisseur_id, reference))`,
      `CREATE TABLE IF NOT EXISTS reglements (
        id INTEGER PRIMARY KEY, numero TEXT UNIQUE NOT NULL, facture_ff_id INTEGER NOT NULL, fournisseur_id INTEGER NOT NULL,
        date TEXT NOT NULL, montant INTEGER NOT NULL CHECK (montant > 0), mode TEXT NOT NULL, reference TEXT NOT NULL DEFAULT '',
        banque_id INTEGER, mouvement_id INTEGER, operation_id INTEGER, cheque_id INTEGER, annule INTEGER NOT NULL DEFAULT 0,
        motif_annulation TEXT, created_by INTEGER, created_at TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS approbations (
        id INTEGER PRIMARY KEY, cible_type TEXT NOT NULL, cible_id INTEGER NOT NULL, tour INTEGER NOT NULL DEFAULT 1, user_id INTEGER NOT NULL,
        nom TEXT NOT NULL, fonction TEXT NOT NULL DEFAULT '', decision TEXT NOT NULL, commentaire TEXT NOT NULL DEFAULT '', at TEXT NOT NULL, ip TEXT,
        UNIQUE (cible_type, cible_id, tour, user_id))`,
      `CREATE TABLE IF NOT EXISTS banques (
        id INTEGER PRIMARY KEY, type TEXT NOT NULL DEFAULT 'banque', nom TEXT NOT NULL, agence TEXT NOT NULL DEFAULT '',
        numero_compte TEXT NOT NULL DEFAULT '', iban TEXT NOT NULL DEFAULT '', swift TEXT NOT NULL DEFAULT '',
        compte_comptable TEXT NOT NULL, journal TEXT NOT NULL UNIQUE, solde_initial INTEGER NOT NULL DEFAULT 0,
        date_solde_initial TEXT NOT NULL, actif INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS operations_bancaires (
        id INTEGER PRIMARY KEY, numero TEXT UNIQUE NOT NULL, banque_id INTEGER NOT NULL, date TEXT NOT NULL, sens TEXT NOT NULL CHECK (sens IN ('E','S')),
        type TEXT NOT NULL, libelle TEXT NOT NULL, montant INTEGER NOT NULL CHECK (montant > 0), reference TEXT NOT NULL DEFAULT '',
        compte_contrepartie TEXT NOT NULL, tiers TEXT NOT NULL DEFAULT '', origine_type TEXT, origine_id INTEGER,
        releve_ligne_id INTEGER, annule INTEGER NOT NULL DEFAULT 0, motif_annulation TEXT, created_by INTEGER, created_at TEXT NOT NULL)`,
      'CREATE INDEX IF NOT EXISTS opbq_banque ON operations_bancaires (banque_id, date)',
      `CREATE TABLE IF NOT EXISTS releves (id INTEGER PRIMARY KEY, banque_id INTEGER NOT NULL, nom_fichier TEXT NOT NULL,
        du TEXT, au TEXT, nb_lignes INTEGER NOT NULL DEFAULT 0, created_by INTEGER, created_at TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS releve_lignes (id INTEGER PRIMARY KEY, releve_id INTEGER NOT NULL, banque_id INTEGER NOT NULL,
        date TEXT NOT NULL, libelle TEXT NOT NULL, sens TEXT NOT NULL, montant INTEGER NOT NULL, reference TEXT NOT NULL DEFAULT '',
        operation_id INTEGER, empreinte TEXT UNIQUE NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS cheques (
        id INTEGER PRIMARY KEY, sens TEXT NOT NULL CHECK (sens IN ('emis','recu')), numero TEXT NOT NULL, banque_tiree TEXT NOT NULL DEFAULT '',
        banque_id INTEGER, nom_tiers TEXT NOT NULL, montant INTEGER NOT NULL CHECK (montant > 0), date_emission TEXT, date_reception TEXT,
        date_encaissement_prevue TEXT, date_depot TEXT, date_encaissement TEXT, motif TEXT NOT NULL DEFAULT '',
        origine_type TEXT, origine_id INTEGER, origine_libelle TEXT NOT NULL DEFAULT '', compte_contrepartie TEXT NOT NULL DEFAULT '411', statut TEXT NOT NULL, motif_rejet TEXT,
        operation_id INTEGER, created_by INTEGER, created_at TEXT NOT NULL, UNIQUE (sens, numero, banque_tiree))`,
      `CREATE TABLE IF NOT EXISTS fichiers (
        id INTEGER PRIMARY KEY, nom TEXT NOT NULL, mime TEXT NOT NULL, taille INTEGER NOT NULL, sha256 TEXT NOT NULL,
        categorie TEXT NOT NULL, cible_type TEXT, cible_id INTEGER, cible_libelle TEXT NOT NULL DEFAULT '', tiers TEXT NOT NULL DEFAULT '',
        annee INTEGER, mois INTEGER, description TEXT NOT NULL DEFAULT '', stockage TEXT NOT NULL DEFAULT 'd1', cle TEXT,
        retire INTEGER NOT NULL DEFAULT 0, retire_motif TEXT, created_by INTEGER, created_at TEXT NOT NULL)`,
      'CREATE INDEX IF NOT EXISTS fichiers_cible ON fichiers (cible_type, cible_id)',
      'CREATE TABLE IF NOT EXISTS fichier_blocs (fichier_id INTEGER NOT NULL, n INTEGER NOT NULL, data BLOB NOT NULL, PRIMARY KEY (fichier_id, n))',
      `CREATE TABLE IF NOT EXISTS obligations (
        code TEXT PRIMARY KEY, libelle TEXT NOT NULL, periodicite TEXT NOT NULL, jour INTEGER NOT NULL, mois TEXT NOT NULL DEFAULT '',
        exception TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT '', confirme INTEGER NOT NULL DEFAULT 0, actif INTEGER NOT NULL DEFAULT 1)`,
      `CREATE TABLE IF NOT EXISTS declarations (
        id INTEGER PRIMARY KEY, obligation TEXT NOT NULL, periode TEXT NOT NULL, echeance TEXT NOT NULL, date_depot TEXT NOT NULL,
        montant INTEGER, reference TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', created_by INTEGER, created_at TEXT NOT NULL,
        UNIQUE (obligation, periode))`,
      `INSERT OR IGNORE INTO parametres (cle, valeur) VALUES ('facture_conditions', 'Règlement à 45 jours date de dépôt de la facture, par chèque ou virement.'),
        ('facture_delai', '45'), ('facture_sequence_depart', '1'), ('modes_paiement', ${esc(JSON.stringify(MODES_PAIEMENT))})`,
      `INSERT OR IGNORE INTO taxes (code, libelle, taux, compte_collecte, compte_deductible, actif, source) VALUES
        ('EXO', 'Sans TVA / exonéré', 0, NULL, NULL, 1, 'Opération exonérée ou hors champ : à justifier selon le Code général des impôts.'),
        ('TVA18', 'TVA au taux normal', 18, '4431', '4452', 1, 'Code général des impôts du Congo ; taux 0, 5 et 18 % acceptés par le SFEC (docs.sfec.gouv.cg). À confirmer par le comptable.'),
        ('TVA5', 'TVA au taux réduit', 5, '4431', '4452', 0, 'Taux réduit accepté par le SFEC : à activer seulement pour les opérations éligibles, après vérification.')`,
      `INSERT OR IGNORE INTO obligations (code, libelle, periodicite, jour, mois, exception, source, confirme) VALUES
        ('TVA', 'Déclaration et paiement de la TVA', 'mensuelle', 15, '', '07:20', 'LF 2026, art. 461 bis CGI : le 15 du mois suivant (opérations de juillet : 20 août)', 1),
        ('ITS', 'Retenue ITS sur salaires', 'mensuelle', 15, '', '07:20', 'LF 2026, art. 461 bis CGI', 1),
        ('TUS', 'Taxe unique sur les salaires (TUS)', 'mensuelle', 15, '', '07:20', 'LF 2026, art. 461 bis CGI', 1),
        ('CNSS', 'Cotisations sociales CNSS', 'mensuelle', 15, '', '', 'Rythme et date à confirmer avec la CNSS', 0),
        ('MP', 'Acompte du minimum de perception', 'trimestrielle', 15, '03,06,09,12', '', 'Circulaire DGID du 4 février 2026', 1),
        ('PAT', 'Patente', 'annuelle', 20, '04', '', 'Date antérieure à 2026, à confirmer', 0),
        ('DSF', 'Déclaration statistique et fiscale (DSF) et solde de l’IS', 'annuelle', 20, '05', '', 'Date antérieure à 2026, à confirmer', 0)`,
    ],
    seed: async (env) => {
      const now = new Date().toISOString();
      const nb = await env.DB.prepare('SELECT COUNT(*) n FROM banques').first('n');
      if (!nb) {
        await env.DB.prepare(`INSERT INTO banques (type,nom,agence,numero_compte,iban,swift,compte_comptable,journal,solde_initial,date_solde_initial,created_at)
          VALUES ('banque','Ecobank Congo','Agence Lumumba, Pointe-Noire','37220020337','CG39 30014 00002 37220020337 46','ECOCCGCG','5211','BQ1',0,'2026-12-01',?)`).bind(now).run();
      }
    },
  },
  {
    version: 3,
    nom: 'Reprise 2026 : factures et paiements historiques, remises, imports Excel/CSV, historique des modifications',
    // Colonnes ajoutées seulement si elles manquent (voir src/amorce.js) : rien n'est supprimé ni réécrit.
    colonnes: [
      ['factures', 'origine', "TEXT NOT NULL DEFAULT 'nouvelle'"],
      ['factures', 'remise', 'INTEGER NOT NULL DEFAULT 0'],
      ['factures', 'import_id', 'INTEGER'],
      ['facture_lignes', 'remise_pct', 'REAL NOT NULL DEFAULT 0'],
      ['paiements', 'origine', "TEXT NOT NULL DEFAULT 'nouvelle'"],
      ['paiements', 'import_id', 'INTEGER'],
      ['factures_fournisseurs', 'origine', "TEXT NOT NULL DEFAULT 'nouvelle'"],
      ['factures_fournisseurs', 'import_id', 'INTEGER'],
      ['reglements', 'origine', "TEXT NOT NULL DEFAULT 'nouvelle'"],
      ['reglements', 'import_id', 'INTEGER'],
      ['tiers', 'ville', "TEXT NOT NULL DEFAULT ''"],
      ['tiers', 'import_id', 'INTEGER'],
    ],
    sql: [
      `CREATE TABLE IF NOT EXISTS imports (id INTEGER PRIMARY KEY, type TEXT NOT NULL, fichier TEXT NOT NULL DEFAULT '',
        nb_lignes INTEGER NOT NULL DEFAULT 0, nb_crees INTEGER NOT NULL DEFAULT 0, nb_ignores INTEGER NOT NULL DEFAULT 0,
        resultat TEXT NOT NULL DEFAULT '[]', created_by INTEGER, created_at TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS evenements (id INTEGER PRIMARY KEY, cible_type TEXT NOT NULL, cible_id INTEGER NOT NULL,
        at TEXT NOT NULL, user_id INTEGER, nom TEXT NOT NULL DEFAULT '', action TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '')`,
      'CREATE INDEX IF NOT EXISTS evenements_cible ON evenements (cible_type, cible_id)',
      'CREATE INDEX IF NOT EXISTS factures_client ON factures (client_id)',
      'CREATE INDEX IF NOT EXISTS paiements_facture ON paiements (facture_id)',
      "INSERT OR IGNORE INTO journaux (code, intitule, type, compte) VALUES ('RH', 'Reprise de l''historique (opérations antérieures au démarrage)', 'od', NULL)",
      // Date de reprise : avant elle, les opérations sont « historiques » (déjà dans les soldes d'ouverture de caisse et de banque).
      "INSERT OR IGNORE INTO parametres (cle, valeur) VALUES ('date_reprise', COALESCE((SELECT valeur FROM parametres WHERE cle='date_ouverture'), '2026-12-01')), ('facture_format', '{seq}/{mm}/{aaaa}')",
    ],
  },
];
