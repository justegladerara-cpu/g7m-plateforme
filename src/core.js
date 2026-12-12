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
export async function lireCorps(c) {
  const t = await c.req.text();
  if (t.length > 600000) err(413, 'Requête trop volumineuse');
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
export async function audit(c, action, cible, detail) {
  await q(c, 'INSERT INTO journal (at,user_id,action,cible,detail,ip) VALUES (?,?,?,?,?,?)',
    nowIso(), c.user?.id ?? null, action, cible ?? null, detail ? str(typeof detail === 'string' ? detail : JSON.stringify(detail), 2000) : null, c.ip).run();
}


export const a = (c, d) => c.user?.droitsSet.has(d);
// Lecture de la comptabilité : comptable, consultation, Direction, Coordonnateur administratif, administrateur.
export const LECTEURS = ['compta.lecture', 'compta.saisie', 'caisse.lecture', 'caisse.saisie', 'valider', 'coordination', 'admin'];
export const lecteurCaisse = (c) => LECTEURS.some((d) => a(c, d));
export const saisie = (c) => a(c, 'compta.saisie') || a(c, 'caisse.saisie');
export function exigerSaisie(c) {
  if (!c.user) err(401, 'Connexion requise');
  if (!saisie(c)) err(403, "Seule la comptabilité peut saisir cette opération");
}
export function exiger(c, ...droits) {
  if (!c.user) err(401, 'Connexion requise');
  if (!droits.some((d) => a(c, d))) err(403, "Vous n'avez pas le droit de faire cette action");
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

