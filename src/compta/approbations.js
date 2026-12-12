// Validation par la Direction des factures clients et fournisseurs : mêmes garanties que les pièces de caisse
// (mot de passe, signature scannée enregistrée, jamais sur sa propre pièce, une seule voix par personne et par tour).
import { err, q, str, nowIso, audit, exiger, confirmer } from '../core.js';
import { sha256, canon, codeVerif } from '../lib.js';

export async function avis(c, type, id, tour) {
  const { results } = await q(c, 'SELECT user_id, nom, fonction, decision, commentaire, at FROM approbations WHERE cible_type=? AND cible_id=? AND tour=? ORDER BY id', type, id, tour).all();
  return results;
}

// Enregistre l'avis ; renvoie { decision, commentaire, valides } (nombre de validations du tour).
export async function donnerAvis(c, { type, id, tour, createur, numero, body }) {
  exiger(c, 'valider');
  await confirmer(c, body.password);
  const decision = body.decision === 'rejete' ? 'rejete' : 'valide';
  if (createur === c.user.id) err(403, 'Vous ne pouvez pas valider une pièce que vous avez établie');
  if (decision === 'valide' && !c.user.signature) err(400, "Votre signature scannée n'est pas encore enregistrée. Demandez à l'administrateur de l'ajouter.");
  const commentaire = str(body.commentaire, 500);
  if (decision === 'rejete' && !commentaire) err(400, 'Indiquez le motif du rejet');
  try {
    await q(c, 'INSERT INTO approbations (cible_type,cible_id,tour,user_id,nom,fonction,decision,commentaire,at,ip) VALUES (?,?,?,?,?,?,?,?,?,?)',
      type, id, tour, c.user.id, c.user.nom, c.user.fonction, decision, commentaire, nowIso(), c.ip).run();
  } catch (e) {
    if (String(e).includes('UNIQUE')) err(409, 'Vous avez déjà donné votre avis sur cette pièce');
    throw e;
  }
  await audit(c, decision === 'valide' ? `${type.toLowerCase()}_valide` : `${type.toLowerCase()}_rejete`, numero, commentaire);
  const valides = await q(c, "SELECT COUNT(*) n FROM approbations WHERE cible_type=? AND cible_id=? AND tour=? AND decision='valide'", type, id, tour).first('n');
  return { decision, commentaire, valides };
}

// Code de vérification unique et empreinte du contenu signé.
export async function sceller(c, table, id, contenu, champs) {
  const empreinte = await sha256(canon(contenu));
  for (let i = 0; i < 5; i++) {
    try {
      const r = await q(c, `UPDATE ${table} SET code=?, empreinte=?, ${champs.sql} WHERE id=? AND code IS NULL`, codeVerif(), empreinte, ...champs.args, id).run();
      return r.meta.changes > 0;
    } catch (e) { if (!String(e).includes('UNIQUE')) throw e; }
  }
  err(500, 'Impossible de générer un code unique');
}
