// G7M ERP : outils d'interface partagés (API, formats, fenêtres, confirmations, tableaux, icônes).
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const nb = (n) => Math.round(Number(n) || 0).toLocaleString('fr-FR').replace(/[  ]/g, ' ');
export const fcfa = (n) => `${nb(n)} FCFA`;
export const dfr = (s) => (s ? String(s).slice(0, 10).split('-').reverse().join('/') : '');
export const hfr = (iso) => (iso ? new Date(iso).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '');
export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const auj = () => iso(new Date());
export const entierChamp = (v) => Number(String(v || '').replace(/[\s  ]/g, '')) || 0;
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export const moisCourt = (k) => { const [y, m] = k.split('-'); return `${MOIS[+m - 1]} ${y.slice(2)}`; };

export const STATUTS = { en_attente: 'En attente', valide: 'Validé', execute: 'Exécuté', rejete: 'Rejeté', annule: 'Annulé' };
export const MODES = { especes: 'Espèces', cheque: 'Chèque', virement: 'Virement' };
export const badge = (s, txt) => `<span class="badge b-${esc(s)}">${esc(txt || STATUTS[s] || s)}</span>`;

// ---------- Icônes (traits simples, 20 px) ----------
const P = {
  tableau: '<path d="M3 13h7V3H3zM14 21h7V11h-7zM3 21h7v-5H3zM14 7h7V3h-7z"/>',
  compta: '<path d="M4 4h16v16H4z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  caisse: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h3"/>',
  livre: '<path d="M4 4h11a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3z"/><path d="M4 17a3 3 0 0 1 3-3h11"/>',
  admin: '<path d="M4 21V8l8-5 8 5v13"/><path d="M9 21v-6h6v6"/>',
  rh: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
  secretariat: '<path d="M4 5h16v14H4z"/><path d="m4 7 8 6 8-6"/>',
  commercial: '<path d="M3 17 9 11l4 4 8-8"/><path d="M15 7h6v6"/>',
  achats: '<path d="M3 4h2l2.5 11h11L21 7H6.2"/><circle cx="9" cy="19.5" r="1.5"/><circle cx="17" cy="19.5" r="1.5"/>',
  operations: '<path d="M14.5 6.5a4 4 0 0 0-5.3 5.3L3 18l3 3 6.2-6.2a4 4 0 0 0 5.3-5.3l-2.6 2.6-2.4-.6-.6-2.4z"/>',
  documents: '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5"/>',
  direction: '<path d="M12 3 3 8h18z"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 21h18"/>',
  reglages: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  cloche: '<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  fermer: '<path d="M6 6l12 12M18 6 6 18"/>',
  imprimer: '<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
  export: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 21h16"/>',
  recherche: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  verifier: '<path d="M12 3 4 6v6c0 4.5 3.4 8.4 8 9 4.6-.6 8-4.5 8-9V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  retour: '<path d="M15 6l-6 6 6 6"/>',
  fleche: '<path d="M9 6l6 6-6 6"/>',
  haut: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  bas: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  sortie: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  utilisateur: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  horloge: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  alerte: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  croix: '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/>',
  outil: '<path d="M3 21l6-6M14 4l6 6-9 9-6-6z"/>',
};
export const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${P[n] || ''}</svg>`;

// ---------- API ----------
const auditeurs = { nonConnecte: () => {}, changer: () => {} };
export function surErreurs(o) { Object.assign(auditeurs, o); }
export async function api(chemin, { method = 'GET', body } = {}) {
  const r = await fetch(chemin, { method, headers: { 'content-type': 'application/json', 'x-g7m': '1' }, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
  let j = {};
  try { j = await r.json(); } catch { /* réponse vide */ }
  if (!r.ok) {
    if (r.status === 401 && chemin !== '/api/connexion') auditeurs.nonConnecte();
    if (j.code === 'changer') auditeurs.changer();
    const e = new Error(j.erreur || `Erreur ${r.status}`); e.status = r.status; throw e;
  }
  return j;
}

// ---------- Messages ----------
export function toast(texte, genre = 'ok') {
  const z = $('#toasts');
  const t = document.createElement('div');
  t.className = `toast t-${genre}`;
  t.innerHTML = `${ic(genre === 'ok' ? 'ok' : genre === 'erreur' ? 'croix' : 'info')}<span></span>`;
  t.querySelector('span').textContent = texte;
  z.append(t);
  setTimeout(() => { t.classList.add('part'); setTimeout(() => t.remove(), 300); }, 3500);
}

// ---------- Fenêtres ----------
const pile = [];
export function fenetre(titre, corpsHtml, { large = false } = {}) {
  const d = document.createElement('dialog');
  d.className = `fen${large ? ' large' : ''}`;
  d.innerHTML = `<div class="fen-tete"><h2></h2><button class="btn-ic" data-fermer aria-label="Fermer">${ic('fermer')}</button></div><div class="fen-corps">${corpsHtml}</div>`;
  d.querySelector('h2').textContent = titre;
  document.body.append(d);
  d.addEventListener('click', (e) => { if (e.target.closest('[data-fermer]') || e.target === d) fermerFenetre(d); });
  d.addEventListener('close', () => { d.remove(); const i = pile.indexOf(d); if (i >= 0) pile.splice(i, 1); });
  d.showModal();
  pile.push(d);
  const premier = d.querySelector('.fen-corps input:not([type=hidden]):not([disabled]), .fen-corps select, .fen-corps textarea');
  if (premier) premier.focus();
  return d;
}
export function fermerFenetre(d = pile[pile.length - 1]) { if (d && d.open) d.close(); }

// Envoi d'un formulaire avec bouton bloqué pendant l'envoi et message d'erreur dans la fenêtre.
export function formulaire(racine, envoi) {
  const f = racine.tagName === 'FORM' ? racine : $('form', racine);
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const b = $('button[type=submit]', f); const er = $('.err', f);
    if (er) er.textContent = '';
    if (b) { b.disabled = true; b.classList.add('occupe'); }
    try { await envoi(new FormData(f), f); } catch (x) { if (er) er.textContent = x.message; else toast(x.message, 'erreur'); } finally { if (b) { b.disabled = false; b.classList.remove('occupe'); } }
  });
  return f;
}

// Confirmation avant une action sensible : action(valeurs) s'exécute dans la fenêtre ; une erreur y reste affichée.
// Avec motDePasse, l'action est confirmée par le mot de passe de la personne.
export function confirmerPuis(opts, action) {
  const d = fenetre(opts.titre, `<form class="pile">
      <p class="texte-conf">${opts.texte}</p>${opts.champs || ''}
      ${opts.motif ? `<div><label for="c-motif">${esc(opts.motif)}</label><textarea id="c-motif" name="motif" rows="2" maxlength="500" ${opts.motifRequis ? 'required' : ''}></textarea></div>` : ''}
      ${opts.motDePasse ? '<div><label for="c-mdp">Votre mot de passe, pour confirmer</label><input id="c-mdp" name="password" type="password" autocomplete="current-password" required></div>' : ''}
      <p class="err" role="alert"></p>
      <div class="actions"><button type="button" class="btn" data-fermer>Annuler</button><button type="submit" class="btn ${opts.danger ? 'danger' : 'primaire'}">${esc(opts.bouton || 'Confirmer')}</button></div></form>`);
  formulaire(d, async (fd) => { await action(Object.fromEntries(fd.entries())); fermerFenetre(d); });
  return d;
}

// ---------- Tableaux : recherche, tri, filtres, cartes sur téléphone ----------
// colonnes : [{ cle, titre, rendu(l), num, tri(l) }]
export function tableau(z, { colonnes, lignes, recherche = true, filtres = [], clic, vide = 'Aucune donnée.', pied = '', id = 't' }) {
  const etat = { q: '', tri: null, sens: 1, f: Object.fromEntries(filtres.map((f) => [f.cle, f.defaut ?? ''])) };
  z.innerHTML = `<div class="tb-outils">
      ${recherche ? `<label class="recherche">${ic('recherche')}<input type="search" placeholder="Rechercher…" aria-label="Rechercher dans le tableau" data-q></label>` : ''}
      ${filtres.map((f) => `<label class="filtre"><span>${esc(f.titre)}</span><select data-f="${esc(f.cle)}">${f.options.map(([v, t]) => `<option value="${esc(v)}" ${String(etat.f[f.cle]) === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`).join('')}
      <span class="tb-compte" data-compte></span></div>
    <div class="tb-zone"><table class="tb" id="${esc(id)}"><thead><tr>${colonnes.map((c, i) => `<th class="${c.num ? 'n' : ''}" data-i="${i}" tabindex="0" aria-sort="none">${esc(c.titre)}<span class="tri"></span></th>`).join('')}</tr></thead><tbody></tbody>${pied ? `<tfoot>${pied}</tfoot>` : ''}</table></div>`;
  const corps = $('tbody', z);
  const rendre = () => {
    const q = etat.q.toLowerCase();
    let l = lignes.filter((x) => filtres.every((f) => !etat.f[f.cle] || f.test(x, etat.f[f.cle])));
    if (q) l = l.filter((x) => colonnes.some((c) => String(c.texte ? c.texte(x) : x[c.cle] ?? '').toLowerCase().includes(q)));
    if (etat.tri !== null) {
      const c = colonnes[etat.tri];
      const v = (x) => (c.tri ? c.tri(x) : x[c.cle]);
      l = [...l].sort((a, b) => { const A = v(a), B = v(b); return (A > B ? 1 : A < B ? -1 : 0) * etat.sens; });
    }
    corps.innerHTML = l.length
      ? l.map((x, i) => `<tr class="${clic ? 'cliquable' : ''} ${x.annule ? 'barre' : ''}" data-r="${lignes.indexOf(x)}" ${clic ? 'tabindex="0"' : ''}>${colonnes.map((c) => `<td class="${c.num ? 'n' : ''} ${c.classe || ''}" data-l="${esc(c.titre)}">${c.rendu ? c.rendu(x) : esc(x[c.cle])}</td>`).join('')}</tr>`).join('')
      : `<tr class="vide"><td colspan="${colonnes.length}">${esc(q || filtres.some((f) => etat.f[f.cle] && etat.f[f.cle] !== (f.defaut ?? '')) ? 'Aucun résultat pour cette recherche.' : vide)}</td></tr>`;
    const cpt = $('[data-compte]', z);
    if (cpt) cpt.textContent = `${l.length} ligne${l.length > 1 ? 's' : ''}`;
  };
  $('[data-q]', z)?.addEventListener('input', (e) => { etat.q = e.target.value; rendre(); });
  $$('[data-f]', z).forEach((s) => s.addEventListener('change', () => { etat.f[s.dataset.f] = s.value; rendre(); }));
  const trier = (th) => {
    const i = +th.dataset.i;
    etat.sens = etat.tri === i ? -etat.sens : 1; etat.tri = i;
    $$('th', z).forEach((t) => t.setAttribute('aria-sort', 'none'));
    th.setAttribute('aria-sort', etat.sens > 0 ? 'ascending' : 'descending');
    rendre();
  };
  $$('th', z).forEach((th) => { th.onclick = () => trier(th); th.onkeydown = (e) => { if (e.key === 'Enter') trier(th); }; });
  if (clic) {
    corps.addEventListener('click', (e) => { const tr = e.target.closest('tr[data-r]'); if (tr && !e.target.closest('button,a')) clic(lignes[+tr.dataset.r]); });
    corps.addEventListener('keydown', (e) => { const tr = e.target.closest('tr[data-r]'); if (tr && e.key === 'Enter') clic(lignes[+tr.dataset.r]); });
  }
  rendre();
  return { rendre };
}

// En-tête de page façon logiciel de gestion : titre, sous-titre, actions.
export const entete = (titre, sous = '', actions = '') => `<div class="page-tete"><div><h1>${esc(titre)}</h1>${sous ? `<p class="sous">${sous}</p>` : ''}</div><div class="page-actions">${actions}</div></div>`;
export const etatVide = (titre, texte, action = '') => `<div class="etat-vide">${ic('documents')}<h3>${esc(titre)}</h3><p>${texte}</p>${action}</div>`;

// Animation douce d'un nombre (désactivée si l'utilisateur préfère moins de mouvement).
export function compter(el, cible, format = fcfa) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !cible) { el.textContent = format(cible); return; }
  const t0 = performance.now(), d = 600;
  const pas = (t) => { const k = Math.min(1, (t - t0) / d); el.textContent = format(cible * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(pas); };
  requestAnimationFrame(pas);
}
