// Base D1 : tables créées automatiquement au premier appel (idempotent), publications de départ chargées une fois.
import { ARTICLES } from '../content/articles.mjs';

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS demandes (id INTEGER PRIMARY KEY AUTOINCREMENT, ref TEXT UNIQUE NOT NULL, type TEXT NOT NULL, statut TEXT NOT NULL DEFAULT 'nouvelle', societe TEXT, nom TEXT, email TEXT, tel TEXT, service TEXT, donnees TEXT NOT NULL, fichiers TEXT NOT NULL DEFAULT '[]', notes TEXT NOT NULL DEFAULT '', historique TEXT NOT NULL DEFAULT '[]', ip TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS demandes_statut ON demandes(statut, created_at)`,
  `CREATE TABLE IF NOT EXISTS offres (id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT UNIQUE NOT NULL, titre TEXT NOT NULL, metier TEXT, lieu TEXT, contrat TEXT, environnement TEXT, nb_postes INTEGER, resume TEXT, description TEXT, missions TEXT, profil TEXT, conditions TEXT, date_limite TEXT, statut TEXT NOT NULL DEFAULT 'brouillon', publiee_le TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS candidatures (id INTEGER PRIMARY KEY AUTOINCREMENT, ref TEXT UNIQUE NOT NULL, offre_id INTEGER, mode TEXT, statut TEXT NOT NULL DEFAULT 'recue', nom TEXT, prenom TEXT, email TEXT, tel TEXT, metier TEXT, donnees TEXT NOT NULL, fichiers TEXT NOT NULL DEFAULT '[]', notes TEXT NOT NULL DEFAULT '', historique TEXT NOT NULL DEFAULT '[]', ip TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS candidatures_statut ON candidatures(statut, created_at)`,
  `CREATE TABLE IF NOT EXISTS articles (id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT UNIQUE NOT NULL, cat TEXT NOT NULL, titre TEXT NOT NULL, resume TEXT, corps TEXT NOT NULL, date TEXT NOT NULL, statut TEXT NOT NULL DEFAULT 'publie', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS prestations (slug TEXT PRIMARY KEY, visible INTEGER NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS admins (email TEXT PRIMARY KEY, nom TEXT, pwd TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, email TEXT NOT NULL, expire TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS limites (cle TEXT PRIMARY KEY, n INTEGER NOT NULL, fin INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS compteurs (nom TEXT PRIMARY KEY, n INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS reglages (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL)`,
];

let pret = null;
export function amorcer(env) {
  pret ||= (async () => {
    await env.DB.batch(SCHEMA.map((s) => env.DB.prepare(s)));
    // Colonnes ajoutées en phase 2 (offres : secteur, expérience, études).
    const { results: cols } = await env.DB.prepare('PRAGMA table_info(offres)').all();
    for (const c of ['secteur', 'experience', 'etudes']) if (!cols.some((x) => x.name === c)) await env.DB.prepare(`ALTER TABLE offres ADD COLUMN ${c} TEXT`).run();
    const fait = await env.DB.prepare("SELECT valeur FROM reglages WHERE cle='articles_initiaux'").first('valeur');
    if (!fait) {
      const now = new Date().toISOString();
      await env.DB.batch([
        ...ARTICLES.map((a) => env.DB.prepare('INSERT OR IGNORE INTO articles (slug,cat,titre,resume,corps,date,statut,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)').bind(a.slug, a.cat, a.titre, a.resume, a.corps, a.date, 'publie', now, now)),
        env.DB.prepare("INSERT OR REPLACE INTO reglages (cle,valeur) VALUES ('articles_initiaux','1')"),
      ]);
    }
    // Premier administrateur : vient des secrets du Worker (ADMIN_EMAIL, ADMIN_EMPREINTE), jamais du code.
    const n = await env.DB.prepare('SELECT COUNT(*) n FROM admins').first('n');
    if (n === 0 && env.ADMIN_EMAIL && /^pbkdf2\$/.test(env.ADMIN_EMPREINTE || '')) {
      await env.DB.prepare('INSERT OR IGNORE INTO admins (email,nom,pwd,created_at) VALUES (?,?,?,?)').bind(String(env.ADMIN_EMAIL).toLowerCase(), 'Administrateur', env.ADMIN_EMPREINTE, new Date().toISOString()).run();
    }
  })().catch((e) => { pret = null; throw e; });
  return pret;
}

// Numéro de référence lisible : DEM-2026-000001, CAND-2026-000001.
export async function prochaineRef(env, prefixe) {
  const an = new Date().getFullYear();
  const nom = `${prefixe}-${an}`;
  const r = await env.DB.prepare('INSERT INTO compteurs (nom,n) VALUES (?,1) ON CONFLICT(nom) DO UPDATE SET n=n+1 RETURNING n').bind(nom).first('n');
  return `${nom}-${String(r).padStart(6, '0')}`;
}
