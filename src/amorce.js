// Mise en place automatique de la base au premier appel : tables (schema.sql, idempotent) et premier administrateur.
// Le premier administrateur n'est créé que si la base ne contient encore aucun compte. Son mot de passe est
// provisoire (doit être changé à la première connexion) ; seule son empreinte PBKDF2 figure ici.
import schema from '../schema.sql';
import { MIGRATIONS } from './migrations.js';

// Le premier administrateur d'une base vide vient des secrets du Worker (jamais du code publié) :
// PREMIER_ADMIN_EMAIL et PREMIER_ADMIN_EMPREINTE (empreinte produite par scripts/creer-admin.mjs --empreinte).

let pret = null;

export function amorcer(env) {
  pret ||= (async () => {
    const instructions = schema
      .split('\n').map((l) => l.replace(/--.*$/, '')).join('\n')
      .split(';').map((s) => s.trim()).filter(Boolean);
    await env.DB.batch(instructions.map((s) => env.DB.prepare(s)));
    // Migrations : chacune une seule fois, dans l'ordre ; elle n'est notée comme faite qu'après son initialisation.
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS migrations (version INTEGER PRIMARY KEY, nom TEXT NOT NULL, applied_at TEXT NOT NULL)').run();
    const { results: faites } = await env.DB.prepare('SELECT version FROM migrations').all();
    const deja = new Set(faites.map((r) => r.version));
    for (const m of MIGRATIONS) {
      if (deja.has(m.version)) continue;
      for (const [table, col, def] of m.colonnes || []) {
        const { results: cols } = await env.DB.prepare(`PRAGMA table_info(${table})`).all();
        if (!cols.some((x) => x.name === col)) await env.DB.prepare(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`).run();
      }
      if (m.sql.length) await env.DB.batch(m.sql.map((s) => env.DB.prepare(s)));
      if (m.seed) await m.seed(env);
      await env.DB.prepare('INSERT OR IGNORE INTO migrations (version,nom,applied_at) VALUES (?,?,?)').bind(m.version, m.nom, new Date().toISOString()).run();
    }
    const n = await env.DB.prepare('SELECT COUNT(*) n FROM users').first('n');
    if (n === 0 && env.PREMIER_ADMIN_EMAIL && /^pbkdf2\$/.test(env.PREMIER_ADMIN_EMPREINTE || '')) {
      // Premier compte : administrateur ET comptable (saisie), pour pouvoir travailler tout de suite ; mot de passe à changer.
      await env.DB.prepare("INSERT OR IGNORE INTO users (email,nom,fonction,departement,droits,pwd,actif,doit_changer,created_at) VALUES (?,?,?,?,'admin,compta.saisie',?,1,1,?)")
        .bind(String(env.PREMIER_ADMIN_EMAIL).toLowerCase(), 'Administrateur', 'Administrateur', 'Direction générale', env.PREMIER_ADMIN_EMPREINTE, new Date().toISOString()).run();
    }
  })().catch((e) => { pret = null; throw e; });
  return pret;
}
