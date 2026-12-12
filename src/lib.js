// Outils communs : chiffrement, codes, montants en lettres, échappement HTML.
export const enc = new TextEncoder();

export const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
export const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b)));
export const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function sha256(s) {
  return hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
}

export function rand(n) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return a;
}

// Mots de passe : PBKDF2-SHA256, 100 000 itérations (maximum accepté par Workers), sel de 16 octets.
const ITER = 100000;
async function pbk(p, salt, it) {
  const k = await crypto.subtle.importKey('raw', enc.encode(p), 'PBKDF2', false, ['deriveBits']);
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: it }, k, 256);
}
export async function hashPwd(p) {
  const salt = rand(16);
  return `pbkdf2$${ITER}$${b64(salt)}$${b64(await pbk(p, salt, ITER))}`;
}
export async function checkPwd(p, stored) {
  if (!stored || typeof p !== 'string') return false;
  const [alg, it, s, h] = stored.split('$');
  if (alg !== 'pbkdf2') return false;
  const d = new Uint8Array(await pbk(p, unb64(s), +it));
  const e = unb64(h);
  if (d.length !== e.length) return false;
  let r = 0;
  for (let i = 0; i < d.length; i++) r |= d[i] ^ e[i];
  return r === 0;
}

// Code de vérification : G7M-XXXX-XXXX, 40 bits aléatoires, sans caractères ambigus (0, O, 1, I).
const ALPHA = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export function codeVerif() {
  const a = rand(8);
  const s = [...a].map((x) => ALPHA[x & 31]).join('');
  return `G7M-${s.slice(0, 4)}-${s.slice(4)}`;
}
export function normCode(c) {
  return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^G7M/, '').replace(/[O]/g, '0');
}
export function fmtCode(raw) {
  const s = normCode(raw);
  return s.length === 8 ? `G7M-${s.slice(0, 4)}-${s.slice(4)}` : null;
}

export function motDePasseTemporaire() {
  const a = rand(12);
  return [...a].map((x) => ALPHA[x & 31]).join('').replace(/(.{4})(?!$)/g, '$1-');
}

// JSON à clés triées, pour une empreinte stable.
export function canon(v) {
  if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
  return JSON.stringify(v ?? null);
}

export const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const fcfa = (n) => Math.round(Number(n) || 0).toLocaleString('fr-FR').replace(/[  ]/g, ' ') + ' FCFA';
export const dateFr = (s) => (s ? String(s).slice(0, 10).split('-').reverse().join('/') : '');
export const heureFr = (iso) => {
  if (!iso) return '';
  // Heure de Pointe-Noire (UTC+1, sans heure d'été).
  const d = new Date(new Date(iso).getTime() + 3600e3);
  return d.toISOString().slice(0, 16).replace('T', ' à ').replace(/^(\d+)-(\d+)-(\d+)/, '$3/$2/$1');
};
export const aujourdhui = () => new Date(Date.now() + 3600e3).toISOString().slice(0, 10);

// Montant en lettres (français, règles des cent/vingt).
const U = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'];
const T = ['', 'dix', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante'];
function l100(n, inv) {
  if (n < 20) return U[n];
  const t = Math.floor(n / 10), u = n % 10;
  if (t === 7) return 'soixante' + (u === 1 ? '-et-' : '-') + U[10 + u];
  if (t === 9) return 'quatre-vingt-' + U[10 + u];
  if (t === 8) return 'quatre-vingt' + (u ? '-' + U[u] : inv ? '' : 's');
  return T[t] + (u === 1 ? '-et-un' : u ? '-' + U[u] : '');
}
function l1000(n, inv) {
  const c = Math.floor(n / 100), r = n % 100;
  let s = '';
  if (c) s = (c > 1 ? U[c] + ' ' : '') + 'cent' + (c > 1 && !r && !inv ? 's' : '');
  if (r) s += (s ? ' ' : '') + l100(r, inv);
  return s;
}
export function lettres(n) {
  n = Math.round(Math.abs(Number(n) || 0));
  if (!n) return 'zéro';
  let s = '';
  for (const [v, w] of [[1e9, 'milliard'], [1e6, 'million'], [1e3, 'mille']]) {
    const q = Math.floor(n / v);
    if (!q) continue;
    if (v === 1e3) s += (q === 1 ? '' : l1000(q, true) + ' ') + 'mille ';
    else s += l1000(q) + ' ' + w + (q > 1 ? 's' : '') + ' ';
    n %= v;
  }
  if (n) s += l1000(n);
  return s.trim();
}
