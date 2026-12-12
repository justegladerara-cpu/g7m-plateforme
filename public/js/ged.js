// Gestion documentaire : pièces jointes sur chaque fiche et bibliothèque de tous les fichiers.
import { $, $$, esc, ic, api, toast, dfr, hfr, confirmerPuis, rafraichir, qs } from './commun.js';
import { tableau, entete } from './ui.js';
import { ctx, saisie, a } from './contexte.js';

const taille = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1).replace('.', ',')} Mo` : `${Math.max(1, Math.round(n / 1024))} Ko`);
const icone = (mime) => (mime === 'application/pdf' ? 'PDF' : mime.startsWith('image/') ? 'IMG' : mime.includes('sheet') || mime.includes('excel') ? 'XLS' : mime.includes('word') ? 'DOC' : 'FIC');
export const lienFichier = (f) => `/api/fichiers/${f.id}/contenu`;
const ACCEPT = '.pdf,.png,.jpg,.jpeg,.docx,.xlsx,.doc,.xls,.odt,.ods';

// Envoi d'un fichier : corps brut, nom dans l'en-tête, rattachement dans l'adresse.
export async function envoyerFichier(fichier, params) {
  if (fichier.size > 10 * 1024 * 1024) throw new Error(`« ${fichier.name} » dépasse 10 Mo`);
  const r = await fetch(`/api/fichiers?${qs(params)}`, { method: 'POST', headers: { 'content-type': 'application/octet-stream', 'x-g7m': '1', 'x-nom': encodeURIComponent(fichier.name) }, body: fichier, credentials: 'same-origin' });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erreur || `Erreur ${r.status}`);
  return j;
}

// Composant « Pièces jointes » : liste, ajout et retrait, sur une fiche (facture, chèque, pièce de caisse…).
export async function piecesJointes(z, opts) {
  const { cible_type, cible_id, cible_libelle = '', tiers = '', categories = null, titre = 'Pièces jointes' } = opts;
  const r = await api(`/api/fichiers?${qs({ cible_type, cible_id })}`);
  const cats = Object.entries(r.categories).filter(([k]) => !categories || categories.includes(k) || k === 'autre');
  const peutRetirer = (f) => saisie() && (a('admin') || a('valider') || f.ajoute_par === ctx.moi.nom);
  z.innerHTML = `<div class="carte pj"><div class="carte-tete"><h2>${esc(titre)}</h2><small>${r.fichiers.length} fichier${r.fichiers.length > 1 ? 's' : ''}</small></div>
    ${r.fichiers.length ? `<ul class="fichiers">${r.fichiers.map((f) => `<li><a href="${lienFichier(f)}" target="_blank" rel="noopener"><span class="fic-type">${icone(f.mime)}</span><span class="fic-txt"><b>${esc(f.nom)}</b><small>${esc(r.categories[f.categorie] || f.categorie)} · ${taille(f.taille)} · ${esc(f.ajoute_par || '')} · ${hfr(f.created_at)}</small></span></a>${peutRetirer(f) ? `<button class="btn-ic" data-retirer="${f.id}" data-nom="${esc(f.nom)}" aria-label="Retirer ${esc(f.nom)}">${ic('fermer')}</button>` : ''}</li>`).join('')}</ul>` : '<p class="vide-court">Aucun fichier joint pour le moment.</p>'}
    ${saisie() ? `<form class="pj-ajout"><select name="categorie" aria-label="Type de document">${cats.map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select>
      <label class="btn petit fic-choix">${ic('plus')}<span>Joindre un fichier</span><input type="file" name="f" accept="${ACCEPT}" multiple hidden></label></form>
      <p class="aide">PDF, photo (JPG, PNG), Word ou Excel, 10 Mo au maximum. Un fichier n’est jamais effacé : il peut être retiré avec un motif.</p>` : ''}</div>`;
  const f = $('.pj-ajout', z);
  if (f) {
    $('input[type=file]', f).onchange = async (e) => {
      const lab = $('.fic-choix span', f);
      for (const fic of e.target.files) {
        lab.textContent = `Envoi de ${fic.name}…`;
        try { await envoyerFichier(fic, { categorie: f.categorie.value, cible_type, cible_id, cible_libelle, tiers }); toast(`${fic.name} joint`); } catch (x) { toast(x.message, 'erreur'); }
      }
      piecesJointes(z, opts);
    };
  }
  $$('[data-retirer]', z).forEach((b) => (b.onclick = () => confirmerPuis({ titre: `Retirer ${b.dataset.nom}`, texte: 'Le fichier sera masqué, avec votre motif. Il reste conservé et tracé dans le journal d’audit.', motif: 'Motif', motifRequis: true, danger: true, bouton: 'Retirer' },
    async (v) => { await api(`/api/fichiers/${b.dataset.retirer}/retirer`, { method: 'POST', body: v }); toast('Fichier retiré'); piecesJointes(z, opts); })));
}

// Bibliothèque : tous les fichiers, filtres par type, rattachement, année.
const LIENS = { document: (id) => `#/compta/pieces/${id}`, facture: (id) => `#/compta/factures/${id}`, ff: (id) => `#/compta/fournisseurs-factures/${id}`, cheque: (id) => `#/compta/cheques/${id}` };
export async function vueDocuments(z) {
  const r = await api('/api/fichiers');
  const annees = [...new Set(r.fichiers.map((f) => f.annee).filter(Boolean))].sort().reverse();
  z.innerHTML = `${entete('Documents', `Toutes les pièces jointes de la Comptabilité : justificatifs, factures, chèques scannés, relevés, contrats. Stockage : ${r.stockage === 'github' ? 'dépôt GitHub privé des archives' : 'base de données de la plateforme'}.`,
    saisie() ? `<label class="btn primaire fic-choix">${ic('plus')}<span>Ajouter un document</span><input type="file" id="ajout-doc" multiple hidden accept="${ACCEPT}"></label>` : '')}
    <div class="carte" id="tdocs"></div>`;
  tableau($('#tdocs'), {
    lignes: r.fichiers, vide: 'Aucun document pour le moment. Les fichiers joints aux factures, chèques et pièces de caisse apparaîtront ici.',
    clic: (f) => window.open(lienFichier(f), '_blank', 'noopener'),
    filtres: [
      { cle: 'categorie', titre: 'Type', options: [['', 'Tous'], ...Object.entries(r.categories)], test: (f, v) => f.categorie === v },
      { cle: 'cible', titre: 'Rattaché à', options: [['', 'Tout'], ['libre', 'Non rattaché'], ...Object.entries(r.cibles)], test: (f, v) => (v === 'libre' ? !f.cible_type : f.cible_type === v) },
      ...(annees.length > 1 ? [{ cle: 'annee', titre: 'Année', options: [['', 'Toutes'], ...annees.map((x) => [x, x])], test: (f, v) => String(f.annee) === String(v) }] : []),
    ],
    colonnes: [
      { titre: 'Document', cle: 'nom', rendu: (f) => `<span class="fic-ligne"><span class="fic-type">${icone(f.mime)}</span><b>${esc(f.nom)}</b></span>` },
      { titre: 'Type', cle: 'categorie', texte: (f) => r.categories[f.categorie], rendu: (f) => esc(r.categories[f.categorie] || f.categorie) },
      { titre: 'Rattaché à', texte: (f) => `${r.cibles[f.cible_type] || ''} ${f.cible_libelle}`, rendu: (f) => (f.cible_type ? `${LIENS[f.cible_type] ? `<a href="${LIENS[f.cible_type](f.cible_id)}">` : ''}${esc(r.cibles[f.cible_type] || f.cible_type)}${f.cible_libelle ? ` ${esc(f.cible_libelle)}` : ''}${LIENS[f.cible_type] ? '</a>' : ''}` : '<small>—</small>') },
      { titre: 'Tiers', cle: 'tiers' },
      { titre: 'Taille', cle: 'taille', num: true, rendu: (f) => taille(f.taille) },
      { titre: 'Ajouté', cle: 'created_at', rendu: (f) => `${dfr(f.created_at)}<small class="bloc">${esc(f.ajoute_par || '')}</small>` },
    ],
  });
  const inp = $('#ajout-doc', z);
  if (inp) inp.onchange = () => {
    const fichiers = [...inp.files];
    if (!fichiers.length) return;
    confirmerPuis({ titre: 'Ajouter des documents', texte: `${fichiers.length} fichier${fichiers.length > 1 ? 's' : ''} sélectionné${fichiers.length > 1 ? 's' : ''}.`, bouton: 'Envoyer',
      champs: `<div><label for="c-cat">Type de document</label><select id="c-cat" name="categorie">${Object.entries(r.categories).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></div>
        <div><label for="c-tiers">Tiers concerné (facultatif)</label><input id="c-tiers" name="tiers" maxlength="150"></div><div><label for="c-desc">Description (facultatif)</label><input id="c-desc" name="description" maxlength="300"></div>` },
    async (v) => {
      for (const fic of fichiers) await envoyerFichier(fic, v);
      toast(`${fichiers.length} document${fichiers.length > 1 ? 's' : ''} ajouté${fichiers.length > 1 ? 's' : ''}`);
      rafraichir();
    });
    inp.value = '';
  };
}
