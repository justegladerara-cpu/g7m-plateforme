// Plateforme G7M : API, vérification publique et impressions. Premier module : la caisse.
import qrcode from 'qrcode-generator';
import {
  sha256, rand, hashPwd, checkPwd, codeVerif, fmtCode, motDePasseTemporaire, canon, aujourdhui,
} from './lib.js';
import { pageVerification, pageDocument, pageBrouillard, pageAvances, pageMessage } from './pages.js';
import { amorcer } from './amorce.js';
import { TYPES, COMPTES_SORTIE, COMPTES_ENTREE, DROITS, DEPARTEMENTS } from './config.js';

class HttpErr extends Error {
  constructor(status, msg, extra) { super(msg); this.status = status; this.extra = extra; }
}
const err = (s, m, extra) => { throw new HttpErr(s, m, extra); };
const nowIso = () => new Date().toISOString();
const COOKIE = '__Host-g7m';
const SESSION_MS = 12 * 3600e3;

const SECU = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'same-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  'strict-transport-security': 'max-age=31536000; includeSubDomains',
  'content-security-policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
};

function json(o, s = 200, h = {}) {
  return new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...h } });
}
function html(s, status = 200) {
  return new Response(s, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}
function avecSecu(res) {
  const r = new Response(res.body, res);
  for (const [k, v] of Object.entries(SECU)) r.headers.set(k, v);
  return r;
}

export default {
  async fetch(req, env) {
    try {
      await amorcer(env);
      return avecSecu(await route(req, env));
    } catch (e) {
      if (e instanceof HttpErr) return avecSecu(json({ erreur: e.message, ...(e.extra || {}) }, e.status));
      console.error(e && e.stack || e);
      return avecSecu(json({ erreur: 'Erreur interne du serveur' }, 500));
    }
  },
};

// ---------- Outils de saisie ----------
const str = (v, max = 300) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
function entier(v, nom, { min = 0, max = 1e12 } = {}) {
  const n = Math.round(Number(String(v ?? '').replace(/\s/g, '')));
  if (!Number.isFinite(n) || n < min || n > max) err(400, `${nom} : montant invalide`);
  return n;
}
function dateValide(v, nom = 'Date') {
  const s = str(v, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || isNaN(Date.parse(s))) err(400, `${nom} invalide`);
  return s;
}
async function lireCorps(c) {
  const t = await c.req.text();
  if (t.length > 600000) err(413, 'Requête trop volumineuse');
  try { return t ? JSON.parse(t) : {}; } catch { err(400, 'Requête illisible'); }
}

// ---------- Base ----------
const q = (c, sql, ...p) => c.env.DB.prepare(sql).bind(...p);
async function params(c) {
  const { results } = await c.env.DB.prepare('SELECT cle, valeur FROM parametres').all();
  const p = Object.fromEntries(results.map((r) => [r.cle, r.valeur]));
  for (const k of ['solde_ouverture', 'seuil_double_signature', 'plafond_depense_especes', 'plafond_encaisse']) p[k] = Number(p[k] || 0);
  return p;
}
async function solde(c, jusqua) {
  const p = await params(c);
  const r = jusqua
    ? await q(c, "SELECT COALESCE(SUM(CASE sens WHEN 'E' THEN montant ELSE -montant END),0) s FROM mouvements WHERE annule=0 AND date<=?", jusqua).first('s')
    : await q(c, "SELECT COALESCE(SUM(CASE sens WHEN 'E' THEN montant ELSE -montant END),0) s FROM mouvements WHERE annule=0").first('s');
  return p.solde_ouverture + r;
}
async function audit(c, action, cible, detail) {
  await q(c, 'INSERT INTO journal (at,user_id,action,cible,detail,ip) VALUES (?,?,?,?,?,?)',
    nowIso(), c.user?.id ?? null, action, cible ?? null, detail ? str(typeof detail === 'string' ? detail : JSON.stringify(detail), 2000) : null, c.ip).run();
}

// ---------- Sessions ----------
async function lireSession(c) {
  const m = (c.req.headers.get('cookie') || '').match(/(?:^|;\s*)__Host-g7m=([A-Za-z0-9_-]{20,100})/);
  if (!m) return null;
  const th = await sha256(m[1]);
  const u = await q(c, 'SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>? AND u.actif=1', th, Date.now()).first();
  if (!u) return null;
  u.droitsSet = new Set(String(u.droits).split(',').filter(Boolean));
  c.tokenHash = th;
  return u;
}
const a = (c, d) => c.user?.droitsSet.has(d);
const lecteurCaisse = (c) => ['caisse.lecture', 'caisse.saisie', 'valider', 'admin'].some((d) => a(c, d));
function exiger(c, ...droits) {
  if (!c.user) err(401, 'Connexion requise');
  if (!droits.some((d) => a(c, d))) err(403, "Vous n'avez pas le droit de faire cette action");
}
function exigerLecture(c) {
  if (!c.user) err(401, 'Connexion requise');
  if (!lecteurCaisse(c)) err(403, "Vous n'avez pas accès au module caisse");
}

let FAUX_HASH;
async function compterEchecs(c, email) {
  const depuis = Date.now() - 15 * 60e3;
  const e = await q(c, 'SELECT COUNT(*) n FROM tentatives WHERE cle=? AND at>?', 'e:' + email, depuis).first('n');
  const i = await q(c, 'SELECT COUNT(*) n FROM tentatives WHERE cle=? AND at>?', 'i:' + c.ip, depuis).first('n');
  return { e, i };
}
async function noterEchec(c, email) {
  await c.env.DB.batch([
    q(c, 'INSERT INTO tentatives (cle,at) VALUES (?,?)', 'e:' + email, Date.now()),
    q(c, 'INSERT INTO tentatives (cle,at) VALUES (?,?)', 'i:' + c.ip, Date.now()),
    q(c, 'DELETE FROM tentatives WHERE at<?', Date.now() - 86400e3),
  ]);
}

async function connexion(c) {
  const b = await lireCorps(c);
  const email = str(b.email, 200).toLowerCase();
  const mdp = String(b.password ?? '');
  if (!email || !mdp) err(400, 'Email et mot de passe requis');
  const n = await compterEchecs(c, email);
  if (n.e >= 5 || n.i >= 20) err(429, 'Trop de tentatives. Réessayez dans 15 minutes.');
  const u = await q(c, 'SELECT * FROM users WHERE email=?', email).first();
  if (!u) {
    FAUX_HASH ||= await hashPwd('mot-de-passe-factice');
    await checkPwd(mdp, FAUX_HASH);
  }
  const ok = u && u.actif && (await checkPwd(mdp, u.pwd));
  if (!ok) {
    await noterEchec(c, email);
    c.user = null;
    await audit(c, 'connexion_refusee', email);
    err(401, 'Email ou mot de passe incorrect');
  }
  const brut = rand(32);
  const tok = btoa(String.fromCharCode(...brut)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  await c.env.DB.batch([
    q(c, 'INSERT INTO sessions (token_hash,user_id,expires_at,created_at,ip) VALUES (?,?,?,?,?)', await sha256(tok), u.id, Date.now() + SESSION_MS, Date.now(), c.ip),
    q(c, 'DELETE FROM sessions WHERE expires_at<?', Date.now()),
    q(c, 'DELETE FROM tentatives WHERE cle=?', 'e:' + email),
  ]);
  c.user = u;
  await audit(c, 'connexion', email);
  return json({ ok: true, doit_changer: !!u.doit_changer }, 200, {
    'set-cookie': `${COOKIE}=${tok}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_MS / 1000}`,
  });
}

// Confirmation par mot de passe avant une signature ou une annulation.
async function confirmer(c, mdp) {
  const n = await compterEchecs(c, c.user.email);
  if (n.e >= 5) err(429, 'Trop de tentatives. Réessayez dans 15 minutes.');
  if (!(await checkPwd(String(mdp ?? ''), c.user.pwd))) {
    await noterEchec(c, c.user.email);
    await audit(c, 'confirmation_refusee', c.user.email);
    err(403, 'Mot de passe de confirmation incorrect');
  }
}

function profil(u) {
  return {
    id: u.id, email: u.email, nom: u.nom, fonction: u.fonction, departement: u.departement,
    droits: [...(u.droitsSet || String(u.droits).split(',').filter(Boolean))],
    doit_changer: !!u.doit_changer, a_signature: !!u.signature, actif: !!u.actif,
  };
}

function validerSignature(img) {
  const m = String(img || '').match(/^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/);
  if (!m) err(400, 'La signature doit être une image PNG ou JPEG');
  if (m[2].length > 400000) err(400, 'Image trop lourde (300 Ko au maximum)');
  const debut = atob(m[2].slice(0, 16));
  const png = debut.startsWith('\x89PNG');
  const jpg = debut.charCodeAt(0) === 0xff && debut.charCodeAt(1) === 0xd8;
  if (!(png || jpg)) err(400, "Ce fichier n'est pas une image valide");
  return `data:image/${png ? 'png' : 'jpeg'};base64,${m[2]}`;
}

// ---------- Documents ----------
async function chargerDoc(c, id) {
  const d = await q(c, 'SELECT * FROM documents WHERE id=?', id).first();
  if (!d) err(404, 'Document introuvable');
  d.data = JSON.parse(d.data || '{}');
  const { results } = await q(c, 'SELECT id,user_id,nom,fonction,decision,commentaire,at FROM validations WHERE doc_id=? ORDER BY id', id).all();
  d.validations = results;
  const { results: mv } = await q(c, 'SELECT id,numero,sens,date,montant,annule FROM mouvements WHERE doc_id=? ORDER BY id', id).all();
  d.mouvements = mv;
  return d;
}

function contenuSigne(d) {
  return {
    type: d.type, numero: d.numero, date: d.date, objet: d.objet, tiers: d.tiers, montant: d.montant, data: d.data,
    etabli_par: d.etabli_par,
    validations: d.validations.filter((v) => v.decision === 'valide').map((v) => ({ nom: v.nom, fonction: v.fonction, at: v.at })),
  };
}

async function finaliser(c, id) {
  const d = await chargerDoc(c, id);
  const empreinte = await sha256(canon(contenuSigne(d)));
  for (let i = 0; i < 5; i++) {
    const code = codeVerif();
    try {
      const r = await q(c, "UPDATE documents SET statut='valide', code=?, empreinte=?, valide_at=? WHERE id=? AND statut='en_attente'", code, empreinte, nowIso(), id).run();
      return r.meta.changes > 0;
    } catch (e) {
      if (!String(e).includes('UNIQUE')) throw e;
    }
  }
  err(500, 'Impossible de générer un code unique');
}

const SQL_SOLDE = "(SELECT COALESCE(SUM(CASE sens WHEN 'E' THEN montant ELSE -montant END),0) FROM mouvements WHERE annule=0)";

async function insererMouvement(c, { sens, date, libelle, compte, tiers, montant, doc_id }) {
  const p = await params(c);
  const pref = sens === 'E' ? 'BE' : 'BS';
  const base = `INSERT INTO mouvements (numero,sens,date,libelle,compte,tiers,montant,doc_id,created_by,created_at)
    SELECT printf('${pref}-%04d', (SELECT COUNT(*)+1 FROM mouvements WHERE sens='${sens}')), '${sens}', ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8`;
  const sql = sens === 'S' ? `${base} WHERE ?9 + ${SQL_SOLDE} >= ?5 RETURNING id, numero` : `${base} RETURNING id, numero`;
  const args = [date, libelle, compte, tiers || '', montant, doc_id ?? null, c.user.id, nowIso()];
  if (sens === 'S') args.push(p.solde_ouverture);
  const r = await q(c, sql, ...args).first();
  if (!r) err(409, 'Solde de caisse insuffisant pour cette sortie');
  await audit(c, 'mouvement', r.numero, { sens, montant, compte, libelle });
  return r;
}

function lignesDD(lignes) {
  if (!Array.isArray(lignes) || !lignes.length) err(400, 'Ajoutez au moins une ligne à la demande');
  if (lignes.length > 30) err(400, 'Trente lignes au maximum');
  return lignes.map((l, i) => {
    const designation = str(l.designation, 200);
    if (!designation) err(400, `Ligne ${i + 1} : désignation manquante`);
    const quantite = Number(String(l.quantite ?? 1).replace(',', '.'));
    if (!(quantite > 0 && quantite < 1e6)) err(400, `Ligne ${i + 1} : quantité invalide`);
    const pu = entier(l.pu, `Ligne ${i + 1}`, { min: 1 });
    return { designation, quantite, pu, total: Math.round(quantite * pu) };
  });
}

async function creerDocument(c) {
  exiger(c, 'caisse.saisie');
  const b = await lireCorps(c);
  const type = str(b.type, 5);
  const T = TYPES[type];
  if (!T) err(400, 'Type de document inconnu');
  const p = await params(c);
  const date = b.date ? dateValide(b.date) : aujourdhui();
  if (date > aujourdhui()) err(400, 'La date ne peut pas être dans le futur');
  const d = b.data || {};
  let objet = str(b.objet, 300), tiers = '', montant = 0, data = {};

  if (type === 'DD') {
    const nature = d.nature === 'avance' ? 'avance' : 'depense';
    const mode = ['especes', 'cheque', 'virement'].includes(d.mode) ? d.mode : 'especes';
    const compte = nature === 'avance' ? '421' : str(d.compte, 10);
    if (!COMPTES_SORTIE.some(([k]) => k === compte)) err(400, 'Choisissez la nature comptable de la dépense');
    const lignes = lignesDD(d.lignes);
    montant = lignes.reduce((s, l) => s + l.total, 0);
    tiers = str(d.beneficiaire, 150);
    if (!tiers) err(400, 'Indiquez le bénéficiaire');
    if (!objet) err(400, "Indiquez l'objet de la demande");
    if (mode === 'especes' && montant > p.plafond_depense_especes)
      err(400, `Une dépense de plus de ${p.plafond_depense_especes.toLocaleString('fr-FR')} FCFA ne se paie pas en espèces : choisissez chèque ou virement`);
    data = { demandeur: str(d.demandeur, 150), service: str(d.service, 100), beneficiaire: tiers, nature, compte, mode, lignes, justificatif: str(d.justificatif, 200) };
  } else if (type === 'PJM') {
    montant = entier(d.montant, 'Montant', { min: 1 });
    tiers = str(d.beneficiaire, 150);
    if (!objet) err(400, 'Indiquez la nature de la dépense');
    if (!str(d.raison, 300)) err(400, "Expliquez pourquoi le reçu est absent");
    data = { beneficiaire: tiers, raison: str(d.raison, 300), lieu: str(d.lieu, 150), reference: str(d.reference, 60) };
  } else if (type === 'ARR') {
    const billets = {}, pieces = {};
    let total = 0;
    for (const v of [10000, 5000, 2000, 1000, 500]) { const n = entier(d.billets?.[v] ?? 0, `Billets de ${v}`, { max: 1e6 }); if (n) billets[v] = n; total += n * v; }
    for (const v of [500, 100, 50, 25, 10, 5, 2, 1]) { const n = entier(d.pieces?.[v] ?? 0, `Pièces de ${v}`, { max: 1e6 }); if (n) pieces[v] = n; total += n * v; }
    const theorique = await solde(c, date);
    montant = total;
    objet = objet || `Arrêté de caisse du ${date.split('-').reverse().join('/')}`;
    data = { periode: d.periode === 'semaine' ? 'semaine' : 'jour', billets, pieces, total, theorique, ecart: total - theorique, observations: str(d.observations, 500), controleur: str(d.controleur, 150) };
  } else if (type === 'RBQ') {
    const especes = entier(d.especes ?? 0, 'Espèces');
    const cheques = (Array.isArray(d.cheques) ? d.cheques : []).slice(0, 30).map((x, i) => ({
      numero: str(x.numero, 40), banque: str(x.banque, 80), tireur: str(x.tireur, 120), montant: entier(x.montant, `Chèque ${i + 1}`, { min: 1 }),
    }));
    montant = especes + cheques.reduce((s, x) => s + x.montant, 0);
    if (!montant) err(400, 'Le bordereau est vide');
    if (especes > (await solde(c))) err(400, 'Les espèces à remettre dépassent le solde de la caisse');
    objet = objet || 'Remise en banque Ecobank';
    tiers = 'Ecobank Congo';
    data = { especes, cheques, compte_bancaire: str(d.compte_bancaire, 80) || 'Ecobank 37220020337', deposant: str(d.deposant, 150) };
  } else if (type === 'RCL') {
    montant = entier(d.montant, 'Montant', { min: 1 });
    tiers = str(d.client, 150);
    if (!tiers) err(400, 'Indiquez le client');
    const mode = ['especes', 'cheque', 'virement'].includes(d.mode) ? d.mode : 'especes';
    objet = objet || 'Règlement client';
    data = { client: tiers, mode, reference: str(d.reference, 80), facture: str(d.facture, 80), remis_par: str(d.remis_par, 150) };
  } else if (type === 'BTC') {
    const du = dateValide(d.du, 'Date de début'), au = dateValide(d.au, 'Date de fin');
    if (du > au) err(400, 'La période est inversée');
    const { results: mv } = await q(c, 'SELECT numero,date,libelle,sens,montant,annule FROM mouvements WHERE date BETWEEN ? AND ? ORDER BY date,id', du, au).all();
    const { results: docs } = await q(c, "SELECT numero,date,objet,montant,statut FROM documents WHERE date BETWEEN ? AND ? AND type<>'BTC' ORDER BY date,id", du, au).all();
    if (!mv.length && !docs.length) err(400, 'Aucune pièce sur cette période');
    objet = objet || `Pièces de caisse du ${du.split('-').reverse().join('/')} au ${au.split('-').reverse().join('/')}`;
    tiers = str(d.destinataire, 150) || 'Comptable externe';
    montant = 0;
    data = { du, au, destinataire: tiers, mouvements: mv, documents: docs, observations: str(d.observations, 500) };
  }

  const requis = T.requis(montant, p);
  const r = await q(c, `INSERT INTO documents (type,numero,date,objet,tiers,montant,data,statut,requis,created_by,etabli_par,created_at)
    VALUES (?1, printf('%s-%s-%04d', ?1, substr(?2,1,4), (SELECT COUNT(*)+1 FROM documents WHERE type=?1 AND numero LIKE ?1 || '-' || substr(?2,1,4) || '-%')), ?2, ?3, ?4, ?5, ?6, 'en_attente', ?7, ?8, ?9, ?10)
    RETURNING id, numero`, type, date, objet, tiers, montant, JSON.stringify(data), requis, c.user.id, c.user.nom, nowIso()).first();
  await audit(c, 'document_cree', r.numero, { montant, objet });
  if (type === 'RCL' && data.mode === 'especes') {
    await insererMouvement(c, { sens: 'E', date, libelle: `Reçu ${r.numero} – ${objet}`, compte: '411', tiers, montant, doc_id: r.id });
  }
  if (requis === 0) await finaliser(c, r.id);
  return json(await chargerDoc(c, r.id), 201);
}

async function validerDocument(c, id) {
  exiger(c, 'valider');
  const b = await lireCorps(c);
  await confirmer(c, b.password);
  const decision = b.decision === 'rejete' ? 'rejete' : 'valide';
  const d = await chargerDoc(c, id);
  if (d.statut !== 'en_attente') err(409, "Ce document n'attend plus de validation");
  if (d.created_by === c.user.id) err(403, 'Vous ne pouvez pas valider un document que vous avez établi');
  if (decision === 'valide' && !c.user.signature) err(400, "Votre signature scannée n'est pas encore enregistrée. Demandez à l'administrateur de l'ajouter.");
  const commentaire = str(b.commentaire, 500);
  if (decision === 'rejete' && !commentaire) err(400, 'Indiquez le motif du rejet');
  try {
    await q(c, 'INSERT INTO validations (doc_id,user_id,nom,fonction,decision,commentaire,at,ip) VALUES (?,?,?,?,?,?,?,?)',
      id, c.user.id, c.user.nom, c.user.fonction, decision, commentaire, nowIso(), c.ip).run();
  } catch (e) {
    if (String(e).includes('UNIQUE')) err(409, 'Vous avez déjà donné votre avis sur ce document');
    throw e;
  }
  await audit(c, decision === 'valide' ? 'document_valide' : 'document_rejete', d.numero, commentaire);
  if (decision === 'rejete') {
    await q(c, "UPDATE documents SET statut='rejete', motif=? WHERE id=? AND statut='en_attente'", commentaire, id).run();
  } else {
    const n = await q(c, "SELECT COUNT(*) n FROM validations WHERE doc_id=? AND decision='valide'", id).first('n');
    if (n >= d.requis) await finaliser(c, id);
  }
  return json(await chargerDoc(c, id));
}

async function executerDocument(c, id) {
  exiger(c, 'caisse.saisie');
  const b = await lireCorps(c);
  const d = await chargerDoc(c, id);
  if (!TYPES[d.type].execution) err(400, "Ce document ne s'exécute pas");
  if (d.statut !== 'valide') err(409, "Le document doit d'abord être validé par la Direction");
  const reference = str(b.reference, 80);
  const pris = await q(c, "UPDATE documents SET statut='execute', execute_at=? WHERE id=? AND statut='valide'", nowIso(), id).run();
  if (!pris.meta.changes) err(409, 'Document déjà exécuté');
  try {
    if (d.type === 'DD') {
      if (d.data.mode === 'especes') {
        await insererMouvement(c, { sens: 'S', date: aujourdhui(), libelle: `${d.numero} – ${d.objet}`, compte: d.data.compte, tiers: d.tiers, montant: d.montant, doc_id: id });
      } else if (!reference) {
        err(400, `Indiquez le numéro du ${d.data.mode === 'cheque' ? 'chèque' : 'virement'}`);
      }
    } else if (d.type === 'RBQ' && d.data.especes > 0) {
      await insererMouvement(c, { sens: 'S', date: aujourdhui(), libelle: `${d.numero} – Remise d'espèces en banque`, compte: '585', tiers: 'Ecobank Congo', montant: d.data.especes, doc_id: id });
    }
  } catch (e) {
    await q(c, "UPDATE documents SET statut='valide', execute_at=NULL WHERE id=?", id).run();
    throw e;
  }
  if (reference) await q(c, 'UPDATE documents SET motif=? WHERE id=?', `Référence : ${reference}`, id).run();
  await audit(c, 'document_execute', d.numero, reference);
  return json(await chargerDoc(c, id));
}

async function annulerDocument(c, id) {
  if (!c.user) err(401, 'Connexion requise');
  const b = await lireCorps(c);
  const d = await chargerDoc(c, id);
  const createurEnAttente = d.created_by === c.user.id && d.statut === 'en_attente';
  if (!createurEnAttente && !a(c, 'valider') && !a(c, 'admin')) err(403, 'Seule la Direction peut annuler ce document');
  if (d.statut === 'annule') err(409, 'Document déjà annulé');
  const motif = str(b.motif, 500);
  if (!motif) err(400, "Indiquez le motif de l'annulation");
  await confirmer(c, b.password);
  const effet = d.mouvements.filter((m) => !m.annule).reduce((s, m) => s + (m.sens === 'E' ? m.montant : -m.montant), 0);
  if (effet > 0 && (await solde(c)) - effet < 0) err(409, "Annulation impossible : la caisse passerait en négatif. Les fonds de cette entrée ont déjà été utilisés ou versés en banque.");
  await c.env.DB.batch([
    q(c, "UPDATE documents SET statut='annule', motif=? WHERE id=?", motif, id),
    q(c, 'UPDATE mouvements SET annule=1, motif_annulation=? WHERE doc_id=? AND annule=0', `Annulation de ${d.numero} : ${motif}`, id),
  ]);
  await audit(c, 'document_annule', d.numero, motif);
  return json(await chargerDoc(c, id));
}

// ---------- Routage ----------
async function route(req, env) {
  const url = new URL(req.url);
  const c = { req, env, url, ip: req.headers.get('cf-connecting-ip') || 'local', user: null };
  const p = url.pathname;
  const m = req.method;

  if (p.startsWith('/api/')) {
    if (m !== 'GET' && m !== 'HEAD') {
      // Protection CSRF : en-tête obligatoire (impossible à envoyer depuis un autre site sans CORS) et origine identique.
      if (req.headers.get('x-g7m') !== '1') err(403, 'Requête refusée');
      const o = req.headers.get('origin');
      if (o && o !== url.origin) err(403, 'Origine refusée');
    }
    if (p === '/api/connexion' && m === 'POST') return connexion(c);
    if (p === '/api/verifier' && m === 'GET') return verifierApi(c);
    c.user = await lireSession(c);
    if (p === '/api/deconnexion' && m === 'POST') {
      if (c.tokenHash) await q(c, 'DELETE FROM sessions WHERE token_hash=?', c.tokenHash).run();
      return json({ ok: true }, 200, { 'set-cookie': `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0` });
    }
    if (!c.user) err(401, 'Connexion requise');
    if (p === '/api/moi' && m === 'GET') return json({ ...profil(c.user), config: { DROITS, DEPARTEMENTS, COMPTES_SORTIE, COMPTES_ENTREE, TYPES: Object.fromEntries(Object.entries(TYPES).map(([k, v]) => [k, { nom: v.nom, execution: !!v.execution }])) } });
    if (p === '/api/moi/mot-de-passe' && m === 'POST') return changerMdp(c);
    if (c.user.doit_changer) err(403, 'Changez votre mot de passe provisoire avant de continuer', { code: 'changer' });
    return routeApi(c, p, m);
  }

  if (p === '/verifier' || p.startsWith('/v/')) {
    const code = p.startsWith('/v/') ? decodeURIComponent(p.slice(3)) : url.searchParams.get('code');
    return html(await pageVerification(code ? await rechercheCode(c, code) : null, code, url.origin));
  }
  const mq = p.match(/^\/qr\/([A-Za-z0-9-]{8,20})\.svg$/);
  if (mq) {
    const code = fmtCode(mq[1]);
    if (!code) err(404, 'Code invalide');
    const qr = qrcode(0, 'M');
    qr.addData(`${url.origin}/v/${code}`);
    qr.make();
    return new Response(qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true }), { headers: { 'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=86400' } });
  }
  if (p.startsWith('/imprimer/')) {
    c.user = await lireSession(c);
    if (!c.user || c.user.doit_changer || !lecteurCaisse(c)) return html(pageMessage('Connexion requise', 'Connectez-vous à la plateforme puis relancez l’impression.'), 401);
    const md = p.match(/^\/imprimer\/doc\/(\d+)$/);
    if (md) {
      const d = await chargerDoc(c, +md[1]);
      const ids = [d.created_by, ...d.validations.filter((v) => v.decision === 'valide').map((v) => v.user_id)];
      const sigs = {};
      for (const id of ids) sigs[id] = await q(c, 'SELECT signature FROM users WHERE id=?', id).first('signature');
      return html(pageDocument(d, sigs, url.origin, TYPES));
    }
    if (p === '/imprimer/brouillard') return html(pageBrouillard(await brouillard(c), url.origin));
    if (p === '/imprimer/avances') return html(pageAvances(await avances(c), url.origin));
  }
  if (env.ASSETS) return env.ASSETS.fetch(req);
  return html(pageMessage('Introuvable', 'Cette page n’existe pas.'), 404);
}

async function routeApi(c, p, m) {
  let r;
  if (p === '/api/tableau' && m === 'GET') return tableau(c);
  if (p === '/api/mouvements' && m === 'GET') { exigerLecture(c); return json(await brouillard(c)); }
  if (p === '/api/mouvements' && m === 'POST') return creerEntree(c);
  if ((r = p.match(/^\/api\/mouvements\/(\d+)\/annuler$/)) && m === 'POST') return annulerMouvement(c, +r[1]);
  if (p === '/api/documents' && m === 'GET') return listeDocuments(c);
  if (p === '/api/documents' && m === 'POST') return creerDocument(c);
  if ((r = p.match(/^\/api\/documents\/(\d+)$/)) && m === 'GET') { exigerLecture(c); return json(await chargerDoc(c, +r[1])); }
  if ((r = p.match(/^\/api\/documents\/(\d+)\/valider$/)) && m === 'POST') return validerDocument(c, +r[1]);
  if ((r = p.match(/^\/api\/documents\/(\d+)\/executer$/)) && m === 'POST') return executerDocument(c, +r[1]);
  if ((r = p.match(/^\/api\/documents\/(\d+)\/annuler$/)) && m === 'POST') return annulerDocument(c, +r[1]);
  if (p === '/api/avances' && m === 'GET') { exigerLecture(c); return json(await avances(c)); }
  if (p === '/api/parametres' && m === 'GET') { exigerLecture(c); return json(await params(c)); }
  if (p === '/api/parametres' && m === 'PUT') return majParametres(c);
  if (p === '/api/utilisateurs' && m === 'GET') return listeUtilisateurs(c);
  if (p === '/api/utilisateurs' && m === 'POST') return creerUtilisateur(c);
  if ((r = p.match(/^\/api\/utilisateurs\/(\d+)$/)) && m === 'PUT') return majUtilisateur(c, +r[1]);
  if ((r = p.match(/^\/api\/utilisateurs\/(\d+)\/reinitialiser$/)) && m === 'POST') return reinitialiser(c, +r[1]);
  if ((r = p.match(/^\/api\/utilisateurs\/(\d+)\/signature$/)) && m === 'POST') return signatureUtilisateur(c, +r[1]);
  if (p === '/api/journal' && m === 'GET') return journalApi(c);
  err(404, 'Adresse inconnue');
}

// ---------- Compte ----------
async function changerMdp(c) {
  const b = await lireCorps(c);
  await confirmer(c, b.ancien);
  const n = String(b.nouveau ?? '');
  if (n.length < 10) err(400, 'Le nouveau mot de passe doit faire au moins 10 caractères');
  if (!/[A-Za-z]/.test(n) || !/\d/.test(n)) err(400, 'Le mot de passe doit contenir des lettres et des chiffres');
  if (n === b.ancien) err(400, "Choisissez un mot de passe différent de l'ancien");
  await c.env.DB.batch([
    q(c, 'UPDATE users SET pwd=?, doit_changer=0 WHERE id=?', await hashPwd(n), c.user.id),
    q(c, 'DELETE FROM sessions WHERE user_id=? AND token_hash<>?', c.user.id, c.tokenHash),
  ]);
  await audit(c, 'mot_de_passe_change', c.user.email);
  return json({ ok: true });
}

// ---------- Caisse ----------
async function brouillard(c) {
  const p = await params(c);
  const du = c.url.searchParams.get('du') ? dateValide(c.url.searchParams.get('du')) : aujourdhui().slice(0, 8) + '01';
  const au = c.url.searchParams.get('au') ? dateValide(c.url.searchParams.get('au')) : aujourdhui();
  const avant = await q(c, "SELECT COALESCE(SUM(CASE sens WHEN 'E' THEN montant ELSE -montant END),0) s FROM mouvements WHERE annule=0 AND date<?", du).first('s');
  const ouverture = p.solde_ouverture + avant;
  const { results } = await q(c, `SELECT m.*, u.nom AS saisi_par, d.numero AS doc_numero FROM mouvements m
    LEFT JOIN users u ON u.id=m.created_by LEFT JOIN documents d ON d.id=m.doc_id
    WHERE m.date BETWEEN ? AND ? ORDER BY m.date, m.id`, du, au).all();
  let s = ouverture, entrees = 0, sorties = 0;
  for (const r of results) {
    if (!r.annule) {
      if (r.sens === 'E') { s += r.montant; entrees += r.montant; } else { s -= r.montant; sorties += r.montant; }
    }
    r.solde = s;
  }
  return { du, au, ouverture, entrees, sorties, cloture: s, lignes: results, plafond_encaisse: p.plafond_encaisse };
}

async function creerEntree(c) {
  exiger(c, 'caisse.saisie');
  const b = await lireCorps(c);
  const compte = str(b.compte, 10);
  if (!COMPTES_ENTREE.some(([k]) => k === compte)) err(400, "Choisissez l'origine de l'entrée");
  const date = b.date ? dateValide(b.date) : aujourdhui();
  if (date > aujourdhui()) err(400, 'La date ne peut pas être dans le futur');
  const libelle = str(b.libelle, 200);
  if (!libelle) err(400, 'Indiquez le libellé');
  const tiers = str(b.tiers, 150);
  if (compte === '421' && !tiers) err(400, "Indiquez le nom de l'employé qui rembourse");
  const montant = entier(b.montant, 'Montant', { min: 1 });
  const r = await insererMouvement(c, { sens: 'E', date, libelle, compte, tiers, montant });
  return json(r, 201);
}

async function annulerMouvement(c, id) {
  exiger(c, 'valider', 'admin');
  const b = await lireCorps(c);
  const motif = str(b.motif, 500);
  if (!motif) err(400, "Indiquez le motif de l'annulation");
  await confirmer(c, b.password);
  const mv = await q(c, 'SELECT * FROM mouvements WHERE id=?', id).first();
  if (!mv) err(404, 'Mouvement introuvable');
  if (mv.doc_id) err(409, 'Ce mouvement vient d’un document : annulez le document lui-même');
  if (!mv.annule && mv.sens === 'E' && (await solde(c)) - mv.montant < 0) err(409, 'Annulation impossible : la caisse passerait en négatif');
  const r = await q(c, 'UPDATE mouvements SET annule=1, motif_annulation=? WHERE id=? AND annule=0', motif, id).run();
  if (!r.meta.changes) err(409, 'Mouvement déjà annulé');
  await audit(c, 'mouvement_annule', mv.numero, motif);
  return json({ ok: true });
}

async function avances(c) {
  const { results } = await q(c, `SELECT m.id, m.numero, m.date, m.sens, m.libelle, m.tiers, m.montant FROM mouvements m
    WHERE m.compte='421' AND m.annule=0 ORDER BY m.tiers COLLATE NOCASE, m.date, m.id`).all();
  const parPersonne = {};
  for (const r of results) {
    const k = r.tiers || 'Sans nom';
    const x = (parPersonne[k] ||= { nom: k, avances: 0, remboursements: 0, lignes: [] });
    if (r.sens === 'S') x.avances += r.montant; else x.remboursements += r.montant;
    x.lignes.push(r);
  }
  return Object.values(parPersonne).map((x) => ({ ...x, reste: x.avances - x.remboursements }));
}

async function listeDocuments(c) {
  exigerLecture(c);
  const type = c.url.searchParams.get('type');
  const statut = c.url.searchParams.get('statut');
  let sql = 'SELECT id,type,numero,date,objet,tiers,montant,statut,requis,code,created_by,etabli_par,created_at,(SELECT COUNT(*) FROM validations v WHERE v.doc_id=documents.id AND v.decision=\'valide\') AS nb_valid, (SELECT COUNT(*) FROM validations v WHERE v.doc_id=documents.id AND v.user_id=?) AS deja_vote FROM documents WHERE 1=1';
  const args = [c.user.id];
  if (type && TYPES[type]) { sql += ' AND type=?'; args.push(type); }
  if (statut) { sql += ' AND statut=?'; args.push(str(statut, 20)); }
  sql += ' ORDER BY id DESC LIMIT 300';
  const { results } = await q(c, sql, ...args).all();
  return json(results);
}

async function tableau(c) {
  exigerLecture(c);
  const p = await params(c);
  const s = await solde(c);
  const jour = aujourdhui();
  const auj = await q(c, "SELECT COALESCE(SUM(CASE WHEN sens='E' THEN montant END),0) e, COALESCE(SUM(CASE WHEN sens='S' THEN montant END),0) s, COUNT(*) n FROM mouvements WHERE annule=0 AND date=?", jour).first();
  const aValider = await q(c, "SELECT COUNT(*) n FROM documents d WHERE statut='en_attente' AND created_by<>? AND NOT EXISTS (SELECT 1 FROM validations v WHERE v.doc_id=d.id AND v.user_id=?)", c.user.id, c.user.id).first('n');
  const aExecuter = await q(c, "SELECT COUNT(*) n FROM documents WHERE statut='valide' AND type IN ('DD','RBQ')").first('n');
  const enAttente = await q(c, "SELECT COUNT(*) n FROM documents WHERE statut='en_attente'").first('n');
  const arrete = await q(c, "SELECT numero,statut FROM documents WHERE type='ARR' AND date=? AND statut<>'annule' ORDER BY id DESC", jour).first();
  const { results: derniers } = await q(c, 'SELECT id,numero,sens,date,libelle,montant,annule FROM mouvements ORDER BY id DESC LIMIT 8').all();
  const av = await q(c, "SELECT COALESCE(SUM(CASE sens WHEN 'S' THEN montant ELSE -montant END),0) s FROM mouvements WHERE compte='421' AND annule=0").first('s');
  return json({ solde: s, plafond_encaisse: p.plafond_encaisse, jour, aujourdhui: auj, a_valider: a(c, 'valider') ? aValider : 0, a_executer: aExecuter, en_attente: enAttente, arrete, derniers, avances_en_cours: av });
}

async function majParametres(c) {
  exiger(c, 'admin');
  const b = await lireCorps(c);
  const nb = await q(c, 'SELECT COUNT(*) n FROM mouvements').first('n');
  const maj = [];
  if (b.solde_ouverture !== undefined || b.date_ouverture !== undefined) {
    if (nb > 0) err(409, "Le solde d'ouverture ne peut plus changer : des mouvements sont déjà enregistrés");
    if (b.solde_ouverture !== undefined) maj.push(['solde_ouverture', String(entier(b.solde_ouverture, "Solde d'ouverture"))]);
    if (b.date_ouverture !== undefined) maj.push(['date_ouverture', dateValide(b.date_ouverture)]);
  }
  for (const k of ['seuil_double_signature', 'plafond_depense_especes', 'plafond_encaisse']) {
    if (b[k] !== undefined) maj.push([k, String(entier(b[k], k, { min: 1 }))]);
  }
  if (maj.length) await c.env.DB.batch(maj.map(([k, v]) => q(c, 'INSERT INTO parametres (cle,valeur) VALUES (?,?) ON CONFLICT(cle) DO UPDATE SET valeur=excluded.valeur', k, v)));
  await audit(c, 'parametres', null, Object.fromEntries(maj));
  return json(await params(c));
}

// ---------- Utilisateurs ----------
function droitsValides(liste) {
  const ok = new Set(Object.keys(DROITS));
  return [...new Set((Array.isArray(liste) ? liste : []).filter((d) => ok.has(d)))].join(',');
}
async function listeUtilisateurs(c) {
  exiger(c, 'admin');
  const { results } = await q(c, 'SELECT id,email,nom,fonction,departement,droits,actif,doit_changer,(signature IS NOT NULL) AS a_signature,created_at FROM users ORDER BY nom').all();
  return json(results.map((u) => ({ ...u, droits: u.droits.split(',').filter(Boolean), actif: !!u.actif, doit_changer: !!u.doit_changer, a_signature: !!u.a_signature })));
}
async function creerUtilisateur(c) {
  exiger(c, 'admin');
  const b = await lireCorps(c);
  const email = str(b.email, 200).toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) err(400, 'Adresse email invalide');
  const nom = str(b.nom, 150);
  if (!nom) err(400, 'Indiquez le nom');
  const tmp = motDePasseTemporaire();
  try {
    await q(c, 'INSERT INTO users (email,nom,fonction,departement,droits,pwd,actif,doit_changer,created_at) VALUES (?,?,?,?,?,?,1,1,?)',
      email, nom, str(b.fonction, 100), str(b.departement, 100), droitsValides(b.droits), await hashPwd(tmp), nowIso()).run();
  } catch (e) {
    if (String(e).includes('UNIQUE')) err(409, 'Un compte existe déjà avec cet email');
    throw e;
  }
  await audit(c, 'utilisateur_cree', email, droitsValides(b.droits));
  return json({ ok: true, mot_de_passe_provisoire: tmp }, 201);
}
async function majUtilisateur(c, id) {
  exiger(c, 'admin');
  const b = await lireCorps(c);
  const u = await q(c, 'SELECT * FROM users WHERE id=?', id).first();
  if (!u) err(404, 'Utilisateur introuvable');
  const droits = b.droits !== undefined ? droitsValides(b.droits) : u.droits;
  const actif = b.actif !== undefined ? (b.actif ? 1 : 0) : u.actif;
  if (id === c.user.id && (!droits.split(',').includes('admin') || !actif)) err(400, 'Vous ne pouvez pas retirer vos propres droits d’administrateur');
  await q(c, 'UPDATE users SET nom=?, fonction=?, departement=?, droits=?, actif=? WHERE id=?',
    b.nom !== undefined ? str(b.nom, 150) || u.nom : u.nom, b.fonction !== undefined ? str(b.fonction, 100) : u.fonction,
    b.departement !== undefined ? str(b.departement, 100) : u.departement, droits, actif, id).run();
  if (!actif) await q(c, 'DELETE FROM sessions WHERE user_id=?', id).run();
  await audit(c, 'utilisateur_modifie', u.email, { droits, actif });
  return json({ ok: true });
}
async function reinitialiser(c, id) {
  exiger(c, 'admin');
  const b = await lireCorps(c);
  await confirmer(c, b.password);
  const u = await q(c, 'SELECT email FROM users WHERE id=?', id).first();
  if (!u) err(404, 'Utilisateur introuvable');
  const tmp = motDePasseTemporaire();
  await c.env.DB.batch([
    q(c, 'UPDATE users SET pwd=?, doit_changer=1 WHERE id=?', await hashPwd(tmp), id),
    q(c, 'DELETE FROM sessions WHERE user_id=?', id),
  ]);
  await audit(c, 'mot_de_passe_reinitialise', u.email);
  return json({ ok: true, mot_de_passe_provisoire: tmp });
}
async function signatureUtilisateur(c, id) {
  if (id !== c.user.id) exiger(c, 'admin');
  const b = await lireCorps(c);
  await confirmer(c, b.password);
  const img = b.image === null ? null : validerSignature(b.image);
  const u = await q(c, 'SELECT email FROM users WHERE id=?', id).first();
  if (!u) err(404, 'Utilisateur introuvable');
  await q(c, 'UPDATE users SET signature=? WHERE id=?', img, id).run();
  await audit(c, img ? 'signature_enregistree' : 'signature_retiree', u.email);
  return json({ ok: true });
}
async function journalApi(c) {
  exiger(c, 'admin', 'valider');
  const { results } = await q(c, 'SELECT j.at, j.action, j.cible, j.detail, j.ip, u.nom FROM journal j LEFT JOIN users u ON u.id=j.user_id ORDER BY j.id DESC LIMIT 300').all();
  return json(results);
}

// ---------- Vérification publique ----------
async function rechercheCode(c, brut) {
  const code = fmtCode(brut);
  if (!code) return null;
  const row = await q(c, 'SELECT id FROM documents WHERE code=?', code).first();
  if (!row) return null;
  const d = await chargerDoc(c, row.id);
  const recalc = await sha256(canon(contenuSigne(d)));
  return { ...d, integre: recalc === d.empreinte, nomType: TYPES[d.type]?.nom || d.type };
}
async function verifierApi(c) {
  const r = await rechercheCode(c, c.url.searchParams.get('code'));
  if (!r) return json({ trouve: false });
  return json({
    trouve: true, type: r.nomType, numero: r.numero, date: r.date, montant: r.montant, objet: r.objet, tiers: r.tiers,
    statut: r.statut, integre: r.integre, valide_at: r.valide_at,
    signataires: r.validations.filter((v) => v.decision === 'valide').map((v) => ({ nom: v.nom, fonction: v.fonction, at: v.at })),
  });
}
