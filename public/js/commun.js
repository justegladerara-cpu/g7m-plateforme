// Outils communs aux écrans de la Comptabilité (ventes, achats, trésorerie, documents, fiscalité).
import { $, $$, esc, ic, api, toast, fcfa, nb, dfr, hfr, auj, fenetre, fermerFenetre, formulaire, confirmerPuis } from './ui.js';
import { ctx, a, direction } from './contexte.js';

export const rafraichir = () => window.dispatchEvent(new Event('g7m:rafraichir'));
export const qs = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v !== undefined && v !== null)).toString();
export const ligne = (k, v) => (v || v === 0 ? `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>` : '');
export const champ = (id, lib, attrs = '', aide = '') => `<div><label for="${id}">${lib}</label><input id="${id}" name="${id}" ${attrs}>${aide ? `<p class="aide">${aide}</p>` : ''}</div>`;
export const zone = (id, lib, attrs = '') => `<div><label for="${id}">${lib}</label><textarea id="${id}" name="${id}" rows="2" ${attrs}></textarea></div>`;
export const choix = (id, lib, options, sel = '', attrs = '') => `<div><label for="${id}">${lib}</label><select id="${id}" name="${id}" ${attrs}>${options.map(([k, v]) => `<option value="${esc(k)}" ${String(k) === String(sel) ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></div>`;
export const dateChamp = (id = 'date', lib = 'Date', val = auj(), max = auj()) => champ(id, lib, `type="date" value="${esc(val)}" ${max ? `max="${max}"` : ''} required`);

// États (factures, chèques, échéances) : libellés communs, couleurs dans app.css (.b-<état>).
export const ETATS = {
  brouillon: 'Brouillon', en_attente: 'En attente de validation', emise: 'Émise', partiellement_payee: 'Partiellement payée', payee: 'Payée', en_retard: 'En retard', annulee: 'Annulée',
  validee: 'Validée', rejetee: 'Rejetée', reglee: 'Réglée', partiellement_reglee: 'Partiellement réglée',
  recu: 'Reçu', emis: 'Émis', depose: 'Déposé en banque', encaisse: 'Encaissé', rejete: 'Rejeté', annule: 'Annulé',
  declaree: 'Déclarée', proche: 'Échéance proche', a_venir: 'À venir', paye: 'Payée', a_payer: 'À payer', partiel: 'Partiel', sans_objet: 'Sans objet', execute: 'Exécuté', valide: 'Validé',
};
export const etat = (s, txt) => `<span class="badge b-${esc(s)}">${esc(txt || ETATS[s] || s)}</span>`;
export const MODES = { especes: 'Espèces', cheque: 'Chèque', virement: 'Virement bancaire', mobile_money: 'Mobile Money', carte: 'Carte bancaire', autre: 'Autre' };

// Données de référence, gardées le temps d'une session de page.
const cache = {};
export const plan = async () => (cache.plan ||= await api('/api/compta/plan'));
export const banques = async () => (await api('/api/banques'));
export const oublier = (k) => { delete cache[k]; };
export async function optionsComptes(test, sel) {
  const p = await plan();
  return p.filter((c) => test(c.numero)).map((c) => `<option value="${esc(c.numero)}" ${c.numero === sel ? 'selected' : ''}>${esc(c.numero)} · ${esc(c.intitule)}</option>`).join('');
}
export async function optionsBanques(sel, { vide = false } = {}) {
  const b = (await banques()).banques.filter((x) => x.actif);
  return `${vide ? '<option value="">Choisir…</option>' : ''}${b.map((x) => `<option value="${x.id}" ${String(x.id) === String(sel) ? 'selected' : ''}>${esc(x.nom)}${x.numero_compte ? ` · ${esc(x.numero_compte)}` : ''}</option>`).join('')}`;
}

// Historique d'une pièce (création, avis, émission…).
export const historique = (lignes) => `<ol class="histo">${lignes.map((h) => `<li class="${h.cls || ''}">${ic(h.ic)}<div><span>${h.t}</span>${h.at ? `<small>${hfr(h.at)}</small>` : ''}</div></li>`).join('')}</ol>`;
export const avisHisto = (validations) => validations.map((v) => ({ ic: v.decision === 'valide' ? 'ok' : 'croix', cls: v.decision, t: `${v.decision === 'valide' ? 'Validée et signée' : 'Rejetée'} par ${esc(v.nom)}${v.fonction ? ` (${esc(v.fonction)})` : ''}${v.commentaire ? ` · « ${esc(v.commentaire)} »` : ''}`, at: v.at }));

// Boutons Valider / Rejeter de la Direction, avec mot de passe.
export function lierAvis(z, { url, objet, montant, peut, apres }) {
  if (!peut) return;
  $('#bval', z).onclick = () => confirmerPuis({ titre: `Valider ${objet}`, texte: `Votre validation${montant ? ` de <b>${fcfa(montant)}</b>` : ''} sera enregistrée à votre nom, avec votre signature scannée.`, motif: 'Commentaire (facultatif)', motDePasse: true, bouton: 'Je valide et je signe' },
    async (v) => { await api(url, { method: 'POST', body: { decision: 'valide', commentaire: v.motif, password: v.password } }); toast('Validation enregistrée'); apres(); });
  $('#brej', z).onclick = () => confirmerPuis({ titre: `Rejeter ${objet}`, texte: 'Le motif est transmis à la comptabilité et reste dans l’historique.', motif: 'Motif du rejet', motifRequis: true, motDePasse: true, danger: true, bouton: 'Rejeter' },
    async (v) => { await api(url, { method: 'POST', body: { decision: 'rejete', commentaire: v.motif, password: v.password } }); toast('Rejet enregistré'); apres(); });
}
export const boutonsAvis = (peut) => (peut ? `<button class="btn danger-l" id="brej">Rejeter</button><button class="btn primaire" id="bval">${ic('ok')}Valider et signer</button>` : '');
export const peutDonnerAvis = (obj, statutAttendu = 'en_attente') => direction() && obj.statut === statutAttendu && obj.created_by !== ctx.moi.id && !obj.validations.some((v) => v.user_id === ctx.moi.id);
export const direction_ou_admin = () => a('valider') || a('admin');

// Bloc de vérification publique (code + QR).
export const blocVerif = (code) => (code ? `<div class="carte verif"><h2>Vérification publique</h2><img src="/qr/${esc(code)}.svg" alt="QR code de vérification" width="112" height="112"><p>Code <b class="code">${esc(code)}</b></p><a href="/v/${esc(code)}" target="_blank" rel="noopener" class="lien">Ouvrir la page de vérification</a></div>` : '');

export { $, $$, esc, ic, api, toast, fcfa, nb, dfr, hfr, auj, fenetre, fermerFenetre, formulaire, confirmerPuis };

// Question oui / non dans une fenêtre de l'application (jamais de boîte du navigateur). Renvoie true si la personne confirme.
export function ouiNon(titre, texteHtml, bouton = 'Confirmer') {
  return new Promise((res) => {
    let ok = false;
    const d = fenetre(titre, `<div class="pile"><p class="texte-conf">${texteHtml}</p><div class="actions"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn primaire" data-oui>${esc(bouton)}</button></div></div>`);
    d.querySelector('[data-oui]').onclick = () => { ok = true; fermerFenetre(d); };
    d.addEventListener('close', () => res(ok));
  });
}
