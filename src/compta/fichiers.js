// Gestion documentaire : pièces jointes et bibliothèque. Les fichiers sont gardés dans la base (D1, par blocs)
// ou, si le Worker a les secrets GITHUB_TOKEN et GITHUB_DEPOT, dans un dépôt GitHub privé dédié aux archives.
// Rien n'est effacé : un fichier peut être « retiré » (masqué, avec motif), jamais supprimé.
import { err, q, str, json, nowIso, audit, a, exigerLecture, exigerSaisie, lireCorps } from '../core.js';
import { hex } from '../lib.js';

const sha256 = async (u8) => hex(await crypto.subtle.digest('SHA-256', u8));

const MAX = 10 * 1024 * 1024;
const BLOC = 512 * 1024;
export const CATEGORIES = {
  piece_caisse: 'Pièce de caisse signée', justificatif: 'Justificatif de dépense', facture: 'Facture', recu: 'Reçu / preuve de paiement', recto: 'Chèque (recto)', verso: 'Chèque (verso)',
  bordereau: 'Bordereau de remise', depot: 'Justificatif de dépôt', encaissement: "Preuve d'encaissement", releve: 'Relevé bancaire', contrat: 'Contrat',
  fiscal: 'Document fiscal', courrier: 'Courrier', autre: 'Autre',
};
export const CIBLES = { document: 'Pièce de caisse', facture: 'Facture client', paiement: 'Paiement', ff: 'Facture fournisseur', reglement: 'Règlement', cheque: 'Chèque', operation: 'Opération bancaire', mouvement: 'Bon de caisse', declaration: 'Déclaration fiscale' };

// Type réel du fichier, d'après ses premiers octets (et non d'après son nom).
function detecter(u8, nom) {
  const h = (n) => [...u8.slice(0, n)].map((x) => x.toString(16).padStart(2, '0')).join('');
  const ext = (nom.split('.').pop() || '').toLowerCase();
  if (h(4) === '25504446') return { mime: 'application/pdf', ext: 'pdf', inline: true };
  if (h(8) === '89504e470d0a1a0a') return { mime: 'image/png', ext: 'png', inline: true };
  if (h(3) === 'ffd8ff') return { mime: 'image/jpeg', ext: 'jpg', inline: true };
  if (h(4) === '504b0304') {
    const t = { docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', odt: 'application/vnd.oasis.opendocument.text', ods: 'application/vnd.oasis.opendocument.spreadsheet' };
    if (t[ext]) return { mime: t[ext], ext, inline: false };
  }
  if (h(8) === 'd0cf11e0a1b11ae1' && ['doc', 'xls', 'ppt'].includes(ext)) return { mime: ext === 'doc' ? 'application/msword' : ext === 'xls' ? 'application/vnd.ms-excel' : 'application/vnd.ms-powerpoint', ext, inline: false };
  return null;
}
const nomSur = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9._-]+/g, '_').slice(-80) || 'fichier';
const github = (env) => env.GITHUB_TOKEN && env.GITHUB_DEPOT && /^[\w.-]+\/[\w.-]+$/.test(env.GITHUB_DEPOT);
async function appelGithub(env, chemin, init = {}) {
  return fetch(`https://api.github.com/repos/${env.GITHUB_DEPOT}/contents/${chemin}`, {
    ...init, headers: { authorization: `Bearer ${env.GITHUB_TOKEN}`, 'user-agent': 'g7m-erp', 'x-github-api-version': '2022-11-28', accept: 'application/vnd.github+json', ...(init.headers || {}) },
  });
}

async function televerser(c) {
  exigerSaisie(c);
  const sp = c.url.searchParams;
  const nom = str(decodeURIComponent(c.req.headers.get('x-nom') || ''), 150) || 'fichier';
  const buf = new Uint8Array(await c.req.arrayBuffer());
  if (!buf.length) err(400, 'Fichier vide');
  if (buf.length > MAX) err(413, 'Fichier trop lourd (10 Mo au maximum)');
  const t = detecter(buf, nom);
  if (!t) err(400, 'Format non accepté : PDF, JPG, PNG, Word, Excel ou OpenDocument uniquement');
  const categorie = CATEGORIES[sp.get('categorie')] ? sp.get('categorie') : 'autre';
  const cible = CIBLES[sp.get('cible_type')] ? sp.get('cible_type') : null;
  const cibleId = cible ? Number(sp.get('cible_id')) || null : null;
  if (cible && !cibleId) err(400, 'Pièce de rattachement manquante');
  const empreinte = await sha256(buf);
  const d = new Date();
  const id = await q(c, `INSERT INTO fichiers (nom,mime,taille,sha256,categorie,cible_type,cible_id,cible_libelle,tiers,annee,mois,description,stockage,retire,created_by,created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?) RETURNING id`, nom, t.mime, buf.length, empreinte, categorie, cible, cibleId, str(sp.get('cible_libelle'), 150), str(sp.get('tiers'), 150),
  d.getFullYear(), d.getMonth() + 1, str(sp.get('description'), 300), github(c.env) ? 'github' : 'd1', c.user.id, nowIso()).first('id');
  if (github(c.env)) {
    const chemin = `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${id}-${empreinte.slice(0, 8)}-${nomSur(nom)}`;
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    const r = await appelGithub(c.env, chemin, { method: 'PUT', body: JSON.stringify({ message: `Archive ${id} : ${nomSur(nom)}`, content: btoa(bin) }) });
    if (!r.ok) err(502, `Archivage GitHub impossible (${r.status}). Vérifiez le jeton et le dépôt d’archives.`);
    await q(c, 'UPDATE fichiers SET cle=?, retire=0 WHERE id=?', chemin, id).run();
  } else {
    for (let i = 0, n = 0; i < buf.length; i += BLOC, n++) await q(c, 'INSERT INTO fichier_blocs (fichier_id,n,data) VALUES (?,?,?)', id, n, buf.subarray(i, i + BLOC)).run();
    await q(c, 'UPDATE fichiers SET retire=0 WHERE id=?', id).run();
  }
  await audit(c, 'fichier_ajoute', nom, { id, categorie, cible, cibleId, taille: buf.length });
  return json({ id, nom, mime: t.mime, taille: buf.length }, 201);
}

async function contenu(c, id) {
  exigerLecture(c);
  const f = await q(c, 'SELECT * FROM fichiers WHERE id=?', id).first();
  if (!f || (f.retire && !f.retire_motif)) err(404, 'Fichier introuvable');
  let corps;
  if (f.stockage === 'github') {
    if (!github(c.env)) err(503, 'Le dépôt d’archives GitHub n’est plus configuré');
    const r = await appelGithub(c.env, f.cle, { headers: { accept: 'application/vnd.github.raw' } });
    if (!r.ok) err(502, `Lecture de l’archive GitHub impossible (${r.status})`);
    corps = r.body;
  } else {
    const { results } = await q(c, 'SELECT data FROM fichier_blocs WHERE fichier_id=? ORDER BY n', id).all();
    const parts = results.map((r) => new Uint8Array(r.data));
    const tout = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
    let o = 0; for (const p of parts) { tout.set(p, o); o += p.length; }
    corps = tout;
  }
  const inline = /^(application\/pdf|image\/)/.test(f.mime) && c.url.searchParams.get('telecharger') !== '1';
  return new Response(corps, {
    headers: {
      'content-type': f.mime, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff',
      'content-disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.nom)}`,
      'content-security-policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; plugin-types application/pdf; sandbox; frame-ancestors 'self'",
      'x-frame-options': 'SAMEORIGIN',
    },
  });
}

async function liste(c) {
  exigerLecture(c);
  const sp = c.url.searchParams;
  const args = [];
  let w = 'f.retire=0';
  if (sp.get('cible_type')) { w += ' AND f.cible_type=? AND f.cible_id=?'; args.push(str(sp.get('cible_type'), 20), Number(sp.get('cible_id')) || 0); }
  const { results } = await q(c, `SELECT f.id, f.nom, f.mime, f.taille, f.categorie, f.cible_type, f.cible_id, f.cible_libelle, f.tiers, f.annee, f.mois, f.description, f.stockage, f.created_at, u.nom AS ajoute_par
    FROM fichiers f LEFT JOIN users u ON u.id=f.created_by WHERE ${w} ORDER BY f.id DESC LIMIT 2000`, ...args).all();
  return json({ fichiers: results, categories: CATEGORIES, cibles: CIBLES, stockage: github(c.env) ? 'github' : 'd1' });
}

async function retirer(c, id) {
  exigerSaisie(c);
  const b = await lireCorps(c);
  const motif = str(b.motif, 300);
  if (!motif) err(400, 'Indiquez pourquoi ce fichier est retiré');
  const f = await q(c, 'SELECT * FROM fichiers WHERE id=?', id).first();
  if (!f || f.retire) err(404, 'Fichier introuvable');
  if (f.created_by !== c.user.id && !a(c, 'admin') && !a(c, 'valider')) err(403, 'Seule la personne qui a ajouté le fichier, la Direction ou l’administrateur peut le retirer');
  await q(c, 'UPDATE fichiers SET retire=1, retire_motif=? WHERE id=?', motif, id).run();
  await audit(c, 'fichier_retire', f.nom, { id, motif });
  return json({ ok: true });
}

// Classement après coup : type, rattachement, tiers, description (le fichier lui-même ne change jamais).
async function classer(c, id) {
  exigerSaisie(c);
  const b = await lireCorps(c);
  const f = await q(c, 'SELECT * FROM fichiers WHERE id=? AND retire=0', id).first();
  if (!f) err(404, 'Fichier introuvable');
  const categorie = CATEGORIES[b.categorie] ? b.categorie : f.categorie;
  const cible = b.cible_type === '' || b.cible_type === null ? null : CIBLES[b.cible_type] ? b.cible_type : f.cible_type;
  const cibleId = cible ? Number(b.cible_id ?? f.cible_id) || null : null;
  if (cible && !cibleId) err(400, 'Pièce de rattachement manquante');
  await q(c, 'UPDATE fichiers SET categorie=?, cible_type=?, cible_id=?, cible_libelle=?, tiers=?, description=? WHERE id=?',
    categorie, cible, cibleId, cible ? str(b.cible_libelle ?? f.cible_libelle, 150) : '', str(b.tiers ?? f.tiers, 150), str(b.description ?? f.description, 300), id).run();
  await audit(c, 'fichier_classe', f.nom, { id, categorie, cible, cibleId });
  return json({ ok: true });
}

export async function routesFichiers(c, p, m) {
  let r;
  if (p === '/api/fichiers' && m === 'GET') return liste(c);
  if (p === '/api/fichiers' && m === 'POST') return televerser(c);
  if ((r = p.match(/^\/api\/fichiers\/(\d+)\/contenu$/)) && m === 'GET') return contenu(c, +r[1]);
  if ((r = p.match(/^\/api\/fichiers\/(\d+)\/retirer$/)) && m === 'POST') return retirer(c, +r[1]);
  if ((r = p.match(/^\/api\/fichiers\/(\d+)$/)) && m === 'PUT') return classer(c, +r[1]);
  return null;
}
