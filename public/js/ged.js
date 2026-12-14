// Gestion documentaire : pièces jointes sur chaque fiche et bibliothèque de tous les fichiers.
import { $, $$, esc, ic, api, toast, dfr, hfr, confirmerPuis, rafraichir, qs, fenetre, fermerFenetre, formulaire, champ, ligne } from './commun.js';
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

// Tout ce à quoi un document peut être rattaché : pièces et bons de caisse, factures, chèques.
export async function chargerCibles() {
  const ok = (p) => p.catch(() => null);
  const [docs, mv, fac, ff, ch] = await Promise.all([ok(api('/api/documents')), ok(api('/api/mouvements?du=2000-01-01&au=2100-12-31')), ok(api('/api/factures')), ok(api('/api/fournisseurs-factures')), ok(api('/api/cheques'))]);
  const l = [];
  for (const m of mv?.lignes || []) l.push({ type: 'mouvement', id: m.id, numero: m.numero, libelle: `${m.numero} · ${m.libelle}${m.annule ? ' (annulé)' : ''}`, tiers: m.tiers || '', groupe: 'Bons de caisse (BE / BS)' });
  for (const d of docs || []) l.push({ type: 'document', id: d.id, numero: d.numero, libelle: `${d.numero} · ${d.objet || ''}`, tiers: d.tiers || '', groupe: 'Pièces de caisse' });
  for (const f of fac || []) l.push({ type: 'facture', id: f.id, numero: f.numero || '', libelle: `${f.numero || 'Brouillon'} · ${f.client}`, tiers: f.client, groupe: 'Factures clients' });
  for (const f of ff || []) l.push({ type: 'ff', id: f.id, numero: f.numero, ref: f.reference, libelle: `${f.numero} · ${f.fournisseur} (réf. ${f.reference})`, tiers: f.fournisseur, groupe: 'Factures fournisseurs' });
  for (const c of ch?.cheques || []) l.push({ type: 'cheque', id: c.id, numero: c.numero, libelle: `Chèque n° ${c.numero} · ${c.nom_tiers}`, tiers: c.nom_tiers, groupe: 'Chèques' });
  return l;
}
const cleCible = (x) => (x ? `${x.type}:${x.id}` : '');
export const optionsCibles = (liste, sel = '') => `<option value="">Non rattaché</option>${[...new Set(liste.map((x) => x.groupe))].map((g) => `<optgroup label="${esc(g)}">${liste.filter((x) => x.groupe === g).map((x) => `<option value="${cleCible(x)}" ${cleCible(x) === sel ? 'selected' : ''}>${esc(x.libelle.slice(0, 90))}</option>`).join('')}</optgroup>`).join('')}`;
// Le nom du fichier scanné donne souvent le numéro de la pièce (ex. « BS-0012 signé.pdf ») : on le reconnaît.
const normNum = (t) => String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export function devinerCible(nom, liste) {
  const n = normNum(nom);
  const trouves = liste.filter((x) => (x.numero && normNum(x.numero).length >= 4 && n.includes(normNum(x.numero))) || (x.ref && normNum(x.ref).length >= 4 && n.includes(normNum(x.ref))));
  trouves.sort((a, b) => normNum(b.numero).length - normNum(a.numero).length);
  return trouves[0] || null;
}
const categorieDe = (cible, nom) => (cible?.type === 'mouvement' || cible?.type === 'document' ? 'piece_caisse' : cible?.type === 'cheque' ? 'recto' : cible?.type === 'facture' || cible?.type === 'ff' ? 'facture' : /releve|relevé/i.test(nom) ? 'releve' : /contrat/i.test(nom) ? 'contrat' : 'justificatif');

// Import de plusieurs fichiers d'un coup : chaque fichier reçoit son type et sa pièce de rattachement, devinés puis modifiables.
export async function importerFichiers(fichiers, { categories, cible = null } = {}) {
  const liste = await chargerCibles();
  const cats = Object.entries(categories);
  const lignes = fichiers.map((f) => { const c = cible || devinerCible(f.name, liste); return { f, c, cat: categorieDe(c, f.name) }; });
  const d = fenetre(`Importer ${fichiers.length} document${fichiers.length > 1 ? 's' : ''}`, `<form class="pile">
    <p class="aide">Pour chaque fichier, vérifiez le type et la pièce à laquelle il se rattache. Quand le nom du fichier contient un numéro (BS-0012, DD-2026-0003, n° de facture…), la pièce est trouvée automatiquement.</p>
    <div class="grille"><div><label for="tous-cat">Type pour tous</label><select id="tous-cat"><option value="">—</option>${cats.map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></div>
      <div><label for="tous-cib">Rattacher tous à</label><select id="tous-cib"><option value="-">—</option>${optionsCibles(liste)}</select></div></div>
    <div class="tb-zone"><table class="tb mini imp-table"><thead><tr><th>Fichier</th><th>Type</th><th>Rattaché à</th><th></th></tr></thead><tbody>
    ${lignes.map((l, i) => `<tr data-i="${i}"><td data-l="Fichier"><b>${esc(l.f.name)}</b><small class="bloc">${taille(l.f.size)}${l.c && !cible ? ' · pièce reconnue' : ''}</small></td>
      <td data-l="Type"><select data-cat aria-label="Type de ${esc(l.f.name)}">${cats.map(([k, v]) => `<option value="${k}" ${k === l.cat ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></td>
      <td data-l="Rattaché à"><select data-cib aria-label="Rattachement de ${esc(l.f.name)}">${optionsCibles(liste, cleCible(l.c))}</select></td><td data-l="" class="etat-envoi"></td></tr>`).join('')}</tbody></table></div>
    ${champ('description', 'Description commune (facultatif)', 'maxlength="300"')}
    <p class="err" role="alert"></p><div class="actions"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn primaire" type="submit">Importer</button></div></form>`, { large: true });
  $('#tous-cat', d).onchange = (e) => { if (e.target.value) $$('[data-cat]', d).forEach((s) => (s.value = e.target.value)); };
  $('#tous-cib', d).onchange = (e) => { if (e.target.value !== '-') $$('[data-cib]', d).forEach((s) => (s.value = e.target.value)); };
  return new Promise((fini) => {
    formulaire(d, async (fd) => {
      let ok = 0; const erreurs = [];
      for (const tr of $$('tbody tr', d)) {
        const l = lignes[+tr.dataset.i];
        if (l.fait) continue;
        const [type, id] = ($('[data-cib]', tr).value || ':').split(':');
        const x = liste.find((y) => y.type === type && String(y.id) === id);
        const etat = $('.etat-envoi', tr);
        etat.textContent = 'Envoi…';
        try {
          await envoyerFichier(l.f, { categorie: $('[data-cat]', tr).value, cible_type: x?.type, cible_id: x?.id, cible_libelle: x ? x.libelle.split(' · ')[0] : '', tiers: x?.tiers || '', description: fd.get('description') || '' });
          l.fait = true; ok++; etat.innerHTML = `<span class="badge b-valide">Importé</span>`;
        } catch (e) { erreurs.push(`${l.f.name} : ${e.message}`); etat.innerHTML = `<span class="badge b-rejete">Erreur</span>`; }
      }
      if (erreurs.length) throw new Error(`${ok} importé${ok > 1 ? 's' : ''}. ${erreurs.join(' ; ')}`);
      fermerFenetre(d); toast(`${ok} document${ok > 1 ? 's' : ''} importé${ok > 1 ? 's' : ''} et classé${ok > 1 ? 's' : ''}`); fini(ok);
    });
  });
}

// Fiche d'un document : ouvrir, reclasser, retirer.
async function ficheDocument(f, r) {
  const liste = saisie() ? await chargerCibles() : [];
  const d = fenetre(f.nom, `<form class="pile">
    <p><a class="btn" href="${lienFichier(f)}" target="_blank" rel="noopener">${ic('documents')}Ouvrir le document</a> <a class="btn" href="${lienFichier(f)}?telecharger=1">${ic('export')}Télécharger</a></p>
    <p class="aide">${taille(f.taille)} · ajouté le ${hfr(f.created_at)} par ${esc(f.ajoute_par || '')}</p>
    ${saisie() ? `<div class="grille"><div><label for="d-cat">Type</label><select id="d-cat" name="categorie">${Object.entries(r.categories).map(([k, v]) => `<option value="${k}" ${k === f.categorie ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></div>
      <div><label for="d-cib">Rattaché à</label><select id="d-cib" name="cible">${optionsCibles(liste, f.cible_type ? `${f.cible_type}:${f.cible_id}` : '')}</select></div></div>
      <div class="grille">${champ('tiers', 'Tiers', `maxlength="150" value="${esc(f.tiers || '')}"`)}${champ('description', 'Description', `maxlength="300" value="${esc(f.description || '')}"`)}</div>
      <p class="err" role="alert"></p><div class="actions"><button type="button" class="btn danger-l" id="d-ret">Retirer</button><button type="button" class="btn" data-fermer>Fermer</button><button class="btn primaire" type="submit">Enregistrer le classement</button></div>`
    : `<dl class="det">${ligne('Type', esc(r.categories[f.categorie] || f.categorie))}${ligne('Rattaché à', esc(`${r.cibles[f.cible_type] || ''} ${f.cible_libelle || ''}`))}${ligne('Tiers', esc(f.tiers))}</dl>`}</form>`, { large: true });
  if (!saisie()) return;
  formulaire(d, async (fd) => {
    const [type, id] = (fd.get('cible') || ':').split(':');
    const x = liste.find((y) => y.type === type && String(y.id) === id);
    await api(`/api/fichiers/${f.id}`, { method: 'PUT', body: { categorie: fd.get('categorie'), cible_type: x ? x.type : '', cible_id: x?.id, cible_libelle: x ? x.libelle.split(' · ')[0] : '', tiers: fd.get('tiers'), description: fd.get('description') } });
    fermerFenetre(d); toast('Classement enregistré'); rafraichir();
  });
  $('#d-ret', d).onclick = () => confirmerPuis({ titre: `Retirer ${f.nom}`, texte: 'Le fichier sera masqué, avec votre motif. Il reste conservé et tracé dans le journal d’audit.', motif: 'Motif', motifRequis: true, danger: true, bouton: 'Retirer' },
    async (v) => { await api(`/api/fichiers/${f.id}/retirer`, { method: 'POST', body: v }); fermerFenetre(d); toast('Fichier retiré'); rafraichir(); });
}

// Bibliothèque : tous les fichiers, filtres par type, rattachement, année.
const LIENS = { document: (id) => `#/compta/pieces/${id}`, facture: (id) => `#/compta/factures/${id}`, ff: (id) => `#/compta/fournisseurs-factures/${id}`, cheque: (id) => `#/compta/cheques/${id}` };
export async function vueDocuments(z) {
  const r = await api('/api/fichiers');
  const annees = [...new Set(r.fichiers.map((f) => f.annee).filter(Boolean))].sort().reverse();
  z.innerHTML = `${entete('Documents', `Pièces de caisse signées, justificatifs, factures, chèques scannés, relevés, contrats. Importez plusieurs fichiers d’un coup : chacun est classé et rattaché à sa pièce. Stockage : ${r.stockage === 'github' ? 'dépôt GitHub privé des archives' : 'base de données de la plateforme'}.`,
    saisie() ? `<label class="btn primaire fic-choix">${ic('plus')}<span>Importer des documents</span><input type="file" id="ajout-doc" multiple hidden accept="${ACCEPT}"></label>` : '')}
    <div class="carte" id="tdocs"></div>`;
  tableau($('#tdocs'), {
    lignes: r.fichiers, vide: 'Aucun document pour le moment. Les fichiers joints aux factures, chèques et pièces de caisse apparaîtront ici.',
    clic: (f) => ficheDocument(f, r),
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
  if (inp) inp.onchange = async () => {
    const fichiers = [...inp.files];
    inp.value = '';
    if (fichiers.length && await importerFichiers(fichiers, { categories: r.categories })) rafraichir();
  };
}
