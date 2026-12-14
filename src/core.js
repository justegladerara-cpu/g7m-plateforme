// Outils partagés par tous les modules : erreurs, réponses, saisie, base, droits, audit.
import { checkPwd, aujourdhui } from './lib.js';

export class HttpErr extends Error {
  constructor(status, msg, extra) { super(msg); this.status = status; this.extra = extra; }
}
export const err = (s, m, extra) => { throw new HttpErr(s, m, extra); };
export const nowIso = () => new Date().toISOString();

export function json(o, s = 200, h = {}) {
  return new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...h } });
}
export function html(s, status = 200) {
  return new Response(s, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}

// ---------- Outils de saisie ----------
export const str = (v, max = 300) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
export function entier(v, nom, { min = 0, max = 1e12 } = {}) {
  const n = Math.round(Number(String(v ?? '').replace(/\s/g, '')));
  if (!Number.isFinite(n) || n < min || n > max) err(400, `${nom} : montant invalide`);
  return n;
}
export function dateValide(v, nom = 'Date') {
  const s = str(v, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || isNaN(Date.parse(s))) err(400, `${nom} invalide`);
  return s;
}
export async function lireCorps(c, max = 600000) {
  const t = await c.req.text();
  if (t.length > max) err(413, 'Requête trop volumineuse');
  try { return t ? JSON.parse(t) : {}; } catch { err(400, 'Requête illisible'); }
}

// ---------- Base ----------
export const q = (c, sql, ...p) => c.env.DB.prepare(sql).bind(...p);
export async function params(c) {
  const { results } = await c.env.DB.prepare('SELECT cle, valeur FROM parametres').all();
  const p = Object.fromEntries(results.map((r) => [r.cle, r.valeur]));
  for (const k of ['solde_ouverture', 'seuil_double_signature', 'plafond_depense_especes', 'plafond_encaisse', 'facture_sequence_depart']) p[k] = Number(p[k] || 0);
  for (const k of ['circuits', 'modes_paiement', 'societe']) { try { p[k] = JSON.parse(p[k] || 'null'); } catch { p[k] = null; } }
  return p;
}
export async function solde(c, jusqua) {
  const p = await params(c);
  const r = jusqua
    ? await q(c, "SELECT COALESCE(SUM(CASE sens WHEN 'E' THEN montant ELSE -montant END),0) s FROM mouvements WHERE annule=0 AND date<=?", jusqua).first('s')
    : await q(c, "SELECT COALESCE(SUM(CASE sens WHEN 'E' THEN montant ELSE -montant END),0) s FROM mouvements WHERE annule=0").first('s');
  return p.solde_ouverture + r;
}
// Historique d'un objet (facture, client, paiement…) : qui, quand, quoi. S'ajoute au journal d'audit général.
export async function evenement(c, cible_type, cible_id, action, detail = '') {
  await q(c, 'INSERT INTO evenements (cible_type,cible_id,at,user_id,nom,action,detail) VALUES (?,?,?,?,?,?,?)',
    cible_type, cible_id, nowIso(), c.user?.id ?? null, c.user?.nom || '', action, str(typeof detail === 'string' ? detail : JSON.stringify(detail), 2000)).run();
}
export async function evenements(c, cible_type, ids) {
  const liste = (Array.isArray(ids) ? ids : [ids]).filter((x) => x != null);
  if (!liste.length) return [];
  // Par paquets de 90 : D1 accepte au plus 100 paramètres par requête.
  const tout = [];
  for (let i = 0; i < liste.length; i += 90) {
    const part = liste.slice(i, i + 90);
    const { results } = await q(c, `SELECT cible_type, cible_id, at, nom, action, detail FROM evenements WHERE cible_type=? AND cible_id IN (${part.map(() => '?').join(',')}) ORDER BY id`, cible_type, ...part).all();
    tout.push(...results);
  }
  return tout;
}
// Date de reprise : les opérations antérieures sont « historiques » et ne touchent ni la caisse ni les banques.
export async function dateReprise(c) {
  return (await q(c, "SELECT valeur FROM parametres WHERE cle='date_reprise'").first('valeur')) || '2026-12-01';
}

export async function audit(c, action, cible, detail) {
  await q(c, 'INSERT INTO journal (at,user_id,action,cible,detail,ip) VALUES (?,?,?,?,?,?)',
    nowIso(), c.user?.id ?? null, action, cible ?? null, detail ? str(typeof detail === 'string' ? detail : JSON.stringify(detail), 2000) : null, c.ip).run();
}


const NOMS_DROITS = { admin: 'Administrateur', valider: 'Direction', coordination: 'Coordination administrative', 'compta.saisie': 'Comptabilité : saisie', 'compta.lecture': 'Comptabilité : consultation' };
export const a = (c, d) => c.user?.droitsSet.has(d);
// Lecture de la comptabilité : comptable, consultation, Direction, Coordonnateur administratif, administrateur.
export const LECTEURS = ['compta.lecture', 'compta.saisie', 'caisse.lecture', 'caisse.saisie', 'valider', 'coordination', 'admin'];
export const lecteurCaisse = (c) => LECTEURS.some((d) => a(c, d));
// L'administrateur (le gérant) peut tout saisir ; la validation reste à la Direction (droit « valider »).
export const saisie = (c) => a(c, 'compta.saisie') || a(c, 'caisse.saisie') || a(c, 'admin');
export function exigerSaisie(c) {
  if (!c.user) err(401, 'Connexion requise');
  if (!saisie(c)) err(403, "Votre compte n'a pas le droit « Comptabilité : saisie ». Demandez à l'administrateur de l'ajouter (Réglages → Utilisateurs).", { code: 'droit', droit: 'compta.saisie' });
}
export function exiger(c, ...droits) {
  if (!c.user) err(401, 'Connexion requise');
  if (!droits.some((d) => a(c, d))) err(403, `Vous n'avez pas le droit de faire cette action (droit requis : ${droits.map((d) => NOMS_DROITS[d] || d).join(' ou ')}).`, { code: 'droit', droit: droits.join(',') });
}
export function exigerLecture(c) {
  if (!c.user) err(401, 'Connexion requise');
  if (!lecteurCaisse(c)) err(403, "Vous n'avez pas accès au module Comptabilité");
}


export async function compterEchecs(c, email) {
  const depuis = Date.now() - 15 * 60e3;
  const e = await q(c, 'SELECT COUNT(*) n FROM tentatives WHERE cle=? AND at>?', 'e:' + email, depuis).first('n');
  const i = await q(c, 'SELECT COUNT(*) n FROM tentatives WHERE cle=? AND at>?', 'i:' + c.ip, depuis).first('n');
  return { e, i };
}
export async function noterEchec(c, email) {
  await c.env.DB.batch([
    q(c, 'INSERT INTO tentatives (cle,at) VALUES (?,?)', 'e:' + email, Date.now()),
    q(c, 'INSERT INTO tentatives (cle,at) VALUES (?,?)', 'i:' + c.ip, Date.now()),
    q(c, 'DELETE FROM tentatives WHERE at<?', Date.now() - 86400e3),
  ]);
}


// Confirmation par mot de passe avant une signature ou une annulation.
export async function confirmer(c, mdp) {
  const n = await compterEchecs(c, c.user.email);
  if (n.e >= 5) err(429, 'Trop de tentatives. Réessayez dans 15 minutes.');
  if (!(await checkPwd(String(mdp ?? ''), c.user.pwd))) {
    await noterEchec(c, c.user.email);
    await audit(c, 'confirmation_refusee', c.user.email);
    err(403, 'Mot de passe de confirmation incorrect');
  }
}

