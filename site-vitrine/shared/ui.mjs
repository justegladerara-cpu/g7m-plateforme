// Gabarit commun à toutes les pages : en-tête, méga-menu, pied de page, formulaires, blocs réutilisables.
// Utilisé à la fois par la génération des pages (scripts/build.mjs) et par le Worker (offres, actualités).
import { SOCIETE as S, MENU } from '../content/site.mjs';
import { FAMILLES, SERVICES, POLES } from '../content/services.mjs';
import { FORMS } from './forms.mjs';
import { PHOTOS } from '../content/photos.mjs';

export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const VERSION = '20261217c';

// ---------- Photographies ----------
// La génération déclare les photos réellement présentes (definirPhotos) : une photo absente n'est jamais référencée.
let DISPO = new Set(), EXT = 'webp';
export const definirPhotos = (noms, ext = 'webp') => { DISPO = new Set(noms); EXT = ext; };
export const photosDispo = () => DISPO;
export const choisir = (liste = [], i = 0) => { const ok = liste.filter((n) => DISPO.has(n)); return ok.length ? ok[i % ok.length] : null; };
export function photo(nom, { cls = '', sizes = '(max-width: 900px) 100vw, 50vw', eager = false, alt } = {}) {
  if (!nom || !DISPO.has(nom)) return '';
  const p = PHOTOS[nom] || {};
  return `<picture class="ph${cls ? ' ' + cls : ''}"><img src="/photos/${nom}-800.${EXT}" srcset="/photos/${nom}-800.${EXT} 800w, /photos/${nom}-1600.${EXT} 1600w" sizes="${sizes}" width="1600" height="1000" alt="${esc(alt ?? p.alt ?? '')}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async"></picture>`;
}

const P = {
  team: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  tool: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 1v3M12 20v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M1 12h3M20 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>',
  box: '<path d="M21 16V8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4a2 2 0 0 0 1-1.7z"/><path d="M3.3 7L12 12l8.7-5M12 22V12"/>',
  hard: '<path d="M2 18h20M4 18v-3a8 8 0 0 1 16 0v3M10 7v5M14 7v5"/>',
  doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 13h6M9 17h6"/>',
  bolt: '<path d="M13 2L3 14h9l-1 8 10-12h-9z"/>',
  pipe: '<path d="M3 7h8a4 4 0 0 1 4 4v10M3 11h8M15 21h4M7 7v4M15 15h4"/>',
  flame: '<path d="M12 22c4 0 7-3 7-7 0-5-5-7-5-12-3 2-4 5-4 7-1-1-2-2-2-4-2 2-3 5-3 9 0 4 3 7 7 7z"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  truck: '<path d="M1 3h15v13H1zM16 8h4l3 3v5h-7z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
  building: '<path d="M3 21h18M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  filter: '<path d="M22 3H2l8 9.5V19l4 2v-8.5z"/>',
  handshake: '<path d="M11 17l2 2a1 1 0 0 0 1.4 0l4.6-4.6a2 2 0 0 0 0-2.8L15 7.6M3 11l5-5 4 4M2 12l7 7M14 5l2-2 6 6-2 2"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  folder: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
  calc: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 10h2M12 10h2M16 10h0M8 14h2M12 14h2M8 18h2M12 18h4"/>',
  cap: '<path d="M22 10L12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/>',
  compass: '<circle cx="12" cy="12" r="10"/><path d="M16.2 7.8l-2.1 6.3-6.3 2.1 2.1-6.3z"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 6l-10 7L2 6"/>',
  pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  chev: '<path d="M6 9l6 6 6-6"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
  star: '<path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M12 18v-6M9 15l3 3 3-3"/>',
  spark: '<path d="M12 2v4M12 18v4M4.9 4.9l2.8 2.8M16.3 16.3l2.8 2.8M2 12h4M18 12h4M4.9 19.1l2.8-2.8M16.3 7.7l2.8-2.8"/>',
  wind: '<path d="M9.6 4.6A2 2 0 1 1 11 8H2M12.6 19.4A2 2 0 1 0 14 16H2M17.7 7.7A2.5 2.5 0 1 1 19.5 12H2"/>',
  pen: '<path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="M2 2l7.6 7.6"/><circle cx="11" cy="11" r="2"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>',
  video: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="M22 8l-6 4 6 4z"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20z"/>',
  code: '<path d="M16 18l6-6-6-6M8 6l-6 6 6 6"/>',
  grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
  cloud: '<path d="M18 10h-1.3A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/>',
  server: '<rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/><path d="M6 6h.01M6 18h.01"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 6-6"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  bot: '<rect x="3" y="8" width="18" height="12" rx="3"/><path d="M12 8V4M8 14h.01M16 14h.01M9 18h6"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  gauge: '<path d="M12 14l4-4"/><path d="M3.3 19a10 10 0 1 1 17.4 0"/>',
  whatsapp: '',
};
const WA = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.6.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.3.8 3.2.7a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3z"/></svg>';
export const ic = (k, cls = '') => k === 'whatsapp' ? WA : `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[k] || P.check}</svg>`;

export const svcUrl = (s) => `/services/${s.famille}/${s.slug}/`;
export const famUrl = (f) => `/services/${f.slug}/`;

// ---------- En-tête ----------
function megaServices() {
  const cols = POLES.map((p) => `<div class="mm-col mm-pole pole-${p.slug}"><span class="mm-t">${ic(p.icone)} ${esc(p.court)}</span><ul>${FAMILLES.filter((f) => f.pole === p.slug).map((f) => `<li data-fam="${f.slug}"><a href="${famUrl(f)}">${ic(f.icone)}<span>${esc(f.titre)}</span></a></li>`).join('')}</ul></div>`).join('');
  return `<div class="mm mm-svc"><div class="w mm-in">${cols}<div class="mm-cta"><b>Le catalogue complet</b><p>Toutes nos prestations, avec recherche par besoin et comparateur.</p><a class="btn b1 sm" href="/services/">Voir le catalogue</a><a class="lk" href="/entreprises/configurateur/">Configurer un devis ${ic('arrow')}</a></div></div></div>`;
}
function megaCols(m) {
  return `<div class="mm"><div class="w mm-in">${m.cols.map((c) => `<div class="mm-col"><span class="mm-t">${esc(c.t)}</span><ul>${c.l.map(([t, h]) => `<li><a href="${h}">${esc(t)}</a></li>`).join('')}</ul></div>`).join('')}<div class="mm-cta"><b>Une question ?</b><p>${esc(S.tel1)}<br>${esc(S.email)}</p><a class="btn b1 sm" href="/contact/">Nous contacter</a></div></div></div>`;
}
function header(actif) {
  const items = MENU.map((m, i) => {
    const on = actif && (actif === m.href || actif.startsWith(m.href) && m.href !== '/') ? ' on' : '';
    if (!m.cols && !m.mega) return `<li class="ni${on}"><a class="nl" href="${m.href}">${esc(m.t)}</a></li>`;
    return `<li class="ni has${on}"><a class="nl" href="${m.href}" aria-haspopup="true" aria-expanded="false">${esc(m.t)}${ic('chev', 'cv')}</a>${m.mega ? megaServices() : megaCols(m)}</li>`;
  }).join('');
  const mob = MENU.map((m) => {
    if (!m.cols && !m.mega) return `<a class="dl" href="${m.href}">${esc(m.t)}</a>`;
    const links = m.mega
      ? POLES.map((p) => `<span class="dt">${esc(p.titre)}</span>` + FAMILLES.filter((f) => f.pole === p.slug).map((f) => `<a href="${famUrl(f)}" data-fam="${f.slug}">${esc(f.titre)}</a>`).join('')).join('')
      : m.cols.map((c) => `<span class="dt">${esc(c.t)}</span>` + c.l.map(([t, h]) => `<a href="${h}">${esc(t)}</a>`).join('')).join('');
    return `<details class="dd"><summary>${esc(m.t)}${ic('chev')}</summary><div><a href="${m.href}"><b>${m.mega ? 'Catalogue complet' : 'Vue d\'ensemble'}</b></a>${links}</div></details>`;
  }).join('');
  return `<a class="skip" href="#contenu">Aller au contenu</a>
<div class="topbar"><div class="w tb"><span>${ic('pin')} ${esc(S.adresse)}, KM4, ${esc(S.ville)}</span><span class="tb-r"><a href="tel:${S.telHref}">${ic('phone')} ${esc(S.tel1)}</a><a href="mailto:${S.email}">${ic('mail')} ${esc(S.email)}</a></span></div></div>
<header class="hd" id="hd"><div class="w hd-in">
<a class="logo" href="/" aria-label="${esc(S.nom)}, accueil"><img src="/assets/logo.png" alt="${esc(S.nom)}" width="160" height="50"></a>
<nav class="nav" aria-label="Navigation principale"><ul>${items}</ul></nav>
<div class="hd-r"><button type="button" class="srch" data-palette aria-label="Rechercher dans le site (Ctrl + K)">${ic('search')}<span>Rechercher</span><kbd>Ctrl K</kbd></button><a class="btn b1 sm hd-cta" href="/entreprises/devis/">Demander un devis</a><button class="burger" id="burger" aria-label="Ouvrir le menu" aria-controls="drawer" aria-expanded="false">${ic('menu')}</button></div>
</div></header>
<div class="drawer" id="drawer" hidden><div class="dr-top"><img src="/assets/logo-w.png" alt="" width="140" height="44"><button class="burger" id="drclose" aria-label="Fermer le menu">${ic('close')}</button></div><nav class="dr-nav" aria-label="Menu mobile">${mob}</nav><div class="dr-ft"><a class="btn b1" href="/entreprises/devis/">Demander un devis</a><a class="btn b2" href="/carrieres/offres/">Voir les offres d'emploi</a><p>${esc(S.tel1)} · ${esc(S.tel2)}<br>${esc(S.email)}</p></div></div>`;
}

function footer() {
  const fams = FAMILLES.map((f) => `<li data-fam="${f.slug}"><a href="${famUrl(f)}">${esc(f.titre)}</a></li>`).join('');
  return `<section class="cta-band"><div class="w cb-in"><div><h2>Un besoin en personnel, en travaux ou en services ?</h2><p>Décrivez votre besoin : nos équipes vous répondent avec une proposition claire.</p></div><div class="cb-b"><a class="btn b1" href="/entreprises/devis/">Demander un devis</a><a class="btn b2" href="/entreprises/rappel/">Être rappelé</a></div></div></section>
<footer class="ft"><div class="w">
<div class="ft-g">
<div class="ft-id"><img src="/assets/logo-w.png" alt="${esc(S.nom)}" width="170" height="53" loading="lazy"><p>Services industriels offshore et onshore, personnel qualifié, tuyauterie, soudure, construction, location de matériel, communication et informatique, à Pointe-Noire depuis 2016.</p><button type="button" class="btn b2 sm pwa-btn" data-installer hidden>${ic('download')} Installer l'application</button>
<ul class="ft-c"><li>${ic('pin')}<span>${esc(S.adresse)}<br>${esc(S.quartier)}<br>${esc(S.ville)}, ${esc(S.pays)}</span></li><li>${ic('phone')}<span><a href="tel:${S.telHref}">${esc(S.tel1)}</a><br><a href="tel:${S.tel2Href}">${esc(S.tel2)}</a></span></li><li>${ic('mail')}<a href="mailto:${S.email}">${esc(S.email)}</a></li></ul></div>
<div><h3>Nos services</h3><ul>${fams}<li><a href="/services/">Catalogue complet</a></li></ul></div>
<div><h3>Le groupe</h3><ul><li><a href="/le-groupe/">Présentation</a></li><li><a href="/le-groupe/vision-mission-valeurs/">Vision et valeurs</a></li><li><a href="/le-groupe/qualite-securite-conformite/">Qualité et sécurité</a></li><li><a href="/le-groupe/references/">Références</a></li><li><a href="/actualites/">Actualités</a></li></ul></div>
<div><h3>Carrières</h3><ul><li><a href="/carrieres/offres/">Offres d'emploi</a></li><li><a href="/carrieres/candidature-spontanee/">Candidature spontanée</a></li><li><a href="/carrieres/deposer-cv/">Déposer son CV</a></li><li><a href="/carrieres/nos-metiers/">Nos métiers</a></li><li><a href="/carrieres/suivi/">Suivre ma candidature</a></li></ul>
<h3>Entreprises</h3><ul><li><a href="/entreprises/mise-a-disposition/">Demander du personnel</a></li><li><a href="/entreprises/configurateur/">Configurateur de devis</a></li><li><a href="/entreprises/simulateurs/">Simulateurs</a></li><li><a href="/entreprises/suivi/">Suivre ma demande</a></li><li><a href="/faq/">Questions fréquentes</a></li></ul></div>
</div>
<div class="ft-b"><span>© ${new Date().getFullYear()} ${esc(S.raison)} · ${esc(S.forme)} au capital de ${esc(S.capital)} · RCCM ${esc(S.rccm)} · NIU ${esc(S.niu)}</span><span><a href="/mentions-legales/">Mentions légales</a> · <a href="/confidentialite/">Données personnelles</a> · <a href="/plan-du-site/">Plan du site</a></span></div>
</div></footer>
<nav class="mbar" aria-label="Actions rapides"><a href="tel:${S.telHref}">${ic('phone')}<span>Appeler</span></a><a href="https://wa.me/${S.whatsapp}" target="_blank" rel="noopener">${WA}<span>WhatsApp</span></a><a class="q" href="/entreprises/devis/">Devis</a><a href="/carrieres/offres/">${ic('users')}<span>Emplois</span></a></nav>`;
}

const ORG_LD = {
  '@context': 'https://schema.org', '@type': 'LocalBusiness', '@id': S.site + '/#org', name: S.nom, legalName: S.raison,
  url: S.site, logo: S.site + '/assets/logo.png', image: S.site + '/assets/og.png', telephone: S.tel1, email: S.email, foundingDate: S.creation,
  address: { '@type': 'PostalAddress', streetAddress: S.adresse + ', ' + S.quartier, addressLocality: S.ville, addressCountry: 'CG' },
  geo: { '@type': 'GeoCoordinates', latitude: S.gps.lat, longitude: S.gps.lng }, areaServed: ['Pointe-Noire', 'République du Congo'],
  identifier: [{ '@type': 'PropertyValue', name: 'RCCM', value: S.rccm }, { '@type': 'PropertyValue', name: 'NIU', value: S.niu }],
};

// ---------- Page complète ----------
export function page({ titre, desc, chemin, corps, actif, ld = [], noindex = false, ogType = 'website', titreBrut = false }) {
  const t = titreBrut ? titre : `${titre} | ${S.nom}`;
  const url = S.site + chemin;
  const lds = [ORG_LD, ...ld].map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`).join('');
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(t)}</title><meta name="description" content="${esc(desc)}">${noindex ? '<meta name="robots" content="noindex">' : ''}
<link rel="canonical" href="${esc(url)}"><meta property="og:type" content="${ogType}"><meta property="og:title" content="${esc(t)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${S.site}/assets/og.png"><meta property="og:locale" content="fr_FR"><meta property="og:site_name" content="${esc(S.nom)}"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#09335b"><link rel="manifest" href="/manifest.webmanifest"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Groupe 7M"><link rel="icon" href="/assets/favicon.png" type="image/png"><link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Saira:wght@600;700;800&family=Manrope:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/site.css?v=${VERSION}">${(() => { const m = corps.match(/<img src="([^"]+)" srcset="([^"]+)" sizes="([^"]+)"[^>]*fetchpriority="high"/); return m ? `<link rel="preload" as="image" href="${m[1]}" imagesrcset="${m[2]}" imagesizes="${m[3]}" fetchpriority="high">` : ''; })()}${lds}</head>
<body>${header(actif)}<main id="contenu">${corps}</main>${footer()}<script src="/assets/site.js?v=${VERSION}" defer></script><script src="/assets/app.js?v=${VERSION}" defer></script><script src="/assets/motion.js?v=${VERSION}" defer></script>${/data-outil|data-cfg|data-cmp/.test(corps) ? `<script src="/assets/outils.js?v=${VERSION}" defer></script>` : ''}${/class="jf"|data-form="candidature"|data-offre-page/.test(corps) ? `<script src="/assets/emplois.js?v=${VERSION}" defer></script>` : ''}</body></html>`;
}

// ---------- Blocs ----------
export const fil = (items) => `<nav class="fil" aria-label="Fil d'Ariane"><ol><li><a href="/">Accueil</a></li>${items.map(([t, h], i) => i === items.length - 1 ? `<li aria-current="page">${esc(t)}</li>` : `<li><a href="${h}">${esc(t)}</a></li>`).join('')}</ol></nav>`;
export const filLd = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [['Accueil', '/'], ...items].map(([t, h], i) => ({ '@type': 'ListItem', position: i + 1, name: t, item: S.site + h })) });

export function banniere({ items, surtitre, titre, intro, motif = 'team', actions = '', aside = '', pole = '', photo: ph = '' }) {
  const visuel = ph ? `<div class="ban-ph" data-motion="reveal-img">${photo(ph, { eager: true, sizes: '(max-width: 960px) 100vw, 42vw' })}<svg class="ban-deco" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="92" pathLength="1"/><path d="M30 150 L100 40 L170 150" pathLength="1"/></svg></div>` : '<!--ban-photo-->';
  return `<section class="ban${pole ? ` pole-${pole}` : ''}"><div class="ban-bg" aria-hidden="true">${ic(motif, 'ban-ic')}</div><div class="w ban-in"><div class="ban-t">${fil(items)}${surtitre ? `<p class="kick">${esc(surtitre)}</p>` : ''}<h1 data-motion="split">${esc(titre)}</h1>${intro ? `<p class="ban-p">${esc(intro)}</p>` : ''}${actions ? `<div class="ban-a">${actions}</div>` : ''}</div>${aside ? `<div class="ban-s">${aside}</div>` : ''}${visuel}</div></section>`;
}

export const sh = (surtitre, titre, intro = '', h = 'h2') => `<div class="sh">${surtitre ? `<p class="kick">${esc(surtitre)}</p>` : ''}<${h}>${esc(titre)}</${h}>${intro ? `<p class="lead">${esc(intro)}</p>` : ''}</div>`;
export const liste = (arr, cls = 'ck') => `<ul class="${cls}">${arr.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
export const faqHtml = (faq) => `<div class="faq">${faq.map(([q, a]) => `<details><summary>${esc(q)}${ic('chev')}</summary><p>${esc(a)}</p></details>`).join('')}</div>`;
export const faqLd = (faq) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });

export function carteService(s, h = 'h3') {
  return `<article class="sc" data-svc="${s.slug}"><div class="sc-i">${ic(s.icone)}</div><${h}><a href="${svcUrl(s)}">${esc(s.titre)}</a></${h}><p>${esc(s.court)}</p><span class="sc-go">Découvrir ${ic('arrow')}</span></article>`;
}

// ---------- Formulaires ----------
function champ(c, form, opts) {
  const id = `${form}-${c.n}`;
  const req = c.req ? ' required' : '';
  const star = c.req ? ' <span class="req" aria-hidden="true">*</span>' : '';
  const aide = c.aide ? `<small class="aide" id="${id}-a">${esc(c.aide)}</small>` : '';
  const err = `<small class="err" id="${id}-e" aria-live="polite"></small>`;
  const desc = c.aide ? ` aria-describedby="${id}-a ${id}-e"` : ` aria-describedby="${id}-e"`;
  if (c.type === 'textarea') return `<div class="f"><label for="${id}">${esc(c.l)}${star}</label><textarea id="${id}" name="${c.n}"${req}${c.min ? ` minlength="${c.min}"` : ''} maxlength="${c.max || 4000}" placeholder="${esc(c.ph || '')}"${desc}></textarea>${aide}${err}</div>`;
  if (c.type === 'select' || c.type === 'service') {
    let o;
    if (c.type === 'service') {
      o = FAMILLES.map((f) => `<optgroup label="${esc(f.titre)}" data-fam="${f.slug}">${SERVICES.filter((s) => s.famille === f.slug).map((s) => `<option value="${esc(s.titre)}" data-svc="${s.slug}"${opts.service === s.slug ? ' selected' : ''}>${esc(s.titre)}</option>`).join('')}</optgroup>`).join('') + '<option value="Autre">Autre besoin</option>';
    } else o = c.o.map((x) => `<option${opts[c.n] === x ? ' selected' : ''}>${esc(x)}</option>`).join('');
    return `<div class="f"><label for="${id}">${esc(c.l)}${star}</label><select id="${id}" name="${c.n}"${req}${desc}><option value="">Choisir…</option>${o}</select>${err}</div>`;
  }
  if (c.type === 'radio' || c.type === 'checks') {
    const t = c.type === 'radio' ? 'radio' : 'checkbox';
    return `<fieldset class="f opts"${c.req ? ' data-req="1"' : ''}><legend>${esc(c.l)}${star}</legend><div class="og">${c.o.map((x, i) => `<label class="op"><input type="${t}" name="${c.n}" value="${esc(x)}" id="${id}-${i}"${opts[c.n] === x ? ' checked' : ''}><span>${esc(x)}</span></label>`).join('')}</div>${err}</fieldset>`;
  }
  if (c.type === 'file') return `<div class="f"><label for="${id}">${esc(c.l)}${star}</label><label class="drop" for="${id}">${ic('file')}<span><b>Choisir ${c.multi ? 'des fichiers' : 'un fichier'}</b> ou les déposer ici</span><input type="file" id="${id}" name="${c.n}"${c.multi ? ' multiple' : ''}${req} accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png"${desc}></label><ul class="fl" data-for="${id}"></ul>${aide}${err}</div>`;
  const type = c.type || 'text';
  return `<div class="f"><label for="${id}">${esc(c.l)}${star}</label><input id="${id}" name="${c.n}" type="${type}"${req}${c.max && type !== 'number' ? ` maxlength="${c.max}"` : ''}${type === 'number' ? ` min="${c.min || 0}" max="${c.max}" inputmode="numeric"` : ''}${c.ac ? ` autocomplete="${c.ac}"` : ''}${c.ph ? ` placeholder="${esc(c.ph)}"` : ''}${type === 'tel' ? ' inputmode="tel"' : ''}${desc}></div>`.replace('</div>', `${err}</div>`);
}

export function formulaire(nom, opts = {}) {
  const F = FORMS[nom];
  const action = F.candidat ? '/api/candidatures' : '/api/demandes';
  const rows = F.champs.map((r) => `<div class="fr${r.length > 1 ? ' two' : ''}">${r.map((c) => champ(c, nom, opts)).join('')}</div>`).join('');
  const consent = F.candidat
    ? 'J\'accepte que Groupe 7M Services conserve ma candidature et mes documents pour étudier mon profil pour ses missions, pendant deux ans au plus. Je peux en demander la suppression à tout moment.'
    : 'J\'accepte que Groupe 7M Services utilise ces informations pour traiter ma demande et me recontacter.';
  return `<form class="form" data-form="${nom}" action="${action}" method="post" enctype="multipart/form-data" novalidate>
<input type="hidden" name="type" value="${nom}">${opts.service && !F.champs.flat().some((c) => c.type === 'service') ? `<input type="hidden" name="prestation" value="${esc((SERVICES.find((x) => x.slug === opts.service) || {}).titre || '')}">` : ''}${opts.offre ? `<input type="hidden" name="offre" value="${esc(opts.offre)}">` : ''}${opts.mode ? `<input type="hidden" name="mode" value="${esc(opts.mode)}">` : ''}<input type="hidden" name="t0" value="">
<div class="hp" aria-hidden="true"><label>Ne pas remplir<input type="text" name="site_web" tabindex="-1" autocomplete="off"></label></div>
${rows}
<label class="consent"><input type="checkbox" name="consentement" value="1" required><span>${consent} <a href="/confidentialite/">En savoir plus</a></span></label>
<p class="ferr" role="alert"></p>
<button class="btn b1 lg" type="submit">${esc(opts.bouton || F.bouton)} ${ic('arrow')}</button>
<p class="fnote">Les champs marqués <span class="req">*</span> sont obligatoires. Vous recevez un numéro de référence dès l'envoi.</p>
</form>
<div class="ok" hidden tabindex="-1"><div class="ok-i">${ic('check')}</div><h3>Votre ${F.candidat ? 'candidature est enregistrée' : 'demande est enregistrée'}</h3><p>Votre numéro de référence : <b class="ok-ref"></b></p><p class="ok-t">Conservez ce numéro : il vous permet de suivre ${F.candidat ? 'votre candidature' : 'votre demande'} sur la page <a href="${F.candidat ? '/carrieres/suivi/' : '/entreprises/suivi/'}">Suivi</a>, avec l'adresse e-mail ou le téléphone indiqué.</p><div class="ok-b"><button type="button" class="btn b2d ok-copy">Copier la référence</button><a class="btn b1" href="https://wa.me/${S.whatsapp}" target="_blank" rel="noopener">Nous écrire sur WhatsApp</a></div></div>`;
}

export const SOCIETE = S;
