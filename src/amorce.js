// Mise en place automatique de la base au premier appel : tables (schema.sql, idempotent) et premier administrateur.
// Le premier administrateur n'est créé que si la base ne contient encore aucun compte. Son mot de passe est
// provisoire (doit être changé à la première connexion) ; seule son empreinte PBKDF2 figure ici.
import schema from '../schema.sql';
import { MIGRATIONS } from './migrations.js';

const PREMIER_ADMIN = {
  email: 'justegladerara@gmail.com',
  nom: 'Juste',
  fonction: 'Administrateur',
  departement: 'Direction générale',
  pwd: 'pbkdf2$100000$03aUa7swSACgR79ICRUqWA==$zn/zXbQrY+JpZ9EkCpfUBAyhYQF1q5fzS46/CsnZa6E=',
};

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
      await env.DB.batch(m.sql.map((s) => env.DB.prepare(s)));
      if (m.seed) await m.seed(env);
      await env.DB.prepare('INSERT OR IGNORE INTO migrations (version,nom,applied_at) VALUES (?,?,?)').bind(m.version, m.nom, new Date().toISOString()).run();
    }
    const n = await env.DB.prepare('SELECT COUNT(*) n FROM users').first('n');
    if (n === 0) {
      const a = PREMIER_ADMIN;
      await env.DB.prepare("INSERT OR IGNORE INTO users (email,nom,fonction,departement,droits,pwd,actif,doit_changer,created_at) VALUES (?,?,?,?,'admin',?,1,1,?)")
        .bind(a.email, a.nom, a.fonction, a.departement, a.pwd, new Date().toISOString()).run();
    }
  })().catch((e) => { pret = null; throw e; });
  return pret;
}
