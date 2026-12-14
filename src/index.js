// Plateforme G7M : API, vérification publique et impressions. Premier module : la caisse.
import qrcode from 'qrcode-generator';
import {
  sha256, rand, hashPwd, checkPwd, codeVerif, fmtCode, motDePasseTemporaire, canon, aujourdhui,
} from './lib.js';
import { pageVerification, pageDocument, pageBrouillard, pageAvances, pageMessage, pageFacture, pageBon } from './pages.js';
import { amorcer } from './amorce.js';
import {
  HttpErr, err, nowIso, json, html, str, entier, dateValide, lireCorps, q, params, solde, audit,
  a, lecteurCaisse, exiger, exigerLecture, exigerSaisie, saisie, compterEchecs, noterEchec, confirmer,
} from './core.js';
import { TYPES, COMPTES_SORTIE, COMPTES_ENTREE, DROITS, DROITS_ANCIENS, DEPARTEMENTS } from './config.js';
import {
  chargerDoc, contenuSigne, creerDocument, validerDocument, executerDocument, annulerDocument, brouillard, creerEntree,
  annulerMouvement, avances, listeDocuments,
} from './caisse.js';
import { synchroniser, planComptable, journalComptable, grandLivre, balance, csv } from './compta/ecritures.js';
import { tableauBord } from './compta/tableau.js';
import { routesTresorerie } from './compta/tresorerie.js';
import { routesVentes, chargerFacture, contenuFacture, MODES } from './compta/ventes.js';
import { routesFichiers } from './compta/fichiers.js';
import { routesFiscal } from './compta/fiscal.js';
import { routesImports } from './compta/imports.js';
import { routesSituation } from './compta/situation.js';
import { aiguillerPaie } from './paie.js';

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

function avecSecu(res) {
  const r = new Response(res.body, res);
  // Une réponse qui fixe déjà sa propre politique (pièces jointes en bac à sable) la garde.
  for (const [k, v] of Object.entries(SECU)) if (!r.headers.has(k)) r.headers.set(k, v);
  return r;
}

export default {
  async fetch(req, env) {
    // Applications de paie (Workers séparés) : aiguillées avant tout le reste, sans toucher à la base G7M.
    const paie = aiguillerPaie(req, env);
    if (paie) return paie;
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
let FAUX_HASH;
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
    if (p === '/api/moi' && m === 'GET') return json({ ...profil(c.user), config: { DROITS, DEPARTEMENTS, COMPTES_SORTIE, COMPTES_ENTREE, MODES, TYPES: Object.fromEntries(Object.entries(TYPES).map(([k, v]) => [k, { nom: v.nom, execution: !!v.execution }])) } });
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
    const mf = p.match(/^\/imprimer\/facture\/(\d+)$/);
    if (mf) {
      const f = await chargerFacture(c, +mf[1]);
      const sigs = {};
      for (const v of f.validations.filter((x) => x.decision === 'valide')) sigs[v.user_id] = await q(c, 'SELECT signature FROM users WHERE id=?', v.user_id).first('signature');
      return html(pageFacture(f, sigs, url.origin));
    }
    const mb = p.match(/^\/imprimer\/bon\/(\d+)$/);
    if (mb) {
      const m = await q(c, 'SELECT * FROM mouvements WHERE id=?', +mb[1]).first();
      if (!m) return html(pageMessage('Introuvable', 'Ce bon de caisse n’existe pas.'), 404);
      const auteur = await q(c, 'SELECT nom, signature FROM users WHERE id=?', m.created_by).first();
      const ctxBon = { etabli_par: auteur?.nom, sig_etabli: auteur?.signature, intitule: await q(c, 'SELECT intitule FROM comptes WHERE numero=?', m.compte).first('intitule'), validations: [] };
      let cible = null;
      if (m.doc_id) {
        const d = await q(c, 'SELECT id, numero, data FROM documents WHERE id=?', m.doc_id).first();
        if (d) { ctxBon.piece = d.numero; ctxBon.service = JSON.parse(d.data || '{}').service || ''; }
        ctxBon.validations = (await q(c, "SELECT v.nom, v.at, u.signature FROM validations v JOIN users u ON u.id=v.user_id WHERE v.doc_id=? AND v.decision='valide' ORDER BY v.at", m.doc_id).all()).results;
      } else if ((cible = await q(c, 'SELECT f.id, f.numero, f.reference, f.tour FROM reglements r JOIN factures_fournisseurs f ON f.id=r.facture_ff_id WHERE r.mouvement_id=?', m.id).first())) {
        ctxBon.piece = `Facture fournisseur ${cible.numero} (réf. ${cible.reference})`;
        ctxBon.validations = (await q(c, "SELECT a.nom, a.at, u.signature FROM approbations a JOIN users u ON u.id=a.user_id WHERE a.cible_type='FF' AND a.cible_id=? AND a.tour=? AND a.decision='valide' ORDER BY a.at", cible.id, cible.tour).all()).results;
      }
      return html(pageBon(m, ctxBon, url.origin));
    }
    if (p === '/imprimer/brouillard') return html(pageBrouillard(await brouillard(c), url.origin));
    if (p === '/imprimer/avances') return html(pageAvances(await avances(c), url.origin));
  }
  if (env.ASSETS) return env.ASSETS.fetch(req);
  return html(pageMessage('Introuvable', 'Cette page n’existe pas.'), 404);
}

async function routeApi(c, p, m) {
  let r;
  if (p === '/api/tableau' && m === 'GET') { exigerLecture(c); return json(await tableauBord(c)); }
  if (p === '/api/compta/plan' && m === 'GET') { exigerLecture(c); return json(await planComptable(c)); }
  if (p === '/api/compta/journal' && m === 'GET') { exigerLecture(c); return json(await journalComptable(c)); }
  if (p === '/api/compta/grand-livre' && m === 'GET') { exigerLecture(c); return json(await grandLivre(c)); }
  if (p === '/api/compta/balance' && m === 'GET') { exigerLecture(c); return json(await balance(c)); }
  if (p === '/api/compta/balance.csv' && m === 'GET') {
    exigerLecture(c);
    const b = await balance(c);
    await audit(c, 'export', 'balance', { du: b.du, au: b.au });
    return csv(`balance_${b.du}_${b.au}.csv`, ['Compte', 'Intitulé', 'Report', 'Débit', 'Crédit', 'Solde débiteur', 'Solde créditeur'],
      b.lignes.map((l) => [l.numero, l.intitule, l.report, l.debit, l.credit, l.solde_debiteur, l.solde_crediteur]));
  }
  if (p === '/api/compta/journal.csv' && m === 'GET') {
    exigerLecture(c);
    const j = await journalComptable(c);
    await audit(c, 'export', 'journal', { du: j.du, au: j.au, journal: j.journal });
    return csv(`ecritures_${j.du}_${j.au}.csv`, ['Journal', 'N° écriture', 'Date', 'Pièce', 'Compte', 'Intitulé du compte', 'Tiers', 'Libellé', 'Débit', 'Crédit'],
      j.ecritures.flatMap((e) => e.lignes.map((l) => [e.journal, e.numero, e.date, e.piece, l.compte, l.intitule || '', l.tiers, l.libelle, l.debit, l.credit])));
  }
  if (p === '/api/compta/grand-livre.csv' && m === 'GET') {
    exigerLecture(c);
    const g = await grandLivre(c);
    return csv(`grand-livre_${g.compte.numero}_${g.du}_${g.au}.csv`, ['Date', 'N° écriture', 'Journal', 'Pièce', 'Libellé', 'Tiers', 'Débit', 'Crédit', 'Solde'],
      [['', '', '', '', 'Report à nouveau', '', '', '', g.report], ...g.lignes.map((l) => [l.date, l.numero, l.journal, l.piece, l.libelle, l.tiers, l.debit, l.credit, l.solde])]);
  }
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
  if (p === '/api/sauvegarde' && m === 'GET') return sauvegarde(c);
  for (const module of [routesVentes, routesTresorerie, routesFichiers, routesFiscal, routesImports, routesSituation]) {
    const res = await module(c, p, m);
    if (res) return res;
  }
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
  // Facturation : numérotation (pour continuer la série papier de l'année), conditions, délai, date de reprise.
  if (b.facture_sequence_depart !== undefined) maj.push(['facture_sequence_depart', String(entier(b.facture_sequence_depart, 'Premier numéro de facture', { min: 1, max: 999999 }))]);
  if (b.facture_format !== undefined) {
    const f = str(b.facture_format, 40);
    if (!f.includes('{seq}')) err(400, 'Le format du numéro doit contenir {seq} (le numéro d’ordre)');
    if (/[{][^}]*[}]/.test(f.replace(/\{(seq|mm|aaaa|aa)\}/g, ''))) err(400, 'Repères autorisés dans le format : {seq}, {mm}, {aaaa}, {aa}');
    maj.push(['facture_format', f]);
  }
  if (b.facture_conditions !== undefined) maj.push(['facture_conditions', str(b.facture_conditions, 500)]);
  if (b.facture_delai !== undefined) maj.push(['facture_delai', String(entier(b.facture_delai, 'Délai de paiement', { max: 365 }))]);
  if (b.date_reprise !== undefined) maj.push(['date_reprise', dateValide(b.date_reprise, 'Date de reprise')]);
  if (maj.length) await c.env.DB.batch(maj.map(([k, v]) => q(c, 'INSERT INTO parametres (cle,valeur) VALUES (?,?) ON CONFLICT(cle) DO UPDATE SET valeur=excluded.valeur', k, v)));
  await audit(c, 'parametres', null, Object.fromEntries(maj));
  return json(await params(c));
}

// ---------- Utilisateurs ----------
function droitsValides(liste) {
  const ok = new Set(Object.keys(DROITS));
  return [...new Set((Array.isArray(liste) ? liste : []).map((d) => DROITS_ANCIENS[d] || d).filter((d) => ok.has(d)))].join(',');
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
  exiger(c, 'admin', 'valider', 'coordination');
  const sp = c.url.searchParams;
  const w = [], args = [];
  if (sp.get('du')) { w.push('j.at >= ?'); args.push(dateValide(sp.get('du'))); }
  if (sp.get('au')) { w.push('j.at < ?'); args.push(dateValide(sp.get('au')) + 'T99'); }
  if (sp.get('action')) { w.push('j.action = ?'); args.push(str(sp.get('action'), 60)); }
  const { results } = await q(c, `SELECT j.at, j.action, j.cible, j.detail, j.ip, u.nom FROM journal j LEFT JOIN users u ON u.id=j.user_id
    ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY j.id DESC LIMIT 2000`, ...args).all();
  return json(results);
}

// ---------- Sauvegarde complète (administrateur) ----------
// Toutes les tables, ligne par ligne, avec le nombre de lignes et une empreinte SHA-256 de chaque table pour vérifier la copie.
// Les sessions et tentatives de connexion sont exclues ; les fichiers joints seulement avec ?fichiers=1.
async function sauvegarde(c) {
  exiger(c, 'admin');
  const avecFichiers = c.url.searchParams.get('fichiers') === '1';
  const { results: tables } = await q(c, "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name").all();
  const sortie = { application: 'G7M ERP', cree_le: nowIso(), par: c.user.email, tables: {} };
  for (const { name } of tables) {
    if (['sessions', 'tentatives'].includes(name) || (name === 'fichier_blocs' && !avecFichiers)) continue;
    const lignes = [];
    for (let dernier = -1; ;) {
      const { results } = await q(c, `SELECT rowid AS _rowid, * FROM "${name}" WHERE rowid > ? ORDER BY rowid LIMIT 500`, dernier).all();
      for (const r of results) {
        for (const [k, v] of Object.entries(r)) if (v instanceof ArrayBuffer || ArrayBuffer.isView(v) || Array.isArray(v)) r[k] = { base64: btoa(String.fromCharCode(...new Uint8Array(v.buffer ? v.buffer : v))) };
        lignes.push(r);
      }
      if (results.length < 500) break;
      dernier = results[results.length - 1]._rowid;
    }
    sortie.tables[name] = { lignes: lignes.length, empreinte: await sha256(JSON.stringify(lignes)), donnees: lignes };
  }
  await audit(c, 'sauvegarde', null, Object.fromEntries(Object.entries(sortie.tables).map(([k, v]) => [k, v.lignes])));
  return new Response(JSON.stringify(sortie), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store',
    'content-disposition': `attachment; filename="g7m-sauvegarde-${nowIso().slice(0, 19).replace(/[:T]/g, '-')}.json"` } });
}

// ---------- Vérification publique ----------
async function rechercheCode(c, brut) {
  const code = fmtCode(brut);
  if (!code) return null;
  const row = await q(c, 'SELECT id FROM documents WHERE code=?', code).first();
  if (!row) {
    const fr = await q(c, 'SELECT id FROM factures WHERE code=?', code).first().catch(() => null);
    if (!fr) return null;
    const f = await chargerFacture(c, fr.id);
    const recalc = await sha256(canon(contenuFacture(f)));
    return {
      type: 'FAC', nomType: 'Facture', numero: f.numero, date: f.date_emission, montant: f.total_ttc, objet: f.objet, tiers: f.client, etabli_par: f.etabli_par,
      validations: f.validations, code: f.code, empreinte: f.empreinte, statut: f.statut === 'annulee' ? 'annule' : 'valide', valide_at: f.emise_at, integre: recalc === f.empreinte,
    };
  }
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
