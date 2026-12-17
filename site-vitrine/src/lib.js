// Outils communs du Worker : réponses, sécurité, mots de passe, fichiers, limites d'envoi.
const enc = new TextEncoder();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export const json = (data, status = 200, h = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...h } });
export const erreur = (message, status = 400, extra = {}) => json({ ok: false, message, ...extra }, status);
export const sha256 = async (s) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
export const jeton = () => hex(crypto.getRandomValues(new Uint8Array(32)));
export const maintenant = () => new Date().toISOString();

// Mots de passe : PBKDF2-SHA256, 100 000 itérations, sel de 16 octets (même format que la plateforme G7M).
const ITER = 100000;
async function pbk(p, salt, it) {
  const k = await crypto.subtle.importKey('raw', enc.encode(p), 'PBKDF2', false, ['deriveBits']);
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: it }, k, 256);
}
export async function empreinte(p) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${ITER}$${b64(salt)}$${b64(await pbk(p, salt, ITER))}`;
}
export async function verifier(p, stocke) {
  const [alg, it, s, h] = String(stocke || '').split('$');
  if (alg !== 'pbkdf2' || !s || !h) return false;
  const calc = new Uint8Array(await pbk(p, unb64(s), +it));
  const att = unb64(h);
  if (calc.length !== att.length) return false;
  let d = 0;
  for (let i = 0; i < calc.length; i++) d |= calc[i] ^ att[i];
  return d === 0;
}

// Limite d'envois par adresse (empreinte de l'IP, jamais l'IP en clair).
export async function limite(env, cle, max, secondes) {
  const t = Math.floor(Date.now() / 1000);
  const r = await env.DB.prepare('INSERT INTO limites (cle,n,fin) VALUES (?1,1,?2) ON CONFLICT(cle) DO UPDATE SET n=CASE WHEN fin<?3 THEN 1 ELSE n+1 END, fin=CASE WHEN fin<?3 THEN ?2 ELSE fin END RETURNING n')
    .bind(cle, t + secondes, t).first('n');
  if (Math.random() < 0.02) await env.DB.prepare('DELETE FROM limites WHERE fin<?').bind(t).run();
  return r <= max;
}
export const empreinteIp = (req, sel) => sha256(`${sel}|${req.headers.get('cf-connecting-ip') || 'local'}`);

// Fichiers : type vérifié sur le contenu réel (signature), pas seulement sur l'extension.
const SIG = [
  ['application/pdf', [0x25, 0x50, 0x44, 0x46], ['pdf']],
  ['image/png', [0x89, 0x50, 0x4e, 0x47], ['png']],
  ['image/jpeg', [0xff, 0xd8, 0xff], ['jpg', 'jpeg']],
  ['application/zip', [0x50, 0x4b, 0x03, 0x04], ['docx', 'xlsx']],
  ['application/x-ole', [0xd0, 0xcf, 0x11, 0xe0], ['doc', 'xls']],
];
const MIME = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', doc: 'application/msword', xls: 'application/vnd.ms-excel' };
export const MAX_FICHIER = 5 * 1024 * 1024;
export async function controleFichier(f) {
  if (!f || typeof f === 'string' || !f.size) return null;
  const nom = String(f.name || 'fichier').slice(-120);
  const ext = (nom.split('.').pop() || '').toLowerCase();
  if (f.size > MAX_FICHIER) return { erreur: `« ${nom} » dépasse 5 Mo.` };
  const tete = new Uint8Array(await f.slice(0, 8).arrayBuffer());
  const ok = SIG.find(([, sig, exts]) => exts.includes(ext) && sig.every((b, i) => tete[i] === b));
  if (!ok) return { erreur: `« ${nom} » n'est pas un fichier PDF, Word, Excel, JPG ou PNG valide.` };
  return { nom: nom.replace(/[^\w.\- àâäçéèêëîïôöùûüÀÂÄÇÉÈÊËÎÏÔÖÙÛÜ()]/g, '_'), type: MIME[ext], taille: f.size, f };
}

export function cookie(req, nom) {
  const m = (req.headers.get('cookie') || '').match(new RegExp(`(?:^|;\\s*)${nom}=([^;]+)`));
  return m ? m[1] : null;
}

export const ENTETES = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'x-frame-options': 'SAMEORIGIN',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  'strict-transport-security': 'max-age=31536000',
  'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'self'; base-uri 'self'; form-action 'self'",
};
