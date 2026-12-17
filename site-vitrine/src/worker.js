// Site Groupe 7M Services : pages statiques (public/) + API (demandes, candidatures, offres, actualités, administration).
import { amorcer, prochaineRef } from './db.js';
import { json, erreur, jeton, maintenant, empreinte, verifier, limite, empreinteIp, controleFichier, cookie, ENTETES } from './lib.js';
import { FORMS, TYPES_DEMANDE, champsPlats } from '../shared/forms.mjs';
import { page, banniere, esc, ic, fil, filLd, formulaire, SOCIETE as S, svcUrl } from '../shared/ui.mjs';
import { SERVICES, FAMILLES } from '../content/services.mjs';
import { CATEGORIES_ARTICLES } from '../content/site.mjs';

export const STATUTS_DEMANDE = { nouvelle: 'Reçue', en_cours: 'En cours de traitement', devis_envoye: 'Proposition envoyée', acceptee: 'Acceptée', cloturee: 'Clôturée', sans_suite: 'Classée sans suite' };
export const STATUTS_CAND = { recue: 'Reçue', en_etude: 'En cours d\'étude', preselectionnee: 'Présélectionnée', entretien: 'Entretien prévu', retenue: 'Retenue', non_retenue: 'Non retenue', vivier: 'Conservée dans notre vivier' };
const SESSION = 'g7m_admin';
const COMPARATEUR = '/services/comparateur/'; // outil en ligne, pas une famille de prestations

// ---------- Visibilité des prestations ----------
let cacheVis = null, cacheT = 0;
async function visibles(env) {
  if (cacheVis && Date.now() - cacheT < 20000) return cacheVis;
  const { results } = await env.DB.prepare('SELECT slug, visible FROM prestations').all();
  const o = Object.fromEntries(results.map((r) => [r.slug, !!r.visible]));
  const svc = new Set(SERVICES.filter((s) => (s.slug in o ? o[s.slug] : s.statut === 'actif')).map((s) => s.slug));
  const fam = new Set(FAMILLES.filter((f) => SERVICES.some((s) => s.famille === f.slug && svc.has(s.slug))).map((f) => f.slug));
  cacheVis = { svc, fam }; cacheT = Date.now();
  return cacheVis;
}

// Sel des empreintes d'IP : secret SEL_IP s'il existe, sinon valeur aléatoire créée une fois et gardée en base (jamais dans le code).
let sel = null;
async function selIp(env) {
  if (env.SEL_IP) return env.SEL_IP;
  if (sel) return sel;
  await amorcer(env);
  await env.DB.prepare("INSERT OR IGNORE INTO reglages (cle,valeur) VALUES ('sel_ip',?)").bind(jeton()).run();
  sel = await env.DB.prepare("SELECT valeur FROM reglages WHERE cle='sel_ip'").first('valeur');
  return sel;
}

async function admin(req, env) {
  const t = cookie(req, SESSION);
  if (!t) return null;
  const r = await env.DB.prepare('SELECT email, expire FROM sessions WHERE token=?').bind(t).first();
  if (!r || r.expire < maintenant()) return null;
  return r.email;
}

// ---------- Point d'entrée ----------
export default {
  async scheduled(evt, env, ctx) { ctx.waitUntil(purger(env)); },
  async fetch(req, env, ctx) {
    let res = await router(req, env, ctx).catch((e) => { console.error(e); return erreur('Une erreur technique est survenue. Merci de réessayer ou de nous appeler.', 500); });
    if ((res.headers.get('content-type') || '').includes('text/html') && !new URL(req.url).pathname.startsWith('/admin')) res = await filtre(env, res);
    const h = new Headers(res.headers);
    for (const [k, v] of Object.entries(ENTETES)) if (!h.has(k)) h.set(k, v);
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
  },
};

async function router(req, env, ctx) {
  const url = new URL(req.url);
  const p = url.pathname;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const o = req.headers.get('origin');
    if (o && new URL(o).host !== url.host) return erreur('Origine refusée.', 403);
  }
  if (p.startsWith('/api/') || p.startsWith('/carrieres/offres') || p.startsWith('/actualites') || p === '/sitemap.xml' || p.startsWith('/services/') || p === '/') await amorcer(env);

  if (p.startsWith('/api/admin/')) return api_admin(req, env, url);
  if (p === '/api/demandes' && req.method === 'POST') return envoyer(req, env, 'demande');
  if (p === '/api/candidatures' && req.method === 'POST') return envoyer(req, env, 'candidature');
  if (p === '/api/suivi' && req.method === 'POST') return suivi(req, env);
  if (p === '/api/offres') return json({ ok: true, offres: await offresPubliees(env, Object.fromEntries(url.searchParams)) });
  if (p === '/api/articles') return json({ ok: true, articles: await articlesPublies(env, url.searchParams.get('cat'), +(url.searchParams.get('n') || 12)) });
  if (p === '/api/recherche') return recherche(env);
  if (p === '/api/tarifs') { const t = await tarifs(env); return json({ ok: true, ...(t.publie ? t : { publie: false }) }); }
  if (p === '/api/coordonnees') return json({ ok: true, ...(await coords(env)) });
  if (p === '/api/assistant') return assistant(req, env);
  if (p === '/sitemap.xml') return sitemap(env);
  if (p === '/robots.txt') return new Response(`User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\nSitemap: ${S.site}/sitemap.xml\n`, { headers: { 'content-type': 'text/plain' } });
  if (p === '/carrieres/offres' || p === '/carrieres/offres/') return pageOffres(env, url);
  let m = p.match(/^\/carrieres\/offres\/([a-z0-9-]+)\/?$/);
  if (m) return pageOffre(env, m[1]);
  if (p === '/actualites' || p === '/actualites/') return pageActualites(env, url);
  m = p.match(/^\/actualites\/([a-z0-9-]+)\/?$/);
  if (m) return pageArticle(env, m[1]);
  if (p.startsWith('/api/')) return erreur('Introuvable.', 404);
  if (p.startsWith('/admin')) {
    const r = await env.ASSETS.fetch(req);
    const h = new Headers(r.headers); h.set('x-robots-tag', 'noindex'); h.set('cache-control', 'no-store');
    return new Response(r.body, { status: r.status, headers: h });
  }
  return statique(req, env, url);
}

// Pages statiques : les prestations non publiées sont retirées des menus, listes et formulaires.
async function statique(req, env, url) {
  const p = url.pathname;
  let res = await env.ASSETS.fetch(req);
  if (res.status === 404) return introuvable(env);
  const type = res.headers.get('content-type') || '';
  if (!type.includes('text/html')) return res;
  await amorcer(env);
  const vis = await visibles(env);
  const m = p.match(/^\/services\/([a-z0-9-]+)\/(?:([a-z0-9-]+)\/)?$/);
  let apercu = false;
  if (m && p !== COMPARATEUR) {
    const cache = m[2] ? !vis.svc.has(m[2]) : !vis.fam.has(m[1]);
    if (cache) {
      if (!(await admin(req, env))) return introuvable(env);
      apercu = true;
    }
  }
  const estAdmin = apercu;
  let rw = new HTMLRewriter();
  if (estAdmin) rw = rw.on('main', { element(e) { e.prepend('<div class="apercu">Aperçu administrateur : cette prestation n\'est pas publiée. Publiez-la depuis l\'administration, rubrique Prestations.</div>', { html: true }); } });
  const h = new Headers(res.headers);
  h.set('cache-control', 'public, max-age=0, must-revalidate');
  if (estAdmin) h.set('x-robots-tag', 'noindex');
  return rw.transform(new Response(res.body, { status: res.status, headers: h }));
}
// Toute page HTML (statique, offres, actualités, 404) : les prestations non publiées sont retirées des menus et listes.
async function filtre(env, res) {
  try { await amorcer(env); } catch (e) { console.error(e); return res; }
  const vis = await visibles(env);
  const rx = await remplacements(env);
  if (rx) { const t = await res.text(); res = new Response(t.replace(rx.re, (m) => rx.map[m]), res); }
  return new HTMLRewriter()
    .on('[data-svc]', { element(e) { if (!vis.svc.has(e.getAttribute('data-svc'))) e.remove(); } })
    .on('[data-fam]', { element(e) { if (!vis.fam.has(e.getAttribute('data-fam'))) e.remove(); } })
    .transform(res);
}

// Purge quotidienne (déclencheur cron) : durées annoncées dans la page Confidentialité.
async function purger(env) {
  await amorcer(env);
  const deuxAns = new Date(Date.now() - 730 * 864e5).toISOString();
  const troisAns = new Date(Date.now() - 1095 * 864e5).toISOString();
  for (const [table, avant] of [['candidatures', deuxAns], ['demandes', troisAns]]) {
    const champ = table === 'candidatures' ? 'created_at' : 'updated_at';
    const { results } = await env.DB.prepare(`SELECT id, fichiers FROM ${table} WHERE ${champ} < ? LIMIT 200`).bind(avant).all();
    for (const r of results) {
      for (const f of JSON.parse(r.fichiers || '[]')) await env.FICHIERS.delete(f.cle);
      await env.DB.prepare(`DELETE FROM ${table} WHERE id=?`).bind(r.id).run();
    }
  }
  await env.DB.prepare('DELETE FROM sessions WHERE expire<?').bind(maintenant()).run();
  await env.DB.prepare('DELETE FROM limites WHERE fin<?').bind(Math.floor(Date.now() / 1000)).run();
}

// ---------- Coordonnées modifiables depuis l'administration ----------
// Les pages sont générées avec les coordonnées de content/site.mjs ; si la direction les modifie, le Worker les remplace à la volée.
const CHAMPS_COORD = ['tel1', 'tel2', 'whatsapp', 'email', 'adresse', 'quartier', 'maps'];
const DEF_COORD = Object.fromEntries(CHAMPS_COORD.map((k) => [k, S[k]]));
let cacheCoord = null, cacheCoordT = 0;
async function coords(env) {
  if (cacheCoord && Date.now() - cacheCoordT < 30000) return cacheCoord;
  await amorcer(env);
  const v = await env.DB.prepare("SELECT valeur FROM reglages WHERE cle='coordonnees'").first('valeur');
  cacheCoord = { ...DEF_COORD, ...(v ? JSON.parse(v) : {}) }; cacheCoordT = Date.now();
  return cacheCoord;
}
const telHref = (t) => '+' + String(t).replace(/\D/g, '');
async function remplacements(env) {
  const c = await coords(env);
  const paires = [
    ['wa.me/' + S.whatsapp, 'wa.me/' + c.whatsapp], [S.telHref, telHref(c.tel1)], [S.tel2Href, telHref(c.tel2)],
    [S.tel1, c.tel1], [S.tel2, c.tel2], [S.email, c.email], [S.adresse, c.adresse], [S.quartier, c.quartier], [S.maps, c.maps],
  ].filter(([a, b]) => a !== b);
  if (!paires.length) return null;
  const map = Object.fromEntries(paires.map(([a, b]) => [a, esc(b)]));
  const re = new RegExp(paires.map(([a]) => a).sort((x, y) => y.length - x.length).map((a) => a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
  return { re, map };
}
function controleCoord(b) {
  const e = {}, o = {};
  for (const k of CHAMPS_COORD) {
    const v = nettoie(b[k], 200);
    if (!v) { e[k] = 'Obligatoire.'; continue; }
    if (/[<>"]/.test(v)) { e[k] = 'Caractères < > " non autorisés.'; continue; }
    o[k] = v;
  }
  if (o.tel1 && !telOk(o.tel1)) e.tel1 = 'Numéro incomplet.';
  if (o.tel2 && !telOk(o.tel2)) e.tel2 = 'Numéro incomplet.';
  if (o.whatsapp && !/^\d{8,15}$/.test(o.whatsapp)) e.whatsapp = 'Chiffres uniquement, avec l\'indicatif pays (exemple : 242065667416).';
  if (o.email && !emailOk(o.email)) e.email = 'Adresse e-mail non valide.';
  if (o.maps && !/^https:\/\//.test(o.maps)) e.maps = 'Lien https:// attendu.';
  return { e, o };
}

// ---------- Grille tarifaire (facultative, publiée seulement si la direction l'active) ----------
async function tarifs(env) {
  await amorcer(env);
  const v = await env.DB.prepare("SELECT valeur FROM reglages WHERE cle='tarifs'").first('valeur');
  return v ? JSON.parse(v) : { publie: false, unite: 'jour', lignes: [], note: '' };
}

// ---------- Recherche globale : pages publiques (hors prestations masquées), offres et publications ----------
async function recherche(env) {
  const vis = await visibles(env);
  const r = await env.ASSETS.fetch(new Request('https://local/recherche.json'));
  const base = (await r.json()).filter((x) => (!x.svc || vis.svc.has(x.svc)) && (!x.fam || vis.fam.has(x.fam)));
  const offres = (await offresPubliees(env, {})).map((o) => ({ t: o.titre, u: `/carrieres/offres/${o.slug}/`, d: [o.metier, o.lieu, o.contrat].filter(Boolean).join(' · '), c: 'Offres d\'emploi', k: `${o.metier || ''} ${o.resume || ''}` }));
  const arts = (await articlesPublies(env, null, 50)).map((a) => ({ t: a.titre, u: `/actualites/${a.slug}/`, d: a.resume || '', c: 'Actualités' }));
  return new Response(JSON.stringify({ ok: true, items: [...base, ...offres, ...arts] }), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=60' } });
}

// ---------- Assistant : architecture prête, active seulement si un modèle d'IA est branché (liaison AI) et autorisé dans l'administration ----------
async function assistantActif(env) {
  if (!env.AI) return false;
  await amorcer(env);
  return (await env.DB.prepare("SELECT valeur FROM reglages WHERE cle='assistant_ia'").first('valeur')) === '1';
}
async function assistant(req, env) {
  const actif = await assistantActif(env);
  if (req.method === 'GET') return json({ ok: true, actif });
  if (!actif) return erreur('L\'assistant intelligent n\'est pas activé.', 503);
  const ip = await empreinteIp(req, await selIp(env));
  if (!(await limite(env, `ia:${ip}`, 20, 600))) return erreur('Trop de questions en peu de temps. Réessayez dans quelques minutes.', 429);
  const b = await req.json().catch(() => ({}));
  const q = nettoie(b.question, 500);
  if (q.length < 3) return erreur('Posez votre question en quelques mots.');
  const idx = await (await recherche(env)).json();
  const mots = q.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/\W+/).filter((m) => m.length > 2);
  const score = (x) => mots.reduce((n, m) => n + ((`${x.t} ${x.d} ${x.k || ''}`).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(m) ? 1 : 0), 0);
  const sources = idx.items.map((x) => [score(x), x]).filter(([n]) => n > 0).sort((a, b2) => b2[0] - a[0]).slice(0, 8).map(([, x]) => x);
  const c = await coords(env);
  const contexte = sources.map((x) => `- ${x.t} (${x.u}) : ${x.d}`).join('\n');
  const systeme = `Tu es l'assistant du site de ${S.nom}, à ${S.ville}. Réponds en français, en 4 phrases au plus, uniquement à partir des informations ci-dessous. N'invente jamais de tarif, de délai, de contrat, de référence client ni d'engagement. Si l'information manque, dis-le et oriente vers le formulaire adapté ou le ${c.tel1}. Termine par le lien de la page la plus utile.\nPages du site :\n${contexte}\nContact : ${c.tel1}, ${c.email}, ${c.adresse}.`;
  try {
    const r = await env.AI.run(env.ASSISTANT_MODELE || '@cf/meta/llama-3.1-8b-instruct', { messages: [{ role: 'system', content: systeme }, { role: 'user', content: q }], max_tokens: 300 });
    return json({ ok: true, reponse: String(r.response || '').trim(), sources: sources.slice(0, 4) });
  } catch (e) { console.error(e); return erreur('L\'assistant est momentanément indisponible.', 502); }
}

async function introuvable(env) {
  const r = await env.ASSETS.fetch(new Request('https://local/404.html'));
  return new Response(r.body, { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } });
}

// ---------- Envoi des formulaires ----------
const nettoie = (v, max = 4000) => String(v ?? '').replace(/\u0000/g, '').trim().slice(0, max);
const emailOk = (v) => /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(v);
const telOk = (v) => v.replace(/\D/g, '').length >= 8;

async function envoyer(req, env, quoi) {
  const ct = req.headers.get('content-type') || '';
  if (!ct.includes('multipart/form-data')) return erreur('Format de formulaire non pris en charge.');
  const len = +(req.headers.get('content-length') || 0);
  if (len > 21 * 1024 * 1024) return erreur('Les fichiers sont trop volumineux (20 Mo au total au maximum).', 413);
  const fd = await req.formData();
  if (nettoie(fd.get('site_web'))) return json({ ok: true, ref: '-' }); // robot : on ne garde rien
  const t0 = +fd.get('t0') || 0;
  if (t0 && Date.now() - t0 < 3000) return erreur('Envoi trop rapide. Merci de vérifier le formulaire puis de renvoyer.');
  const ip = await empreinteIp(req, await selIp(env));
  if (!(await limite(env, `envoi:${ip}`, 8, 600))) return erreur('Trop d\'envois en peu de temps. Merci de réessayer dans quelques minutes ou de nous appeler.', 429);

  const type = quoi === 'candidature' ? 'candidature' : nettoie(fd.get('type'), 30);
  if (!FORMS[type] || (quoi === 'demande' && type === 'candidature')) return erreur('Type de demande inconnu.');
  if (!fd.get('consentement')) return erreur('Merci d\'accepter le traitement de vos informations.', 400, { champ: 'consentement' });
  const donnees = {}, erreurs = {};
  for (const c of champsPlats(type)) {
    if (c.type === 'file') continue;
    const v = c.type === 'checks' ? fd.getAll(c.n).map((x) => nettoie(x, 120)).filter(Boolean).join(', ') : nettoie(fd.get(c.n), c.max || 4000);
    if (c.req && !v) { erreurs[c.n] = 'Ce champ est obligatoire.'; continue; }
    if (v && c.type === 'email' && !emailOk(v)) erreurs[c.n] = 'Adresse e-mail non valide.';
    if (v && c.type === 'tel' && !telOk(v)) erreurs[c.n] = 'Numéro de téléphone incomplet.';
    if (v && c.min && c.type === 'textarea' && v.length < c.min) erreurs[c.n] = `${c.min} caractères au minimum.`;
    if (v && c.type === 'number' && !(+v >= (c.min || 0) && +v <= c.max)) erreurs[c.n] = 'Nombre non valide.';
    if (v && (c.type === 'select' || c.type === 'radio') && c.o && !c.o.includes(v)) erreurs[c.n] = 'Choix non valide.';
    if (v) donnees[c.n] = v;
  }
  // Prestation d'origine (formulaires spécialisés affichés sur une fiche de service)
  const prest = nettoie(fd.get('prestation'), 200);
  if (prest && !donnees.service && SERVICES.some((x) => x.titre === prest)) donnees.service = prest;
  // Fichiers
  const fichiers = [];
  const cv = quoi === 'candidature' ? await controleFichier(fd.get('cv')) : null;
  if (quoi === 'candidature') { if (!cv) erreurs.cv = 'Merci de joindre votre CV.'; else if (cv.erreur) erreurs.cv = cv.erreur; else fichiers.push({ ...cv, role: 'CV' }); }
  const autres = fd.getAll('fichiers').filter((f) => f && typeof f !== 'string' && f.size);
  if (autres.length > 3) erreurs.fichiers = '3 fichiers au plus.';
  else for (const f of autres) { const r = await controleFichier(f); if (r?.erreur) { erreurs.fichiers = r.erreur; break; } if (r) fichiers.push({ ...r, role: 'Document' }); }
  if (Object.keys(erreurs).length) return erreur('Merci de corriger les champs signalés.', 400, { erreurs });

  const now = maintenant();
  const ref = await prochaineRef(env, quoi === 'candidature' ? 'CAND' : 'DEM');
  const stockes = [];
  for (const [i, f] of fichiers.entries()) {
    const cle = `${ref}/${i + 1}-${f.nom}`;
    await env.FICHIERS.put(cle, await f.f.arrayBuffer(), { metadata: { nom: f.nom, type: f.type, taille: f.taille, role: f.role } });
    stockes.push({ cle, nom: f.nom, type: f.type, taille: f.taille, role: f.role });
  }
  const hist = JSON.stringify([{ date: now, statut: quoi === 'candidature' ? 'recue' : 'nouvelle' }]);
  if (quoi === 'candidature') {
    let offreId = null;
    const os = nettoie(fd.get('offre'), 120);
    if (os) offreId = await env.DB.prepare("SELECT id FROM offres WHERE slug=? AND statut='publiee'").bind(os).first('id');
    const mode = offreId ? 'offre' : (nettoie(fd.get('mode'), 20) === 'cv' ? 'cv' : 'spontanee');
    await env.DB.prepare('INSERT INTO candidatures (ref,offre_id,mode,nom,prenom,email,tel,metier,donnees,fichiers,historique,ip,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .bind(ref, offreId, mode, donnees.nom, donnees.prenom, (donnees.email || '').toLowerCase(), donnees.tel, donnees.metier, JSON.stringify(donnees), JSON.stringify(stockes), hist, ip, now, now).run();
  } else {
    await env.DB.prepare('INSERT INTO demandes (ref,type,societe,nom,email,tel,service,donnees,fichiers,historique,ip,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .bind(ref, type, donnees.societe || null, donnees.nom, (donnees.email || '').toLowerCase() || null, donnees.tel, donnees.service || null, JSON.stringify(donnees), JSON.stringify(stockes), hist, ip, now, now).run();
  }
  return json({ ok: true, ref });
}

async function suivi(req, env) {
  const ip = await empreinteIp(req, await selIp(env));
  if (!(await limite(env, `suivi:${ip}`, 15, 600))) return erreur('Trop de tentatives. Réessayez dans quelques minutes.', 429);
  const b = await req.json().catch(() => ({}));
  const ref = nettoie(b.ref, 40).toUpperCase();
  const id = nettoie(b.id, 160).toLowerCase();
  if (!ref || !id) return erreur('Indiquez la référence et votre e-mail ou téléphone.');
  const cand = ref.startsWith('CAND-');
  const r = await env.DB.prepare(`SELECT * FROM ${cand ? 'candidatures' : 'demandes'} WHERE ref=?`).bind(ref).first();
  const chiffres = (s) => String(s || '').replace(/\D/g, '').slice(-8);
  const correspond = r && ((r.email && r.email === id) || (chiffres(id).length >= 8 && chiffres(r.tel) === chiffres(id)));
  if (!correspond) return erreur('Aucune demande ne correspond à ces informations. Vérifiez la référence et l\'e-mail ou le téléphone indiqué lors de l\'envoi.', 404);
  const L = cand ? STATUTS_CAND : STATUTS_DEMANDE;
  let offre = null;
  if (cand && r.offre_id) offre = await env.DB.prepare('SELECT titre FROM offres WHERE id=?').bind(r.offre_id).first('titre');
  return json({ ok: true, ref: r.ref, objet: cand ? (offre ? `Candidature : ${offre}` : 'Candidature spontanée') : `Demande : ${TYPES_DEMANDE[r.type] || r.type}`, statut: L[r.statut] || r.statut, envoye: r.created_at, historique: JSON.parse(r.historique).map((h) => ({ date: h.date, statut: L[h.statut] || h.statut })) });
}

// ---------- Offres d'emploi ----------
async function offresPubliees(env, f = {}) {
  const auj = new Date().toISOString().slice(0, 10);
  const { results } = await env.DB.prepare("SELECT * FROM offres WHERE statut='publiee' AND (date_limite IS NULL OR date_limite='' OR date_limite>=?) ORDER BY publiee_le DESC").bind(auj).all();
  const q = (f.q || '').toLowerCase();
  return results.filter((o) => (!q || `${o.titre} ${o.metier} ${o.resume} ${o.lieu}`.toLowerCase().includes(q)) && (!f.metier || o.metier === f.metier) && (!f.contrat || o.contrat === f.contrat) && (!f.env || o.environnement === f.env) && (!f.lieu || o.lieu === f.lieu) && (!f.secteur || o.secteur === f.secteur) && (!f.experience || o.experience === f.experience) && (!f.etudes || o.etudes === f.etudes))
    .slice(0, Math.min(+f.n || 100, 100)).map((o) => ({ slug: o.slug, titre: o.titre, metier: o.metier, lieu: o.lieu, contrat: o.contrat, environnement: o.environnement, nb_postes: o.nb_postes, resume: o.resume, date_limite: o.date_limite, publiee_le: o.publiee_le, secteur: o.secteur, experience: o.experience, etudes: o.etudes }));
}
const lignes = (t) => String(t || '').split('\n').map((x) => x.replace(/^[-•]\s*/, '').trim()).filter(Boolean);
const dateFr = (d) => d ? new Date(d.length === 10 ? d + 'T12:00:00Z' : d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Brazzaville' }) : '';
const html = (s, status = 200) => new Response(s, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=0, must-revalidate' } });
const carteOffre = (o, cache) => `<article class="job"${cache ? ' hidden' : ''} data-slug="${esc(o.slug)}" data-metier="${esc(o.metier || '')}" data-lieu="${esc(o.lieu || '')}" data-env="${esc(o.environnement || '')}" data-contrat="${esc(o.contrat || '')}" data-secteur="${esc(o.secteur || '')}" data-experience="${esc(o.experience || '')}" data-etudes="${esc(o.etudes || '')}" data-pub="${esc((o.publiee_le || '').slice(0, 10))}" data-dl="${esc(o.date_limite || '')}"><div><h3><a href="/carrieres/offres/${esc(o.slug)}/">${esc(o.titre)}</a></h3><p class="job-m">${[o.metier, o.lieu, o.environnement, o.contrat, o.experience].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join('')}</p>${o.resume ? `<p>${esc(o.resume)}</p>` : ''}</div><div class="job-r">${o.date_limite ? `<small>Jusqu'au ${esc(dateFr(o.date_limite))}</small>` : ''}<a class="btn b1 sm" href="/carrieres/offres/${esc(o.slug)}/">Voir l'offre</a></div></article>`;

async function pageOffres(env, url) {
  const f = Object.fromEntries(url.searchParams);
  const toutes = await offresPubliees(env, {});
  const offres = await offresPubliees(env, f);
  const uniq = (k) => [...new Set(toutes.map((o) => o[k]).filter(Boolean))].sort();
  const sel = (n, l, arr) => `<div class="f"><label for="of-${n}">${l}</label><select id="of-${n}" name="${n}"><option value="">Tous</option>${arr.map((x) => `<option${f[n] === x ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></div>`;
  const items = [['Carrières', '/carrieres/'], ['Nos offres d\'emploi', '/carrieres/offres/']];
  const gardees = new Set(offres.map((o) => o.slug));
  const vide = `<div class="empty"${offres.length ? ' hidden' : ''}>${ic('search')}<h3>${toutes.length ? 'Aucune offre ne correspond à ces critères' : 'Aucune offre ouverte en ce moment'}</h3><p>${toutes.length ? 'Modifiez vos critères ou ' : 'De nouvelles offres sont publiées régulièrement. En attendant, '}déposez votre CV : nous vous contacterons dès qu'une mission correspond à votre profil.</p><div class="row center"><a class="btn b1" href="/carrieres/deposer-cv/">Déposer mon CV</a><a class="btn b2d" href="/carrieres/candidature-spontanee/">Candidature spontanée</a></div></div>`;
  const liste = toutes.map((o) => carteOffre(o, !gardees.has(o.slug))).join('') + vide;
  const corps = banniere({ items, surtitre: 'Carrières', titre: 'Nos offres d\'emploi', intro: 'Les postes ouverts chez Groupe 7M Services, à Pointe-Noire, onshore et offshore. Postulez en ligne en quelques minutes.', motif: 'search' }) +
    `<section class="s"><div class="w"><form class="jf" method="get" action="/carrieres/offres/" role="search"><div class="f grow"><label for="of-q">Mot-clé</label><input id="of-q" name="q" type="search" value="${esc(f.q || '')}" placeholder="Métier, lieu…"></div>${sel('metier', 'Métier', uniq('metier'))}${sel('secteur', 'Secteur', uniq('secteur'))}${sel('lieu', 'Localisation', uniq('lieu'))}${sel('contrat', 'Contrat', uniq('contrat'))}${sel('experience', 'Expérience', uniq('experience'))}${sel('etudes', 'Études', uniq('etudes'))}${sel('env', 'Environnement', uniq('environnement'))}<button class="btn b1" type="submit">${ic('filter')} Filtrer</button></form><p class="cat-n" aria-live="polite">${offres.length} offre${offres.length > 1 ? 's' : ''}</p><div class="jobs" data-offres>${liste}</div></div></section>` +
    `<section class="s alt"><div class="w g3"><a class="cd lnk" href="/carrieres/nos-metiers/"><div class="cd-i">${ic('hard')}</div><h3>Nos métiers</h3><p>Les profils que nous recrutons régulièrement.</p></a><a class="cd lnk" href="/carrieres/processus-de-recrutement/"><div class="cd-i">${ic('check')}</div><h3>Processus de recrutement</h3><p>Les étapes, de la candidature à l'intégration.</p></a><a class="cd lnk" href="/carrieres/suivi/"><div class="cd-i">${ic('eye')}</div><h3>Suivre ma candidature</h3><p>Avec votre numéro de référence.</p></a></div></section>`;
  return html(page({ chemin: '/carrieres/offres/', titre: 'Offres d\'emploi à Pointe-Noire : électricien, pipefitter, chaudronnier…', desc: 'Offres d\'emploi de Groupe 7M Services à Pointe-Noire, onshore et offshore. Recherche par métier, environnement et contrat, candidature en ligne avec CV.', actif: '/carrieres/', corps, ld: [filLd(items)] }));
}

async function pageOffre(env, slug) {
  const o = await env.DB.prepare("SELECT * FROM offres WHERE slug=? AND statut IN ('publiee','pourvue')").bind(slug).first();
  if (!o) return introuvable(env);
  const auj = new Date().toISOString().slice(0, 10);
  const ouverte = o.statut === 'publiee' && (!o.date_limite || o.date_limite >= auj);
  const chemin = `/carrieres/offres/${o.slug}/`;
  const items = [['Carrières', '/carrieres/'], ['Nos offres d\'emploi', '/carrieres/offres/'], [o.titre, chemin]];
  const bloc = (t, arr) => arr.length ? `<section class="blk"><h2>${t}</h2><ul class="ck">${arr.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></section>` : '';
  const facts = [['Métier', o.metier], ['Secteur', o.secteur], ['Lieu', o.lieu], ['Environnement', o.environnement], ['Contrat', o.contrat], ['Expérience', o.experience], ['Études', o.etudes], ['Postes', o.nb_postes], ['Publiée le', dateFr(o.publiee_le)], ['Candidatures jusqu\'au', dateFr(o.date_limite)]].filter(([, v]) => v);
  const corps = banniere({ items, surtitre: 'Offre d\'emploi', titre: o.titre, intro: o.resume || '', motif: 'hard', actions: ouverte ? `<a class="btn b1" href="#postuler">Postuler ${ic('arrow')}</a>` : '' }) +
    `<div class="svc-l w" data-offre-page="${esc(o.slug)}" data-metier="${esc(o.metier || '')}" data-secteur="${esc(o.secteur || '')}"><aside class="toc"><div class="facts"><h3>En bref</h3><dl>${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div></aside><div class="svc-c">
${o.description ? `<section class="blk prose"><h2>Le poste</h2>${lignes(o.description).map((x) => `<p>${esc(x)}</p>`).join('')}</section>` : ''}${bloc('Missions', lignes(o.missions))}${bloc('Profil recherché', lignes(o.profil))}${bloc('Conditions', lignes(o.conditions))}
<section id="postuler" class="blk form-blk">${ouverte ? `<h2>Postuler à cette offre</h2><p class="muted">Votre candidature est enregistrée immédiatement avec un numéro de référence pour la suivre.</p>${formulaire('candidature', { offre: o.slug, metier: o.metier, mode: 'offre' })}` : `<div class="note">${ic('clock')}<p>Cette offre n'accepte plus de candidatures. Consultez nos autres offres ou déposez votre CV.</p><a class="btn b1" href="/carrieres/offres/">Voir les offres</a></div>`}</section><section class="blk" data-similaires hidden><h2>Offres similaires</h2><div class="jobs mini"></div></section></div></div>`;
  const ld = { '@context': 'https://schema.org', '@type': 'JobPosting', title: o.titre, description: [o.description, o.missions, o.profil, o.conditions].filter(Boolean).join('\n'), datePosted: (o.publiee_le || o.created_at).slice(0, 10), validThrough: o.date_limite || undefined, employmentType: o.contrat === 'CDI' ? 'FULL_TIME' : o.contrat === 'CDD' ? 'TEMPORARY' : 'CONTRACTOR', hiringOrganization: { '@type': 'Organization', name: S.nom, sameAs: S.site, logo: S.site + '/assets/logo.png' }, jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: o.lieu || S.ville, addressCountry: 'CG' } }, totalJobOpenings: o.nb_postes || 1 };
  return html(page({ chemin, titre: `${o.titre}, offre d'emploi à ${o.lieu || 'Pointe-Noire'}`, desc: (o.resume || `Offre d'emploi ${o.titre} chez ${S.nom}.`).slice(0, 300), actif: '/carrieres/', corps, ld: [filLd(items), ...(ouverte ? [ld] : [])], noindex: !ouverte }));
}

// ---------- Actualités ----------
async function articlesPublies(env, cat, n = 12, page = 1) {
  const auj = new Date().toISOString().slice(0, 10);
  const q = cat && CATEGORIES_ARTICLES[cat] ? "AND cat=?" : '';
  const st = env.DB.prepare(`SELECT slug,cat,titre,resume,date FROM articles WHERE statut='publie' AND date<=? ${q} ORDER BY date DESC, id DESC LIMIT ? OFFSET ?`);
  const { results } = await (q ? st.bind(auj, cat, Math.min(n, 50), (page - 1) * n) : st.bind(auj, Math.min(n, 50), (page - 1) * n)).all();
  return results.map((a) => ({ ...a, categorie: CATEGORIES_ARTICLES[a.cat] }));
}
const carteArticle = (a) => `<article class="art"><span class="pill">${esc(CATEGORIES_ARTICLES[a.cat] || '')}</span><h3><a href="/actualites/${esc(a.slug)}/">${esc(a.titre)}</a></h3><p>${esc(a.resume || '')}</p><time datetime="${esc(a.date)}">${esc(dateFr(a.date))}</time></article>`;
function rendu(corps) {
  return String(corps).split(/\n{2,}/).map((b) => {
    const t = b.trim();
    if (t.startsWith('## ')) return `<h2>${esc(t.slice(3))}</h2>`;
    if (/^- /m.test(t) && t.split('\n').every((l) => l.startsWith('- '))) return `<ul class="ck">${t.split('\n').map((l) => `<li>${esc(l.slice(2))}</li>`).join('')}</ul>`;
    if (t.includes('\n') && t.split('\n')[0].startsWith('## ')) { const [h, ...r] = t.split('\n'); return `<h2>${esc(h.slice(3))}</h2><p>${esc(r.join(' '))}</p>`; }
    return t ? `<p>${esc(t).replace(/\n/g, '<br>')}</p>` : '';
  }).join('');
}
async function pageActualites(env, url) {
  const cat = url.searchParams.get('cat');
  const pg = Math.max(1, +(url.searchParams.get('page') || 1));
  const arts = await articlesPublies(env, cat, 12, pg);
  const items = [['Actualités', '/actualites/']];
  const titre = CATEGORIES_ARTICLES[cat] || 'Actualités et ressources';
  const chips = `<div class="cat-filt"><a class="chip${!cat ? ' on' : ''}" href="/actualites/">Toutes</a>${Object.entries(CATEGORIES_ARTICLES).map(([k, v]) => `<a class="chip${cat === k ? ' on' : ''}" href="/actualites/?cat=${k}">${esc(v)}</a>`).join('')}</div>`;
  const nav = `<div class="pager">${pg > 1 ? `<a class="btn b2d sm" href="?${cat ? `cat=${cat}&` : ''}page=${pg - 1}">Plus récentes</a>` : ''}${arts.length === 12 ? `<a class="btn b2d sm" href="?${cat ? `cat=${cat}&` : ''}page=${pg + 1}">Plus anciennes</a>` : ''}</div>`;
  const corps = banniere({ items, surtitre: 'Actualités', titre, intro: 'Les actualités de Groupe 7M Services, et nos conseils pour les entreprises et les candidats.', motif: 'doc' }) +
    `<section class="s"><div class="w">${chips}<div class="g3 arts">${arts.length ? arts.map(carteArticle).join('') : '<p class="muted">Aucune publication dans cette rubrique pour le moment.</p>'}</div>${nav}</div></section>`;
  return html(page({ chemin: '/actualites/' + (cat ? `?cat=${cat}` : ''), titre: `${titre}`, desc: 'Actualités de Groupe 7M Services, actualités RH et emploi, conseils aux entreprises et aux candidats à Pointe-Noire.', actif: '/actualites/', corps, ld: [filLd(items)], noindex: pg > 1 }));
}
async function pageArticle(env, slug) {
  const a = await env.DB.prepare("SELECT * FROM articles WHERE slug=? AND statut='publie'").bind(slug).first();
  if (!a) return introuvable(env);
  const chemin = `/actualites/${a.slug}/`;
  const items = [['Actualités', '/actualites/'], [a.titre, chemin]];
  const autres = (await articlesPublies(env, a.cat, 4)).filter((x) => x.slug !== a.slug).slice(0, 3);
  const corps = banniere({ items, surtitre: CATEGORIES_ARTICLES[a.cat], titre: a.titre, intro: a.resume || '', motif: 'doc' }) +
    `<section class="s"><div class="w"><article class="prose narrow art-c"><p class="muted"><time datetime="${esc(a.date)}">Publié le ${esc(dateFr(a.date))}</time></p>${rendu(a.corps)}</article>${autres.length ? `<div class="more"><h2>À lire aussi</h2><div class="g3">${autres.map(carteArticle).join('')}</div></div>` : ''}</div></section>`;
  const ld = { '@context': 'https://schema.org', '@type': 'Article', headline: a.titre, description: a.resume, datePublished: a.date, dateModified: a.updated_at, author: { '@type': 'Organization', name: S.nom }, publisher: { '@id': S.site + '/#org' }, mainEntityOfPage: S.site + chemin, image: S.site + '/assets/og.png' };
  return html(page({ chemin, titre: a.titre, desc: (a.resume || a.titre).slice(0, 300), actif: '/actualites/', corps, ld: [filLd(items), ld], ogType: 'article' }));
}

async function sitemap(env) {
  const vis = await visibles(env);
  const statiques = JSON.parse(await (await env.ASSETS.fetch(new Request('https://local/pages.json'))).text());
  const urls = statiques.filter((p) => {
    if (p.includes('/suivi/') || p === '/hors-ligne/') return false;
    const m = p.match(/^\/services\/([a-z0-9-]+)\/(?:([a-z0-9-]+)\/)?$/);
    return !m || p === COMPARATEUR || (m[2] ? vis.svc.has(m[2]) : vis.fam.has(m[1]));
  });
  urls.push('/carrieres/offres/', '/actualites/');
  const { results: o } = await env.DB.prepare("SELECT slug, updated_at FROM offres WHERE statut='publiee'").all();
  const { results: a } = await env.DB.prepare("SELECT slug, updated_at FROM articles WHERE statut='publie'").all();
  const x = (p, d) => `<url><loc>${S.site}${p}</loc>${d ? `<lastmod>${d.slice(0, 10)}</lastmod>` : ''}</url>`;
  const body = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((p) => x(p)).join('')}${o.map((r) => x(`/carrieres/offres/${r.slug}/`, r.updated_at)).join('')}${a.map((r) => x(`/actualites/${r.slug}/`, r.updated_at)).join('')}</urlset>`;
  return new Response(body, { headers: { 'content-type': 'application/xml; charset=utf-8' } });
}

// ---------- Administration ----------
const slugifier = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'element';
async function slugLibre(env, table, base, id) {
  let s = base, i = 2;
  while (await env.DB.prepare(`SELECT 1 FROM ${table} WHERE slug=? AND id<>?`).bind(s, id || 0).first()) s = `${base}-${i++}`;
  return s;
}

async function api_admin(req, env, url) {
  const p = url.pathname.slice('/api/admin'.length);
  const M = req.method;
  if (p === '/login' && M === 'POST') {
    const ip = await empreinteIp(req, await selIp(env));
    if (!(await limite(env, `login:${ip}`, 10, 900))) return erreur('Trop de tentatives. Réessayez dans 15 minutes.', 429);
    const b = await req.json().catch(() => ({}));
    const u = await env.DB.prepare('SELECT * FROM admins WHERE email=?').bind(String(b.email || '').toLowerCase().trim()).first();
    if (!u || !(await verifier(String(b.motdepasse || ''), u.pwd))) return erreur('E-mail ou mot de passe incorrect.', 401);
    const t = jeton();
    const exp = new Date(Date.now() + 12 * 3600e3).toISOString();
    await env.DB.prepare('INSERT INTO sessions (token,email,expire) VALUES (?,?,?)').bind(t, u.email, exp).run();
    await env.DB.prepare('DELETE FROM sessions WHERE expire<?').bind(maintenant()).run();
    return json({ ok: true, email: u.email }, 200, { 'set-cookie': `${SESSION}=${t}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=43200` });
  }
  const moi = await admin(req, env);
  if (!moi) return erreur('Connexion requise.', 401);
  if (p === '/logout' && M === 'POST') {
    await env.DB.prepare('DELETE FROM sessions WHERE token=?').bind(cookie(req, SESSION)).run();
    return json({ ok: true }, 200, { 'set-cookie': `${SESSION}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0` });
  }
  if (p === '/me') return json({ ok: true, email: moi, statutsDemande: STATUTS_DEMANDE, statutsCand: STATUTS_CAND, types: TYPES_DEMANDE, categories: CATEGORIES_ARTICLES });
  if (p === '/motdepasse' && M === 'POST') {
    const b = await req.json().catch(() => ({}));
    const u = await env.DB.prepare('SELECT pwd FROM admins WHERE email=?').bind(moi).first();
    if (!(await verifier(String(b.actuel || ''), u.pwd))) return erreur('Mot de passe actuel incorrect.');
    if (String(b.nouveau || '').length < 10) return erreur('Le nouveau mot de passe doit faire au moins 10 caractères.');
    await env.DB.prepare('UPDATE admins SET pwd=? WHERE email=?').bind(await empreinte(b.nouveau), moi).run();
    return json({ ok: true });
  }
  if (p === '/stats') {
    const c = async (sql) => (await env.DB.prepare(sql).first('n')) || 0;
    return json({ ok: true, demandesNouvelles: await c("SELECT COUNT(*) n FROM demandes WHERE statut='nouvelle'"), demandes: await c('SELECT COUNT(*) n FROM demandes'), candNouvelles: await c("SELECT COUNT(*) n FROM candidatures WHERE statut='recue'"), candidatures: await c('SELECT COUNT(*) n FROM candidatures'), offres: await c("SELECT COUNT(*) n FROM offres WHERE statut='publiee'"), articles: await c("SELECT COUNT(*) n FROM articles WHERE statut='publie'") });
  }
  if (p === '/fichier') {
    const k = url.searchParams.get('k') || '';
    const r = await env.FICHIERS.getWithMetadata(k, 'arrayBuffer');
    if (!r.value) return erreur('Fichier introuvable.', 404);
    const nom = (r.metadata?.nom || 'fichier').replace(/["\\]/g, '');
    return new Response(r.value, { headers: { 'content-type': r.metadata?.type || 'application/octet-stream', 'content-disposition': `attachment; filename="${nom}"; filename*=UTF-8''${encodeURIComponent(nom)}`, 'cache-control': 'no-store' } });
  }
  // Demandes et candidatures
  for (const [seg, table, L] of [['demandes', 'demandes', STATUTS_DEMANDE], ['candidatures', 'candidatures', STATUTS_CAND]]) {
    if (p === `/${seg}` && M === 'GET') {
      const st = url.searchParams.get('statut'), q = (url.searchParams.get('q') || '').toLowerCase(), ty = url.searchParams.get('type');
      const { results } = await env.DB.prepare(`SELECT * FROM ${table} ORDER BY id DESC LIMIT 1000`).all();
      const rows = results.filter((r) => (!st || r.statut === st) && (!ty || r.type === ty || r.mode === ty) && (!q || JSON.stringify([r.ref, r.nom, r.prenom, r.societe, r.email, r.tel, r.service, r.metier]).toLowerCase().includes(q)));
      let offres = {};
      if (table === 'candidatures') { const { results: o } = await env.DB.prepare('SELECT id,titre FROM offres').all(); offres = Object.fromEntries(o.map((x) => [x.id, x.titre])); }
      return json({ ok: true, items: rows.map((r) => ({ ...r, donnees: JSON.parse(r.donnees), fichiers: JSON.parse(r.fichiers), historique: JSON.parse(r.historique), offre: offres[r.offre_id] || null, ip: undefined })) });
    }
    const mm = p.match(new RegExp(`^/${seg}/(\\d+)$`));
    if (mm && M === 'PATCH') {
      const b = await req.json().catch(() => ({}));
      const r = await env.DB.prepare(`SELECT * FROM ${table} WHERE id=?`).bind(+mm[1]).first();
      if (!r) return erreur('Introuvable.', 404);
      const hist = JSON.parse(r.historique);
      let statut = r.statut;
      if (b.statut && b.statut !== r.statut) { if (!L[b.statut]) return erreur('Statut inconnu.'); statut = b.statut; hist.push({ date: maintenant(), statut, par: moi }); }
      const notes = typeof b.notes === 'string' ? b.notes.slice(0, 8000) : r.notes;
      await env.DB.prepare(`UPDATE ${table} SET statut=?, notes=?, historique=?, updated_at=? WHERE id=?`).bind(statut, notes, JSON.stringify(hist), maintenant(), r.id).run();
      return json({ ok: true });
    }
    if (mm && M === 'DELETE') {
      const r = await env.DB.prepare(`SELECT fichiers FROM ${table} WHERE id=?`).bind(+mm[1]).first();
      if (!r) return erreur('Introuvable.', 404);
      for (const f of JSON.parse(r.fichiers)) await env.FICHIERS.delete(f.cle);
      await env.DB.prepare(`DELETE FROM ${table} WHERE id=?`).bind(+mm[1]).run();
      return json({ ok: true });
    }
  }
  // Offres
  if (p === '/offres' && M === 'GET') {
    const { results } = await env.DB.prepare('SELECT o.*, (SELECT COUNT(*) FROM candidatures c WHERE c.offre_id=o.id) nb_cand FROM offres o ORDER BY id DESC').all();
    return json({ ok: true, items: results });
  }
  if ((p === '/offres' && M === 'POST') || (/^\/offres\/\d+$/.test(p) && M === 'PUT')) {
    const id = +(p.split('/')[2] || 0);
    const b = await req.json().catch(() => ({}));
    const v = (k, n = 4000) => nettoie(b[k], n) || null;
    if (!v('titre', 160)) return erreur('Le titre est obligatoire.');
    const statut = ['brouillon', 'publiee', 'pourvue', 'archivee'].includes(b.statut) ? b.statut : 'brouillon';
    const now = maintenant();
    const ancien = id ? await env.DB.prepare('SELECT * FROM offres WHERE id=?').bind(id).first() : null;
    if (id && !ancien) return erreur('Introuvable.', 404);
    const slug = ancien?.slug || await slugLibre(env, 'offres', slugifier(v('titre', 160)), 0);
    const publiee = statut === 'publiee' ? (ancien?.publiee_le || now) : ancien?.publiee_le || null;
    const vals = [v('titre', 160), v('metier', 120), v('lieu', 120), v('contrat', 60), v('environnement', 60), b.nb_postes ? Math.max(1, Math.min(999, +b.nb_postes || 1)) : null, v('resume', 400), v('description'), v('missions'), v('profil'), v('conditions'), /^\d{4}-\d{2}-\d{2}$/.test(b.date_limite || '') ? b.date_limite : null, statut, publiee, v('secteur', 80), v('experience', 60), v('etudes', 60), now];
    if (id) await env.DB.prepare('UPDATE offres SET titre=?,metier=?,lieu=?,contrat=?,environnement=?,nb_postes=?,resume=?,description=?,missions=?,profil=?,conditions=?,date_limite=?,statut=?,publiee_le=?,secteur=?,experience=?,etudes=?,updated_at=? WHERE id=?').bind(...vals, id).run();
    else await env.DB.prepare('INSERT INTO offres (titre,metier,lieu,contrat,environnement,nb_postes,resume,description,missions,profil,conditions,date_limite,statut,publiee_le,secteur,experience,etudes,updated_at,slug,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(...vals, slug, now).run();
    return json({ ok: true, slug });
  }
  if (/^\/offres\/\d+$/.test(p) && M === 'DELETE') {
    await env.DB.prepare('DELETE FROM offres WHERE id=?').bind(+p.split('/')[2]).run();
    return json({ ok: true });
  }
  // Articles
  if (p === '/articles' && M === 'GET') {
    const { results } = await env.DB.prepare('SELECT * FROM articles ORDER BY date DESC, id DESC').all();
    return json({ ok: true, items: results });
  }
  if ((p === '/articles' && M === 'POST') || (/^\/articles\/\d+$/.test(p) && M === 'PUT')) {
    const id = +(p.split('/')[2] || 0);
    const b = await req.json().catch(() => ({}));
    const titre = nettoie(b.titre, 200), corps = nettoie(b.corps, 40000);
    if (!titre || !corps) return erreur('Le titre et le texte sont obligatoires.');
    if (!CATEGORIES_ARTICLES[b.cat]) return erreur('Rubrique inconnue.');
    const date = /^\d{4}-\d{2}-\d{2}$/.test(b.date || '') ? b.date : new Date().toISOString().slice(0, 10);
    const statut = b.statut === 'brouillon' ? 'brouillon' : 'publie';
    const now = maintenant();
    if (id) {
      const r = await env.DB.prepare('UPDATE articles SET cat=?,titre=?,resume=?,corps=?,date=?,statut=?,updated_at=? WHERE id=?').bind(b.cat, titre, nettoie(b.resume, 400), corps, date, statut, now, id).run();
      if (!r.meta.changes) return erreur('Introuvable.', 404);
    } else {
      const slug = await slugLibre(env, 'articles', slugifier(titre), 0);
      await env.DB.prepare('INSERT INTO articles (slug,cat,titre,resume,corps,date,statut,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)').bind(slug, b.cat, titre, nettoie(b.resume, 400), corps, date, statut, now, now).run();
    }
    return json({ ok: true });
  }
  if (/^\/articles\/\d+$/.test(p) && M === 'DELETE') {
    await env.DB.prepare('DELETE FROM articles WHERE id=?').bind(+p.split('/')[2]).run();
    return json({ ok: true });
  }
  // Prestations : publication ou masquage de chaque fiche du catalogue.
  if (p === '/reglages' && M === 'GET') {
    return json({ ok: true, coordonnees: await coords(env), defaut: DEF_COORD, tarifs: await tarifs(env), assistant: { branche: !!env.AI, actif: (await env.DB.prepare("SELECT valeur FROM reglages WHERE cle='assistant_ia'").first('valeur')) === '1' } });
  }
  if (p === '/coordonnees' && M === 'PUT') {
    const { e, o } = controleCoord(await req.json().catch(() => ({})));
    if (Object.keys(e).length) return erreur('Merci de corriger les champs signalés.', 400, { erreurs: e });
    await env.DB.prepare("INSERT OR REPLACE INTO reglages (cle,valeur) VALUES ('coordonnees',?)").bind(JSON.stringify(o)).run();
    cacheCoord = null;
    return json({ ok: true });
  }
  if (p === '/tarifs' && M === 'PUT') {
    const b = await req.json().catch(() => ({}));
    const lignes = (Array.isArray(b.lignes) ? b.lignes : []).slice(0, 40).map((l) => ({ metier: nettoie(l.metier, 80), tarif: Math.round(+l.tarif || 0) })).filter((l) => l.metier && l.tarif > 0);
    const t = { publie: !!b.publie && lignes.length > 0, unite: b.unite === 'heure' ? 'heure' : 'jour', lignes, note: nettoie(b.note, 400), maj: maintenant() };
    await env.DB.prepare("INSERT OR REPLACE INTO reglages (cle,valeur) VALUES ('tarifs',?)").bind(JSON.stringify(t)).run();
    return json({ ok: true, publie: t.publie });
  }
  if (p === '/assistant' && M === 'PUT') {
    const b = await req.json().catch(() => ({}));
    if (b.actif && !env.AI) return erreur('Aucun modèle d\'IA n\'est branché sur ce site (liaison AI dans wrangler.jsonc).');
    await env.DB.prepare("INSERT OR REPLACE INTO reglages (cle,valeur) VALUES ('assistant_ia',?)").bind(b.actif ? '1' : '0').run();
    return json({ ok: true });
  }
  if (p === '/prestations' && M === 'GET') {
    const vis = await visibles(env);
    return json({ ok: true, familles: FAMILLES.map((f) => ({ slug: f.slug, titre: f.titre })), items: SERVICES.map((s) => ({ slug: s.slug, titre: s.titre, famille: s.famille, statutInitial: s.statut, visible: vis.svc.has(s.slug), url: svcUrl(s) })) });
  }
  if (p === '/prestations' && M === 'PUT') {
    const b = await req.json().catch(() => ({}));
    if (!SERVICES.some((s) => s.slug === b.slug)) return erreur('Prestation inconnue.');
    await env.DB.prepare('INSERT INTO prestations (slug,visible,updated_at) VALUES (?,?,?) ON CONFLICT(slug) DO UPDATE SET visible=excluded.visible, updated_at=excluded.updated_at').bind(b.slug, b.visible ? 1 : 0, maintenant()).run();
    cacheVis = null;
    return json({ ok: true });
  }
  return erreur('Introuvable.', 404);
}
