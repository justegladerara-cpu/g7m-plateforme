// Ventes et achats : clients, factures clients et paiements, fournisseurs, factures fournisseurs et règlements, registre des dépenses.
import {
  $, $$, esc, ic, api, toast, fcfa, nb, dfr, auj, fenetre, fermerFenetre, formulaire, confirmerPuis,
  rafraichir, ligne, champ, choix, dateChamp, etat, ETATS, MODES, optionsComptes, optionsBanques,
  historique, avisHisto, lierAvis, boutonsAvis, peutDonnerAvis, direction_ou_admin, blocVerif, ouiNon,
} from './commun.js';
import { tableau, entete, entierChamp, hfr } from './ui.js';
import { ctx, saisie, direction, aller } from './contexte.js';
import { piecesJointes, lienFichier } from './ged.js';

export const ORIGINE = (o) => (o === 'historique' ? '<span class="badge b-historique" title="Établie hors de GroupSystem, saisie a posteriori">Historique</span>' : '');
const ANNEES = () => { const y = new Date().getFullYear(); return Array.from({ length: y - 2025 + 1 }, (_, i) => String(y - i)); };
const MOIS_L = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
export const filtresPeriode = (cle) => [
  { cle: 'annee', titre: 'Année', options: [['', 'Toutes'], ...ANNEES().map((y) => [y, y])], test: (x, v) => String(x[cle] || '').startsWith(v) },
  { cle: 'mois', titre: 'Mois', options: [['', 'Tous'], ...MOIS_L.map((m, i) => [String(i + 1).padStart(2, '0'), m])], test: (x, v) => String(x[cle] || '').slice(5, 7) === v },
];
const F_ORIGINE = { cle: 'origine', titre: 'Origine', options: [['', 'Toutes'], ['nouvelle', 'Saisies dans GroupSystem'], ['historique', 'Historiques (reprise)']], test: (x, v) => (x.origine || 'nouvelle') === v };

const progres = (n, requis) => `<span class="progres" title="${n} sur ${requis}">${Array.from({ length: requis }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span> ${n}/${requis}`;
const aVous = (x) => direction() && x.statut === 'en_attente' && !x.deja_vote && x.created_by !== ctx.moi.id;

// ---------- Fiches clients et fournisseurs ----------
const TIERS = {
  client: { api: '/api/clients', titre: 'Clients', un: 'client', sous: 'Fiches clients, factures et soldes dus. Le solde se met à jour à chaque paiement.', route: '/compta/clients', solde: 'Reste dû', compte: '411' },
  fournisseur: { api: '/api/fournisseurs', titre: 'Fournisseurs', un: 'fournisseur', sous: 'Fiches fournisseurs, factures reçues et montants à régler.', route: '/compta/fournisseurs', solde: 'À régler', compte: '401' },
};
export const vueClients = (z) => vueTiers(z, 'client');
export const vueFournisseurs = (z) => vueTiers(z, 'fournisseur');
async function vueTiers(z, type) {
  const T = TIERS[type];
  const l = await api(T.api);
  const total = l.reduce((s, t) => s + (t.solde || 0), 0);
  z.innerHTML = `${entete(T.titre, T.sous, saisie() ? `<a class="btn" href="#/compta/import?type=${type}s">${ic('export')}Importer</a><button class="btn primaire" id="bnt">${ic('plus')}Nouveau ${T.un}</button>` : '')}
    <div class="resume"><div><small>Fiches actives</small><b>${l.filter((t) => t.actif).length}</b></div><div><small>Avec un solde</small><b>${l.filter((t) => t.solde > 0).length}</b></div><div class="fort"><small>${T.solde} au total</small><b>${fcfa(total)}</b></div></div>
    <div class="carte" id="ttiers"></div>`;
  if (saisie()) $('#bnt').onclick = () => formTiers(type);
  tableau($('#ttiers'), {
    lignes: l, vide: `Aucun ${T.un} enregistré. Créez la première fiche avec « Nouveau ${T.un} ».`,
    clic: (t) => aller(`${T.route}/${t.id}`),
    filtres: [{ cle: 'actif', titre: 'Fiches', defaut: '1', options: [['1', 'Actives'], ['0', 'Désactivées'], ['', 'Toutes']], test: (t, v) => String(t.actif) === v }],
    colonnes: [
      { titre: 'Code', cle: 'code', rendu: (t) => `<b>${esc(t.code)}</b>` },
      { titre: 'Nom', cle: 'nom', rendu: (t) => `${esc(t.nom)}${t.contact ? `<small class="bloc">${esc(t.contact)}</small>` : ''}` },
      { titre: 'NIU', cle: 'niu' }, { titre: 'Ville', cle: 'ville' }, { titre: 'Téléphone', cle: 'telephone' },
      { titre: 'Factures', cle: 'nb_factures', num: true },
      { titre: T.solde, cle: 'solde', num: true, rendu: (t) => (t.solde ? `<b>${nb(t.solde)}</b>` : '0') },
    ],
  });
}
function formTiers(type, t = null) {
  const T = TIERS[type];
  const v = (k) => esc(t?.[k] ?? '');
  const d = fenetre(t ? `${t.code} · ${t.nom}` : `Nouveau ${T.un}`, `<form class="pile">
    ${champ('nom', 'Nom ou raison sociale', `required maxlength="150" value="${v('nom')}"`)}
    <div class="grille">${champ('niu', 'NIU', `maxlength="40" value="${v('niu')}"`)}${champ('rccm', 'RCCM', `maxlength="60" value="${v('rccm')}"`)}${champ('delai_paiement', 'Délai de paiement (jours)', `type="number" min="0" max="365" value="${t ? t.delai_paiement : type === 'client' ? 45 : 30}"`)}</div>
    <div class="grille">${champ('adresse', 'Adresse', `maxlength="250" value="${v('adresse')}"`)}${champ('ville', 'Ville', `maxlength="80" value="${v('ville')}"`)}</div>
    <div class="grille">${champ('telephone', 'Téléphone', `maxlength="60" value="${v('telephone')}"`)}${champ('email', 'Email', `type="email" maxlength="150" value="${v('email')}"`)}${champ('contact', 'Personne à contacter', `maxlength="150" value="${v('contact')}"`)}</div>
    <div><label for="notes">Notes</label><textarea id="notes" name="notes" rows="2" maxlength="500">${v('notes')}</textarea></div>
    ${t ? `<label class="case"><input type="checkbox" name="actif" ${t.actif ? 'checked' : ''}> Fiche active</label>` : ''}
    <p class="err" role="alert"></p><div class="actions"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn primaire" type="submit">Enregistrer</button></div></form>`, { large: true });
  formulaire(d, async (fd) => {
    const b = Object.fromEntries(fd.entries());
    b.actif = t ? fd.get('actif') === 'on' : true;
    const r = await envoyerTiers(t ? `${T.api}/${t.id}` : T.api, t ? 'PUT' : 'POST', b);
    if (!r) return;
    fermerFenetre(d); toast(t ? 'Fiche enregistrée' : `Fiche ${r.code} créée`); if (!t) aller(`${T.route}/${r.id}`); else rafraichir();
  });
}
// Un doublon probable (même nom ou même NIU) est signalé : la personne confirme ou renonce, rien n'est fusionné en silence.
async function envoyerTiers(url, method, b) {
  try { return await api(url, { method, body: b }); } catch (e) {
    if (e.status !== 409) throw e;
    if (!(await ouiNon('Fiche déjà existante ?', `${esc(e.message)}<br>Enregistrer quand même une fiche distincte ?`, 'Oui, fiche distincte'))) return null;
    return api(url, { method, body: { ...b, forcer: true } });
  }
}
// Création rapide depuis un formulaire de facture : renvoie l'id créé.
function creerTiersRapide(type) {
  return new Promise((res) => {
    const d = fenetre(`Nouveau ${TIERS[type].un}`, `<form class="pile">${champ('nom', 'Nom ou raison sociale', 'required maxlength="150"')}<div class="grille">${champ('niu', 'NIU', 'maxlength="40"')}${champ('telephone', 'Téléphone', 'maxlength="60"')}</div>
      <p class="err" role="alert"></p><div class="actions"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn primaire" type="submit">Créer</button></div></form>`);
    formulaire(d, async (fd) => { const r = await envoyerTiers(TIERS[type].api, 'POST', Object.fromEntries(fd.entries())); if (!r) return; fermerFenetre(d); toast(`Fiche ${r.code} créée`); res(r.id); });
  });
}

// ---------- Fiche complète d'un client ou d'un fournisseur ----------
export const vueFicheClient = (z, o) => vueFicheTiers(z, 'client', +o.args[0]);
export const vueFicheFournisseur = (z, o) => vueFicheTiers(z, 'fournisseur', +o.args[0]);
const ACTIONS_H = { historique_saisie: 'Facture historique saisie', historique_importee: 'Importée', historique_modifiee: 'Facture historique corrigée', facture_historique: 'Facture historique saisie', facture: 'Facture créée', paiement: 'Paiement', paiement_historique: 'Paiement historique', paiement_annule: 'Paiement annulé', creee: 'Fiche créée', modifiee: 'Fiche modifiée', emise: 'Facture émise', soumise: 'Soumise à la Direction', validee: 'Validée', rejetee: 'Rejetée', annulee: 'Annulée', reglement: 'Règlement', reglement_historique: 'Règlement historique', enregistree: 'Facture enregistrée', fiche_importee: 'Fiche importée', fiche_modifiee: 'Fiche modifiée', brouillon_cree: 'Brouillon créé', brouillon_modifie: 'Brouillon modifié', soumise: 'Soumise à la Direction', reglement_annule: 'Règlement annulé' };
async function vueFicheTiers(z, type, id) {
  const T = TIERS[type];
  const r = await api(`${T.api}/${id}`);
  const t = r.tiers, tt = r.totaux, cl = type === 'client';
  const lienF = (f) => (cl ? `/compta/factures/${f.id}` : `/compta/fournisseurs-factures/${f.id}`);
  z.innerHTML = `<a class="retour" href="#${T.route}">${ic('retour')}${esc(T.titre)}</a>
    <div class="page-tete fiche-tete"><div><p class="surtitre">${cl ? 'Client' : 'Fournisseur'} · ${esc(t.code)}${t.actif ? '' : ' · fiche désactivée'}</p><h1>${esc(t.nom)}</h1></div>
      <div class="page-actions">${saisie() ? `<button class="btn" id="bmodt">Modifier la fiche</button>${cl ? `<button class="btn" id="bfh">${ic('plus')}Facture historique</button><button class="btn primaire" id="bfn">${ic('plus')}Nouvelle facture</button>` : `<button class="btn primaire" id="bffn">${ic('plus')}Enregistrer une facture</button>`}` : ''}</div></div>
    <div class="resume"><div><small>${cl ? 'Total facturé' : 'Total des factures'}</small><b>${fcfa(tt.facture)}</b></div><div><small>${cl ? 'Encaissé' : 'Réglé'}</small><b class="e">${fcfa(tt.encaisse)}</b></div>
      <div><small>${cl ? 'Factures impayées' : 'Factures à régler'}</small><b>${tt.impayees}${tt.en_retard ? ` <small class="s">dont ${tt.en_retard} en retard</small>` : ''}</b></div><div class="fort"><small>${cl ? 'Solde dû' : 'Reste à régler'}</small><b>${fcfa(tt.reste)}</b></div></div>
    ${tt.historique ? `<p class="aide">Dont ${fcfa(tt.historique)} de factures historiques (établies avant GroupSystem et saisies a posteriori).</p>` : ''}
    <div class="fiche"><div>
      <div class="carte"><div class="carte-tete"><h2>${cl ? 'Factures' : 'Factures reçues'}</h2></div><div id="tff-t"></div></div>
      <div class="carte"><div class="carte-tete"><h2>${cl ? 'Paiements reçus' : 'Règlements'}</h2></div><div id="tpa-t"></div></div>
      <div class="carte"><div class="carte-tete"><h2>Documents associés</h2></div>${r.fichiers.length ? `<ul class="liste-docs">${r.fichiers.map((f) => `<li><a href="${lienFichier(f)}" target="_blank" rel="noopener">${ic('documents')}${esc(f.nom)}</a> <small>${esc(f.cible_libelle || f.categorie || '')} · ${hfr(f.created_at)}</small></li>`).join('')}</ul>` : '<p class="vide-court">Aucun document. Joignez les pièces depuis chaque facture.</p>'}</div></div>
      <div class="colonne"><div class="carte"><h2>Coordonnées</h2><dl class="det">${ligne('Code', esc(t.code))}${ligne('NIU', esc(t.niu))}${ligne('RCCM', esc(t.rccm))}${ligne('Adresse', esc(t.adresse))}${ligne('Ville', esc(t.ville))}${ligne('Téléphone', esc(t.telephone))}${ligne('Email', esc(t.email))}${ligne('Contact', esc(t.contact))}${ligne('Délai de paiement', `${t.delai_paiement} jours`)}${ligne('Compte', esc(t.compte || T.compte))}${ligne('Notes', esc(t.notes))}</dl></div>
        <div class="carte"><h2>Historique</h2>${historique(r.historique.slice(0, 60).map((h) => ({ ic: /annul|rejet/.test(h.action) ? 'croix' : /paiement|reglement/.test(h.action) ? 'caisse' : 'documents', t: `<b>${esc(ACTIONS_H[h.action] || h.action.replace(/_/g, ' '))}</b> · ${esc(h.objet || '')}${h.detail ? `<small class="bloc">${esc(h.detail)}</small>` : ''}${h.nom ? `<small class="bloc">par ${esc(h.nom)}</small>` : ''}`, at: h.at })))}</div></div></div>`;
  tableau($('#tff-t', z), {
    lignes: r.factures, id: 'tft', clic: (f) => aller(lienF(f)), vide: 'Aucune facture.',
    filtres: [...filtresPeriode('date'), F_ORIGINE, { cle: 'etat', titre: 'Statut', options: [['', 'Tous'], ['impaye', 'Non soldées'], ['solde', 'Soldées']], test: (f, v) => (v === 'impaye' ? f.reste > 0 && ['emise', 'validee'].includes(f.statut) : f.reste === 0) }],
    colonnes: [
      { titre: 'N°', cle: 'numero', rendu: (f) => `<b>${esc(f.numero || 'Brouillon')}</b> ${ORIGINE(f.origine)}${f.reference ? `<small class="bloc">Réf. ${esc(f.reference)}</small>` : ''}` },
      { titre: 'Date', cle: 'date', rendu: (f) => dfr(f.date) }, { titre: 'Objet', cle: 'objet' },
      { titre: 'Montant', cle: 'total_ttc', num: true, rendu: (f) => nb(f.total_ttc) }, { titre: 'Reste', cle: 'reste', num: true, rendu: (f) => (f.reste ? `<b>${nb(f.reste)}</b>` : '0') },
      { titre: 'Statut', cle: 'etat', texte: (f) => ETATS[f.etat], rendu: (f) => etat(f.etat) },
    ],
  });
  tableau($('#tpa-t', z), {
    lignes: r.paiements, id: 'tpt', clic: (p) => aller(lienF({ id: p.facture_id })), vide: cl ? 'Aucun paiement reçu.' : 'Aucun règlement.',
    filtres: [...filtresPeriode('date'), F_ORIGINE],
    colonnes: [
      { titre: 'N°', cle: 'numero', rendu: (p) => `<b>${esc(p.numero)}</b> ${ORIGINE(p.origine)}` }, { titre: 'Date', cle: 'date', rendu: (p) => dfr(p.date) },
      { titre: 'Facture', cle: 'facture' }, { titre: 'Mode', cle: 'mode', rendu: (p) => esc(MODES[p.mode] || p.mode) }, { titre: 'Référence', cle: 'reference' },
      { titre: 'Montant', cle: 'montant', num: true, rendu: (p) => `${nb(p.montant)}${p.annule ? ` ${etat('annule')}` : ''}` },
    ],
  });
  if ($('#bmodt', z)) $('#bmodt', z).onclick = () => formTiers(type, t);
  if ($('#bfn', z)) $('#bfn', z).onclick = () => formFacture(null, { client_id: t.id });
  if ($('#bfh', z)) $('#bfh', z).onclick = () => formFacture(null, { client_id: t.id, historique: true });
  if ($('#bffn', z)) $('#bffn', z).onclick = () => formFF({ fournisseur_id: t.id });
}

// ---------- Factures clients ----------
const ONGLETS_FAC = [['', 'Toutes'], ['brouillon', 'Brouillons'], ['en_attente', 'À valider'], ['impayee', 'Impayées'], ['en_retard', 'En retard'], ['payee', 'Payées'], ['annulee', 'Annulées']];
const testFac = (f, k) => (!k ? true : k === 'impayee' ? ['emise', 'partiellement_payee', 'en_retard'].includes(f.etat) : f.etat === k);
export async function vueFactures(z, { q }) {
  const l = await api('/api/factures');
  let onglet = q.get('etat') ?? (direction() && l.some(aVous) ? 'en_attente' : '');
  const emises = l.filter((f) => !['brouillon', 'en_attente', 'annulee'].includes(f.etat));
  z.innerHTML = `${entete('Factures clients', 'Brouillon, validation par la Direction, émission avec numéro définitif et QR de vérification, puis paiements en une ou plusieurs fois.',
    saisie() ? `<a class="btn" href="#/compta/import?type=factures">${ic('export')}Importer</a><button class="btn" id="bfh">${ic('plus')}Facture historique</button><button class="btn primaire" id="bnf">${ic('plus')}Nouvelle facture</button>` : '')}
    <div class="resume"><div><small>Facturé (émis)</small><b>${fcfa(emises.reduce((s, f) => s + f.total_ttc, 0))}</b></div><div><small>Encaissé</small><b class="e">${fcfa(emises.reduce((s, f) => s + f.montant_paye, 0))}</b></div>
      <div><small>En retard</small><b class="s">${fcfa(l.filter((f) => f.etat === 'en_retard').reduce((s, f) => s + f.reste, 0))}</b></div><div class="fort"><small>Reste à encaisser</small><b>${fcfa(emises.reduce((s, f) => s + f.reste, 0))}</b></div></div>
    <div class="onglets" role="tablist">${ONGLETS_FAC.map(([k, t]) => `<button role="tab" data-onglet="${k}" aria-selected="${k === onglet}">${esc(t)} <span>${l.filter((f) => testFac(f, k)).length}</span></button>`).join('')}</div>
    <div class="carte" id="tfac"></div>`;
  if (saisie()) { $('#bnf').onclick = () => formFacture(); $('#bfh').onclick = () => formFacture(null, { historique: true }); }
  const clientsF = [...new Map(l.map((f) => [f.client_id, f.client])).entries()].sort((x, y) => x[1].localeCompare(y[1]));
  const t = () => tableau($('#tfac'), {
    lignes: l.filter((f) => testFac(f, onglet)), clic: (f) => aller(`/compta/factures/${f.id}`),
    vide: onglet ? 'Aucune facture dans cette catégorie.' : 'Aucune facture pour le moment. Créez la première avec « Nouvelle facture », ou saisissez les factures déjà établies avec « Facture historique ».',
    filtres: [...filtresPeriode('date_emission'), { cle: 'client', titre: 'Client', options: [['', 'Tous'], ...clientsF.map(([id, n]) => [String(id), n])], test: (f, v) => String(f.client_id) === v }, F_ORIGINE],
    colonnes: [
      { titre: 'N°', cle: 'numero', rendu: (f) => (f.numero ? `<b>${esc(f.numero)}</b> ${ORIGINE(f.origine)}` : '<small>Brouillon</small>') },
      { titre: 'Date', cle: 'date_emission', rendu: (f) => dfr(f.date_emission) },
      { titre: 'Client', cle: 'client', rendu: (f) => `${esc(f.client)}${f.objet ? `<small class="bloc">${esc(f.objet)}</small>` : ''}`, texte: (f) => `${f.client} ${f.objet}` },
      { titre: 'Échéance', cle: 'date_echeance', rendu: (f) => dfr(f.date_echeance) },
      { titre: 'Montant TTC', cle: 'total_ttc', num: true, rendu: (f) => nb(f.total_ttc) },
      { titre: 'Reste', cle: 'reste', num: true, rendu: (f) => (['brouillon', 'en_attente', 'annulee'].includes(f.etat) ? '' : f.reste ? `<b>${nb(f.reste)}</b>` : '0') },
      { titre: 'Statut', cle: 'etat', texte: (f) => ETATS[f.etat], rendu: (f) => `${etat(f.etat)}${aVous(f) ? ' <span class="badge b-action">À vous</span>' : ''}` },
    ],
  });
  t();
  $$('[data-onglet]', z).forEach((b) => (b.onclick = () => { onglet = b.dataset.onglet; $$('[data-onglet]', z).forEach((x) => x.setAttribute('aria-selected', x === b)); t(); }));
}

// Formulaire de facture. Deux types :
// · nouvelle facture : brouillon → validation de la Direction → numéro définitif et QR ;
// · facture historique : déjà établie (papier) ; elle garde son numéro d'origine, sa date réelle et son paiement éventuel.
export async function formFacture(f = null, { client_id = null, historique: hist = false } = {}) {
  if (!saisie()) return;
  const histo = f ? f.origine === 'historique' : hist;
  const [clients, taxes, comptes, p] = await Promise.all([api('/api/clients'), api('/api/taxes'), optionsComptes((n) => /^7/.test(n), f?.compte_produit || '706'), api('/api/parametres')]);
  const reprise = p.date_reprise || '2026-12-01';
  const veille = new Date(new Date(reprise + 'T12:00:00Z').getTime() - 864e5).toISOString().slice(0, 10);
  const actifs = clients.filter((c) => c.actif || c.id === f?.client_id);
  const cid = f?.client_id ?? client_id;
  const titre = f ? (histo ? `Corriger la facture historique ${f.numero}` : 'Modifier le brouillon') : histo ? 'Facture historique (déjà établie)' : 'Nouvelle facture client';
  const d = fenetre(titre, `<form class="pile">
    ${histo ? `<div class="bandeau">${ic('info')}<span>Facture déjà établie hors de GroupSystem (sur papier ou dans un autre outil). Elle garde <b>son numéro d’origine</b> et <b>sa date réelle</b>, n’entre pas dans le circuit de validation et ne reçoit pas de QR. GroupSystem enregistre qu’elle a été saisie aujourd’hui, par vous.</span></div>` : `<p class="aide">Pour une facture déjà établie sur papier avant le ${dfr(reprise)}, utilisez plutôt « Facture historique ».</p>`}
    <div class="grille"><div><label for="client_id">Client</label><div class="avec-bouton"><select id="client_id" name="client_id" required><option value="">Choisir…</option>${actifs.map((c) => `<option value="${c.id}" ${c.id === cid ? 'selected' : ''} data-delai="${c.delai_paiement}">${esc(c.nom)}</option>`).join('')}</select><button type="button" class="btn petit" id="ncli">${ic('plus')}Nouveau</button></div></div>
      ${histo ? champ('numero', 'N° d’origine de la facture', `required maxlength="40" value="${esc(f?.numero || '')}" placeholder="ex. 012/03/2026"`, 'Exactement comme sur la facture papier.') : ''}
      ${dateChamp('date_emission', histo ? 'Date réelle de la facture' : 'Date de la facture', f?.date_emission || (histo ? '' : auj()), auj())}${champ('date_echeance', 'Échéance', `type="date" value="${esc(f?.date_echeance || '')}"`, 'Vide : calculée selon le délai du client.')}</div>
    <div class="grille">${champ('objet', 'Objet', `maxlength="300" value="${esc(f?.objet || '')}"`)}${champ('reference_client', 'Référence du client (bon de commande…)', `maxlength="100" value="${esc(f?.reference_client || '')}"`)}</div>
    <label>Lignes</label><div class="lignes-entete lf" aria-hidden="true"><span>Désignation</span><span>Qté</span><span>Unité</span><span>Prix unitaire</span><span>Remise %</span><span></span></div><div class="lignes-saisie" id="lignes"></div><button type="button" class="btn petit" id="plus">${ic('plus')}Ajouter une ligne</button>
    <div class="grille">${choix('taxe', 'Taxe', taxes.filter((x) => x.actif || x.code === f?.taxe).map((x) => [x.code, `${x.libelle || x.code} (${String(x.taux).replace('.', ',')} %)${x.source ? '' : ' · taux à confirmer'}`]), f?.taxe || 'EXO')}
      ${champ('remise', 'Remise globale (FCFA, sur le HT)', `inputmode="numeric" value="${f?.remise || ''}"`)}
      <div><label for="compte_produit">Compte de produit</label><select id="compte_produit" name="compte_produit">${comptes}</select></div></div>
    <div class="total" id="total"></div>
    <div><label for="conditions">Conditions de règlement</label><textarea id="conditions" name="conditions" rows="2" maxlength="500" placeholder="${esc(p.facture_conditions || 'Vide : conditions par défaut des paramètres')}">${esc(f?.conditions || '')}</textarea></div>
    ${histo && !f ? `<fieldset><legend>Paiement déjà reçu (facultatif)</legend><label class="case"><input type="checkbox" id="deja"> Cette facture a déjà été payée, en tout ou partie, avant le ${dfr(reprise)}</label>
      <div class="grille" id="z-deja" hidden>${champ('p_montant', 'Montant payé (FCFA)', 'inputmode="numeric"')}${champ('p_date', 'Date du paiement', `type="date" max="${veille}"`)}${choix('p_mode', 'Mode', Object.entries(MODES), 'virement')}${champ('p_reference', 'Référence', 'maxlength="80"')}</div>
      <p class="aide">Un paiement reçu avant la reprise ne passe ni par la caisse ni par la banque de GroupSystem : il est déjà compris dans leurs soldes d’ouverture. Il n’est donc compté qu’une fois. Un paiement reçu depuis s’enregistre ensuite sur la facture, normalement.</p></fieldset>` : ''}
    ${histo ? '' : '<p class="aide">La facture reste un brouillon modifiable. Elle reçoit son numéro définitif et son QR de vérification une fois validée par la Direction.</p>'}
    <p class="err" role="alert"></p><div class="actions"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn primaire" type="submit">${histo ? (f ? 'Enregistrer la correction' : 'Enregistrer la facture historique') : 'Enregistrer le brouillon'}</button></div></form>`, { large: true });
  const zl = $('#lignes', d);
  const num = (v) => Number(String(v || '').replace(/[\s  ]/g, '').replace(',', '.')) || 0;
  const calc = () => {
    const nets = $$('.l', zl).map((l) => { const b = Math.round(num($('[data-k=quantite]', l).value) * entierChamp($('[data-k=prix_unitaire]', l).value)); return b - Math.round((b * Math.min(100, num($('[data-k=remise_pct]', l).value))) / 100); });
    const lignesHt = nets.reduce((s, x) => s + x, 0);
    const rem = Math.min(entierChamp($('#remise', d).value), lignesHt);
    const ht = lignesHt - rem;
    const tx = taxes.find((x) => x.code === $('#taxe', d).value)?.taux || 0;
    const tva = Math.round((ht * tx) / 100);
    $('#total', d).innerHTML = `${rem ? `Lignes : ${fcfa(lignesHt)} · Remise : −${fcfa(rem)} · ` : ''}Total HT : ${fcfa(ht)}${tva ? ` · Taxe : ${fcfa(tva)}` : ''} · <b>Total TTC : ${fcfa(ht + tva)}</b>`;
    return ht + tva;
  };
  const ajout = (l = {}) => {
    const x = document.createElement('div'); x.className = 'l lf';
    x.innerHTML = `<input placeholder="Désignation" data-k="designation" required maxlength="300" aria-label="Désignation" value="${esc(l.designation || '')}"><input placeholder="Qté" data-k="quantite" value="${esc(l.quantite ?? 1)}" inputmode="decimal" aria-label="Quantité"><input placeholder="Unité" data-k="unite" maxlength="20" aria-label="Unité" value="${esc(l.unite || '')}"><input placeholder="Prix unitaire" data-k="prix_unitaire" inputmode="numeric" required aria-label="Prix unitaire" value="${l.prix_unitaire ?? ''}"><input placeholder="Remise %" data-k="remise_pct" inputmode="decimal" aria-label="Remise en %" value="${l.remise_pct || ''}"><button type="button" class="btn-ic" aria-label="Retirer la ligne">${ic('fermer')}</button>`;
    zl.append(x); $('button', x).onclick = () => { if (zl.children.length > 1) { x.remove(); calc(); } };
  };
  (f?.lignes?.length ? f.lignes : [{}]).forEach(ajout);
  $('#plus', d).onclick = () => ajout();
  d.addEventListener('input', calc); $('#taxe', d).onchange = calc; calc();
  if ($('#deja', d)) $('#deja', d).onchange = (e) => { $('#z-deja', d).hidden = !e.target.checked; $('#p_montant', d).required = $('#p_date', d).required = e.target.checked; if (e.target.checked && !$('#p_montant', d).value) $('#p_montant', d).value = calc(); };
  $('#ncli', d).onclick = async () => {
    const id = await creerTiersRapide('client');
    const c = (await api('/api/clients')).find((x) => x.id === id);
    if (c) { $('#client_id', d).insertAdjacentHTML('beforeend', `<option value="${c.id}">${esc(c.nom)}</option>`); $('#client_id', d).value = c.id; }
  };
  formulaire(d, async (fd) => {
    const b = Object.fromEntries(fd.entries());
    b.remise = entierChamp(b.remise);
    b.lignes = $$('.l', zl).map((l) => Object.fromEntries($$('[data-k]', l).map((i) => [i.dataset.k, i.dataset.k === 'prix_unitaire' ? entierChamp(i.value) : i.value])));
    if (histo && !f) {
      b.historique = true;
      if ($('#deja', d).checked) b.paiement = { montant: entierChamp(b.p_montant), date: b.p_date, mode: b.p_mode, reference: b.p_reference };
    }
    for (const k of ['p_montant', 'p_date', 'p_mode', 'p_reference']) delete b[k];
    const r = await api(f ? `/api/factures/${f.id}` : '/api/factures', { method: f ? 'PUT' : 'POST', body: b });
    fermerFenetre(d); toast(histo ? (f ? 'Facture historique corrigée' : `Facture historique ${r.numero} enregistrée`) : 'Brouillon enregistré'); aller(`/compta/factures/${r.id}`); rafraichir();
  });
}

export async function vueFacture(z, { args }) {
  const id = +args[0];
  const f = await api(`/api/factures/${id}`);
  const peutAvis = peutDonnerAvis(f);
  const estEmise = f.statut === 'emise';
  const peutPayer = saisie() && estEmise && f.reste > 0;
  const peutAnnuler = f.statut !== 'annulee' && ((f.statut === 'brouillon' && f.created_by === ctx.moi.id) || direction_ou_admin());
  const estHisto = f.origine === 'historique';
  const histo = [
    { ic: 'documents', t: estHisto ? `Saisie a posteriori par ${esc(f.etabli_par)} (facture établie le ${dfr(f.date_emission)})` : `Établie par ${esc(f.etabli_par)}`, at: f.created_at },
    ...(f.evenements || []).filter((e) => ['historique_modifiee', 'historique_importee', 'paiement_historique'].includes(e.action)).map((e) => ({ ic: 'outil', t: `${esc({ historique_modifiee: 'Corrigée', historique_importee: 'Importée', paiement_historique: 'Paiement historique' }[e.action])} par ${esc(e.nom || '')} · ${esc(e.detail)}`, at: e.at })),
    ...(f.motif && f.statut === 'brouillon' ? [{ ic: 'croix', cls: 'rejete', t: esc(f.motif) }] : []),
    ...avisHisto(f.validations),
    ...(f.emise_at ? [{ ic: 'verifier', cls: 'valide', t: `Émise sous le n° <b>${esc(f.numero)}</b> · code <b class="code">${esc(f.code)}</b>`, at: f.emise_at }] : []),
    ...f.paiements.map((p) => ({ ic: p.annule ? 'croix' : 'caisse', cls: p.annule ? 'rejete' : 'valide', t: `${p.annule ? 'Paiement annulé' : p.origine === 'historique' ? `Paiement du ${dfr(p.date)} (historique)` : 'Paiement reçu'} ${esc(p.numero)} · ${fcfa(p.montant)} · ${esc(MODES[p.mode] || p.mode)}${p.annule ? ` · ${esc(p.motif_annulation || '')}` : ''}`, at: p.created_at })),
    ...(f.statut === 'annulee' ? [{ ic: 'croix', cls: 'rejete', t: `Annulée : ${esc(f.motif || '')}` }] : []),
  ];
  z.innerHTML = `<a class="retour" href="#/compta/factures">${ic('retour')}Factures clients</a>
    <div class="page-tete fiche-tete"><div><p class="surtitre">Facture client · ${esc(f.client)}</p><h1>${esc(f.numero || 'Brouillon')} ${etat(f.etat)}</h1></div>
      <div class="page-actions">
        ${f.numero ? `<a class="btn" href="/imprimer/facture/${f.id}" target="_blank" rel="noopener">${ic('imprimer')}Imprimer / PDF</a>` : `<a class="btn" href="/imprimer/facture/${f.id}" target="_blank" rel="noopener">${ic('imprimer')}Aperçu</a>`}
        ${saisie() && f.statut === 'brouillon' ? `<button class="btn" id="bmod">Modifier</button><button class="btn primaire" id="bsou">Soumettre à la Direction</button>` : ''}
        ${saisie() && estHisto && f.statut === 'emise' ? '<button class="btn" id="bmod">Corriger</button>' : ''}
        ${peutAnnuler ? '<button class="btn danger-l" id="bann">Annuler</button>' : ''}
        ${boutonsAvis(peutAvis)}
        ${peutPayer ? `<button class="btn primaire" id="bpai">${ic('plus')}Enregistrer un paiement</button>` : ''}</div></div>
    ${estHisto ? `<div class="bandeau">${ic('info')}<span><b>Facture historique.</b> Établie hors de GroupSystem le ${dfr(f.date_emission)} sous le n° ${esc(f.numero)}, saisie le ${dfr(f.created_at)} par ${esc(f.etabli_par)}. Elle n’a pas été émise par GroupSystem : pas de code ni de QR de vérification.</span></div>` : ''}
    ${f.statut === 'en_attente' ? `<div class="bandeau">${ic('horloge')}<span>En attente de validation par la Direction (${f.validations.filter((v) => v.decision === 'valide').length}/${f.requis}).${f.created_by === ctx.moi.id && direction() ? ' Vous avez établi cette facture : un autre membre de la Direction doit la valider.' : ''}</span></div>` : ''}
    ${f.statut === 'brouillon' && f.motif ? `<div class="bandeau rouge">${ic('alerte')}<span>${esc(f.motif)}. Corrigez puis soumettez à nouveau.</span></div>` : ''}
    ${f.etat === 'en_retard' ? `<div class="bandeau rouge">${ic('alerte')}<span>Échéance dépassée depuis le ${dfr(f.date_echeance)} : ${fcfa(f.reste)} restent à encaisser.</span></div>` : ''}
    <div class="fiche"><div>
      <div class="carte"><div class="montants"><div><small>Total TTC</small><b>${fcfa(f.total_ttc)}</b></div><div><small>Payé</small><b class="e">${fcfa(f.montant_paye)}</b></div><div><small>Reste à payer</small><b class="${f.reste ? 's' : ''}">${fcfa(f.reste)}</b></div></div>
        <dl class="det">${ligne('Client', `${esc(f.client)}${f.client_niu ? ` · NIU ${esc(f.client_niu)}` : ''}`)}${ligne('Date', dfr(f.date_emission))}${ligne('Échéance', dfr(f.date_echeance))}${ligne('Objet', esc(f.objet))}${ligne('Référence du client', esc(f.reference_client))}${ligne('Compte de produit', esc(f.compte_produit))}</dl>
        <table class="tb mini"><thead><tr><th>Désignation</th><th class="n">Qté</th><th class="n">Prix unitaire</th>${f.lignes.some((l) => l.remise_pct) ? '<th class="n">Remise</th>' : ''}<th class="n">Montant HT</th></tr></thead><tbody>${f.lignes.map((l) => `<tr><td data-l="Désignation">${esc(l.designation)}</td><td class="n" data-l="Qté">${esc(String(l.quantite).replace('.', ','))} ${esc(l.unite)}</td><td class="n" data-l="Prix unitaire">${nb(l.prix_unitaire)}</td>${f.lignes.some((x) => x.remise_pct) ? `<td class="n" data-l="Remise">${l.remise_pct ? `${String(l.remise_pct).replace('.', ',')} %` : ''}</td>` : ''}<td class="n" data-l="Montant HT">${nb(l.montant_ht)}</td></tr>`).join('')}</tbody>
          <tfoot>${f.remise ? `<tr><td colspan="${f.lignes.some((l) => l.remise_pct) ? 4 : 3}">Remise globale</td><td class="n">−${nb(f.remise)}</td></tr>` : ''}<tr><td colspan="${f.lignes.some((l) => l.remise_pct) ? 4 : 3}">Total HT</td><td class="n">${nb(f.total_ht)}</td></tr>${f.total_taxes ? `<tr><td colspan="${f.lignes.some((l) => l.remise_pct) ? 4 : 3}">${esc(f.taxe)} ${String(f.taux).replace('.', ',')} %</td><td class="n">${nb(f.total_taxes)}</td></tr>` : ''}<tr><td colspan="${f.lignes.some((l) => l.remise_pct) ? 4 : 3}"><b>Total TTC</b></td><td class="n"><b>${nb(f.total_ttc)}</b></td></tr></tfoot></table></div>
      <div class="carte"><div class="carte-tete"><h2>Paiements</h2></div>${f.paiements.length ? `<div class="tb-zone"><table class="tb mini"><thead><tr><th>N°</th><th>Date</th><th>Mode</th><th>Référence</th><th class="n">Montant</th><th></th></tr></thead><tbody>${f.paiements.map((p) => `<tr class="${p.annule ? 'barre' : ''}"><td data-l="N°"><b>${esc(p.numero)}</b> ${ORIGINE(p.origine)}${p.recu_numero ? `<small class="bloc"><a href="#/compta/pieces/${p.recu_id}">Reçu ${esc(p.recu_numero)}</a></small>` : ''}</td><td data-l="Date">${dfr(p.date)}</td><td data-l="Mode">${esc(MODES[p.mode] || p.mode)}${p.banque_nom ? `<small class="bloc">${esc(p.banque_nom)}</small>` : ''}${p.cheque_id ? `<small class="bloc"><a href="#/compta/cheques/${p.cheque_id}">Chèque ${esc(ETATS[p.cheque_statut] || p.cheque_statut)}</a></small>` : ''}</td><td data-l="Référence">${esc(p.reference)}</td><td class="n" data-l="Montant">${nb(p.montant)}</td><td>${!p.annule && direction_ou_admin() ? `<button class="btn petit danger-l" data-annpai="${p.id}" data-num="${esc(p.numero)}">Annuler</button>` : p.annule ? etat('annule') : ''}</td></tr>`).join('')}</tbody></table></div>` : `<p class="vide-court">${estEmise ? 'Aucun paiement reçu.' : 'Les paiements s’enregistrent une fois la facture émise.'}</p>`}</div>
      <div id="pj"></div></div>
      <div class="colonne"><div class="carte"><h2>Historique</h2>${historique(histo)}</div>${blocVerif(f.code)}
        ${estHisto ? '' : '<div class="carte"><h2>Facturation électronique (SFEC)</h2>'}<p class="aide">Statut : <b>${esc({ non_transmise: 'non transmise', pret: 'prête', transmise: 'transmise' }[f.sfec_statut] || f.sfec_statut || 'non transmise')}</b>. La transmission à la DGI sera activée après l’homologation de la plateforme et la remise des clés SFEC de l’entreprise.</p>${estHisto ? '' : '</div>'}</div></div>`;
  piecesJointes($('#pj', z), { cible_type: 'facture', cible_id: f.id, cible_libelle: f.numero || `brouillon ${f.id}`, tiers: f.client, categories: ['facture', 'recu', 'contrat', 'courrier'] });
  const apres = () => rafraichir();
  lierAvis(z, { url: `/api/factures/${id}/valider`, objet: `la facture de ${f.client}`, montant: f.total_ttc, peut: peutAvis, apres });
  if ($('#bmod', z)) $('#bmod', z).onclick = () => formFacture(f);
  if ($('#bsou', z)) $('#bsou', z).onclick = async () => { try { await api(`/api/factures/${id}/soumettre`, { method: 'POST', body: {} }); toast('Facture soumise à la Direction'); apres(); } catch (e) { toast(e.message, 'erreur'); } };
  if ($('#bann', z)) $('#bann', z).onclick = () => confirmerPuis({ titre: `Annuler ${f.numero || 'le brouillon'}`, texte: f.numero ? 'La facture reste visible avec la mention « annulée » et son écriture de vente est extournée. Le numéro n’est jamais réutilisé.' : 'Le brouillon sera abandonné.', motif: 'Motif', motifRequis: true, motDePasse: true, danger: true, bouton: "Confirmer l'annulation" },
    async (v) => { await api(`/api/factures/${id}/annuler`, { method: 'POST', body: v }); toast('Facture annulée'); apres(); });
  if (peutPayer) $('#bpai', z).onclick = () => formPaiement(f);
  $$('[data-annpai]', z).forEach((b) => (b.onclick = () => confirmerPuis({ titre: `Annuler le paiement ${b.dataset.num}`, texte: 'Le reçu et l’éventuel bon de caisse ou opération bancaire sont annulés et extournés. La facture redevient due.', motif: 'Motif', motifRequis: true, motDePasse: true, danger: true, bouton: "Confirmer l'annulation" },
    async (v) => { await api(`/api/paiements/${b.dataset.annpai}/annuler`, { method: 'POST', body: v }); toast('Paiement annulé'); apres(); })));
}

async function formPaiement(f) {
  const [bq, p] = await Promise.all([optionsBanques(), api('/api/parametres')]);
  const reprise = p.date_reprise || '2026-12-01';
  const avant = f.date_emission < reprise;
  const d = fenetre(`Paiement · facture ${f.numero}`, `<form class="pile">
    ${avant ? `<label class="case"><input type="checkbox" id="hist" name="historique"> Paiement reçu avant le ${dfr(reprise)} (historique : déjà compris dans les soldes d’ouverture, sans reçu, ni caisse, ni banque)</label>` : ''}
    <div class="grille">${dateChamp('date', 'Date du paiement')}${champ('montant', 'Montant reçu (FCFA)', `inputmode="numeric" required value="${f.reste}"`, `Reste à payer : ${fcfa(f.reste)}`)}${choix('mode', 'Mode', Object.entries(MODES), 'virement')}</div>
    <div class="grille" id="z-bq">${`<div><label for="banque_id">Compte crédité</label><select id="banque_id" name="banque_id">${bq}</select></div>`}</div>
    <div class="grille">${champ('reference', 'Référence (n° de chèque, de virement, de transaction)', 'maxlength="80"')}<div id="z-ch" hidden>${champ('banque_tiree', 'Banque du chèque', 'maxlength="80"')}</div>${champ('remis_par', 'Remis par', 'maxlength="150"')}</div>
    <p class="aide" id="aide-mode"></p>
    <p class="err" role="alert"></p><div class="actions"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn primaire" type="submit">Enregistrer le paiement</button></div></form>`, { large: true });
  const maj = () => {
    const m = $('#mode', d).value, h = !!$('#hist', d)?.checked;
    $('#z-bq', d).hidden = h || ['especes', 'cheque'].includes(m);
    $('#z-ch', d).hidden = h || m !== 'cheque';
    $('#reference', d).required = !h && m === 'cheque';
    if (h) { $('#aide-mode', d).textContent = `Enregistré pour mémoire à sa date réelle (avant le ${dfr(reprise)}) : il solde la facture sans entrer une seconde fois en caisse ou en banque.`; return; }
    $('#aide-mode', d).textContent = { especes: 'Les espèces entrent dans la caisse de la Direction : un reçu client numéroté avec QR est émis.', cheque: 'Le chèque est inscrit au registre des chèques (statut « Reçu »). Il passera en banque à son dépôt puis à son encaissement.' }[m] || 'Le montant est inscrit au crédit du compte choisi. Un reçu numéroté avec QR est émis.';
  };
  $('#mode', d).onchange = maj; if ($('#hist', d)) $('#hist', d).onchange = maj; maj();
  formulaire(d, async (fd) => {
    const b = Object.fromEntries(fd.entries()); b.montant = entierChamp(b.montant); b.historique = !!$('#hist', d)?.checked;
    await api(`/api/factures/${f.id}/paiements`, { method: 'POST', body: b });
    fermerFenetre(d); toast('Paiement enregistré'); rafraichir();
  });
}

export async function vuePaiements(z) {
  const l = await api('/api/paiements');
  const actifs = l.filter((p) => !p.annule);
  z.innerHTML = `${entete('Paiements reçus', 'Tous les règlements des clients, par facture. Chaque paiement produit un reçu numéroté et vérifiable.')}
    <div class="resume">${Object.entries(MODES).filter(([k]) => actifs.some((p) => p.mode === k)).map(([k, v]) => `<div><small>${esc(v)}</small><b>${fcfa(actifs.filter((p) => p.mode === k).reduce((s, p) => s + p.montant, 0))}</b></div>`).join('')}<div class="fort"><small>Total reçu</small><b>${fcfa(actifs.reduce((s, p) => s + p.montant, 0))}</b></div></div>
    <div class="carte" id="tpai"></div>`;
  tableau($('#tpai'), {
    lignes: l, clic: (p) => aller(`/compta/factures/${p.facture_id}`), vide: 'Aucun paiement reçu pour le moment.',
    filtres: [...filtresPeriode('date'), { cle: 'mode', titre: 'Mode', options: [['', 'Tous'], ...Object.entries(MODES)], test: (p, v) => p.mode === v }, F_ORIGINE],
    colonnes: [
      { titre: 'N°', cle: 'numero', rendu: (p) => `<b>${esc(p.numero)}</b> ${ORIGINE(p.origine)}${p.recu_numero ? `<small class="bloc">Reçu ${esc(p.recu_numero)}</small>` : ''}` },
      { titre: 'Date', cle: 'date', rendu: (p) => dfr(p.date) },
      { titre: 'Client', cle: 'client' }, { titre: 'Facture', cle: 'facture' },
      { titre: 'Mode', cle: 'mode', texte: (p) => MODES[p.mode], rendu: (p) => `${esc(MODES[p.mode] || p.mode)}${p.banque_nom ? `<small class="bloc">${esc(p.banque_nom)}</small>` : ''}` },
      { titre: 'Montant', cle: 'montant', num: true, rendu: (p) => `${nb(p.montant)}${p.annule ? ` ${etat('annule')}` : ''}` },
    ],
  });
}

// ---------- Factures fournisseurs ----------
const ONGLETS_FF = [['', 'Toutes'], ['en_attente', 'À valider'], ['a_regler', 'À régler'], ['en_retard', 'En retard'], ['reglee', 'Réglées'], ['close', 'Rejetées / annulées']];
const testFF = (f, k) => (!k ? true : k === 'a_regler' ? ['validee', 'partiellement_reglee', 'en_retard'].includes(f.etat) : k === 'close' ? ['rejetee', 'annulee'].includes(f.etat) : f.etat === k);
export async function vueFacturesFournisseurs(z, { q }) {
  const l = await api('/api/fournisseurs-factures');
  let onglet = q.get('etat') ?? (direction() && l.some(aVous) ? 'en_attente' : '');
  const valides = l.filter((f) => !['en_attente', 'rejetee', 'annulee'].includes(f.etat));
  z.innerHTML = `${entete('Factures fournisseurs', 'Factures reçues, validées par la Direction (deux validations à partir du seuil), puis réglées en espèces, chèque ou virement.',
    saisie() ? `<a class="btn" href="#/compta/import?type=depenses">${ic('export')}Importer</a><button class="btn" id="bffh">${ic('plus')}Dépense historique</button><button class="btn primaire" id="bnff">${ic('plus')}Enregistrer une facture</button>` : '')}
    <div class="resume"><div><small>Factures validées</small><b>${fcfa(valides.reduce((s, f) => s + f.total_ttc, 0))}</b></div><div><small>Réglé</small><b class="e">${fcfa(valides.reduce((s, f) => s + f.montant_regle, 0))}</b></div>
      <div><small>En attente de validation</small><b>${fcfa(l.filter((f) => f.etat === 'en_attente').reduce((s, f) => s + f.total_ttc, 0))}</b></div><div class="fort"><small>Reste à régler</small><b>${fcfa(valides.reduce((s, f) => s + f.reste, 0))}</b></div></div>
    <div class="onglets" role="tablist">${ONGLETS_FF.map(([k, t]) => `<button role="tab" data-onglet="${k}" aria-selected="${k === onglet}">${esc(t)} <span>${l.filter((f) => testFF(f, k)).length}</span></button>`).join('')}</div>
    <div class="carte" id="tff"></div>`;
  if (saisie()) { $('#bnff').onclick = () => formFF(); $('#bffh').onclick = () => formFF({ historique: true }); }
  const frsF = [...new Map(l.map((f) => [f.fournisseur_id, f.fournisseur])).entries()].sort((x, y) => x[1].localeCompare(y[1]));
  const t = () => tableau($('#tff'), {
    lignes: l.filter((f) => testFF(f, onglet)), clic: (f) => aller(`/compta/fournisseurs-factures/${f.id}`),
    vide: onglet ? 'Aucune facture dans cette catégorie.' : 'Aucune facture fournisseur pour le moment.',
    filtres: [...filtresPeriode('date_facture'), { cle: 'frs', titre: 'Fournisseur', options: [['', 'Tous'], ...frsF.map(([id, n]) => [String(id), n])], test: (f, v) => String(f.fournisseur_id) === v }, F_ORIGINE],
    colonnes: [
      { titre: 'N° interne', cle: 'numero', rendu: (f) => `<b>${esc(f.numero)}</b> ${ORIGINE(f.origine)}<small class="bloc">Réf. ${esc(f.reference)}</small>`, texte: (f) => `${f.numero} ${f.reference}` },
      { titre: 'Date', cle: 'date_facture', rendu: (f) => dfr(f.date_facture) },
      { titre: 'Fournisseur', cle: 'fournisseur', rendu: (f) => `${esc(f.fournisseur)}<small class="bloc">${esc(f.nature)}</small>`, texte: (f) => `${f.fournisseur} ${f.nature}` },
      { titre: 'Échéance', cle: 'date_echeance', rendu: (f) => dfr(f.date_echeance) },
      { titre: 'Montant TTC', cle: 'total_ttc', num: true, rendu: (f) => nb(f.total_ttc) },
      { titre: 'Validations', tri: (f) => f.nb_valid, rendu: (f) => progres(f.nb_valid, f.requis) },
      { titre: 'Pièces', cle: 'nb_fichiers', num: true, rendu: (f) => (f.nb_fichiers ? nb(f.nb_fichiers) : '<small class="s">Aucune</small>') },
      { titre: 'Statut', cle: 'etat', texte: (f) => ETATS[f.etat], rendu: (f) => `${etat(f.etat)}${aVous(f) ? ' <span class="badge b-action">À vous</span>' : ''}` },
    ],
  });
  t();
  $$('[data-onglet]', z).forEach((b) => (b.onclick = () => { onglet = b.dataset.onglet; $$('[data-onglet]', z).forEach((x) => x.setAttribute('aria-selected', x === b)); t(); }));
}

export async function formFF({ fournisseur_id = null, historique: hist = false } = {}) {
  if (!saisie()) return;
  const [frs, taxes, comptes, p] = await Promise.all([api('/api/fournisseurs'), api('/api/taxes'), optionsComptes((n) => /^[26]/.test(n) && n.length >= 3, '6055'), api('/api/parametres')]);
  const reprise = p.date_reprise || '2026-12-01';
  const veille = new Date(new Date(reprise + 'T12:00:00Z').getTime() - 864e5).toISOString().slice(0, 10);
  const d = fenetre('Enregistrer une facture fournisseur', `<form class="pile">
    <label class="case"><input type="checkbox" id="hist" ${hist ? 'checked' : ''}> Dépense historique : facture déjà reçue et traitée avant le ${dfr(reprise)} (sans nouvelle validation)</label>
    <div class="grille"><div><label for="fournisseur_id">Fournisseur</label><div class="avec-bouton"><select id="fournisseur_id" name="fournisseur_id" required><option value="">Choisir…</option>${frs.filter((x) => x.actif).map((x) => `<option value="${x.id}" ${x.id === fournisseur_id ? 'selected' : ''}>${esc(x.nom)}</option>`).join('')}</select><button type="button" class="btn petit" id="nfrs">${ic('plus')}Nouveau</button></div></div>
      ${champ('reference', 'N° de la facture du fournisseur', 'required maxlength="80"')}${dateChamp('date_facture', 'Date de la facture')}</div>
    <div class="grille">${champ('nature', "Nature de l'achat ou de la prestation", 'required maxlength="300"')}<div><label for="compte_charge">Compte de charge</label><select id="compte_charge" name="compte_charge">${comptes}</select></div></div>
    <div class="grille">${champ('total_ht', 'Montant HT (FCFA)', 'inputmode="numeric" required')}${choix('taxe', 'Taxe', taxes.filter((x) => x.actif).map((x) => [x.code, `${x.libelle || x.code} (${String(x.taux).replace('.', ',')} %)`]), 'EXO')}${champ('date_echeance', 'Échéance', 'type="date"', 'Vide : selon le délai du fournisseur.')}</div>
    <div class="grille">${champ('departement', 'Département concerné', 'maxlength="100"')}${champ('demandeur', 'Demandeur', 'maxlength="150"')}</div>
    <div class="total" id="total"></div><p class="aide" id="regle"></p>
    <fieldset id="z-hist" hidden><legend>Règlement déjà effectué (facultatif)</legend><div class="grille">${champ('r_montant', 'Montant réglé (FCFA)', 'inputmode="numeric"')}${champ('r_date', 'Date du règlement', `type="date" max="${veille}"`)}${choix('r_mode', 'Mode', Object.entries(MODES), 'especes')}${champ('r_reference', 'Référence', 'maxlength="80"')}</div>
      <p class="aide">Ce règlement est déjà compris dans les soldes d’ouverture de la caisse et des banques : il n’y entre pas une seconde fois.</p></fieldset>
    <p class="aide" id="aide-ff">Après l’enregistrement, joignez la facture scannée depuis sa fiche. Elle part ensuite en validation auprès de la Direction.</p>
    <p class="err" role="alert"></p><div class="actions"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn primaire" type="submit">Enregistrer</button></div></form>`, { large: true });
  const calc = () => {
    const h = $('#hist', d).checked;
    const ht = entierChamp($('#total_ht', d).value), tx = taxes.find((x) => x.code === $('#taxe', d).value)?.taux || 0, ttc = ht + Math.round((ht * tx) / 100);
    $('#total', d).innerHTML = `<b>Total TTC : ${fcfa(ttc)}</b>`;
    $('#z-hist', d).hidden = !h;
    $('#date_facture', d).max = h ? veille : auj();
    $('#regle', d).textContent = h ? 'Dépense historique : enregistrée comme déjà validée, marquée « historique », avec la date de saisie et votre nom.' : ttc >= p.seuil_double_signature ? `À partir de ${fcfa(p.seuil_double_signature)} : deux validations de la Direction.` : 'Une validation de la Direction.';
    $('#aide-ff', d).hidden = h;
    return ttc;
  };
  d.addEventListener('input', calc); d.addEventListener('change', calc); calc();
  $('#nfrs', d).onclick = async () => {
    const id = await creerTiersRapide('fournisseur');
    const c = (await api('/api/fournisseurs')).find((x) => x.id === id);
    if (c) { $('#fournisseur_id', d).insertAdjacentHTML('beforeend', `<option value="${c.id}">${esc(c.nom)}</option>`); $('#fournisseur_id', d).value = c.id; }
  };
  formulaire(d, async (fd) => {
    const b = Object.fromEntries(fd.entries()); b.total_ht = entierChamp(b.total_ht);
    if ($('#hist', d).checked) { b.historique = true; if (entierChamp(b.r_montant)) b.reglement = { montant: entierChamp(b.r_montant), date: b.r_date, mode: b.r_mode, reference: b.r_reference }; }
    for (const k of ['r_montant', 'r_date', 'r_mode', 'r_reference']) delete b[k];
    const r = await api('/api/fournisseurs-factures', { method: 'POST', body: b });
    fermerFenetre(d); toast(`Facture ${r.numero} enregistrée`); aller(`/compta/fournisseurs-factures/${r.id}`); rafraichir();
  });
}

export async function vueFactureFournisseur(z, { args }) {
  const id = +args[0];
  const f = await api(`/api/fournisseurs-factures/${id}`);
  const peutAvis = peutDonnerAvis(f);
  const peutRegler = saisie() && f.statut === 'validee' && f.reste > 0;
  const peutAnnuler = !['annulee', 'rejetee'].includes(f.statut) && direction_ou_admin();
  const valides = f.validations.filter((v) => v.decision === 'valide').length;
  const estHisto = f.origine === 'historique';
  const histo = [
    { ic: 'documents', t: estHisto ? `Saisie a posteriori par ${esc(f.etabli_par)} (facture du ${dfr(f.date_facture)})` : `Enregistrée par ${esc(f.etabli_par)}`, at: f.created_at }, ...avisHisto(f.validations),
    ...(f.valide_at ? [{ ic: 'verifier', cls: 'valide', t: `Validée${f.code ? ` · code <b class="code">${esc(f.code)}</b>` : ''}`, at: f.valide_at }] : []),
    ...f.reglements.map((r) => ({ ic: r.annule ? 'croix' : 'caisse', cls: r.annule ? 'rejete' : 'valide', t: `${r.annule ? 'Règlement annulé' : 'Réglé'} ${esc(r.numero)} · ${fcfa(r.montant)} · ${esc(MODES[r.mode] || r.mode)}`, at: r.created_at })),
    ...(['annulee', 'rejetee'].includes(f.statut) ? [{ ic: 'croix', cls: 'rejete', t: `${f.statut === 'annulee' ? 'Annulée' : 'Rejetée'} : ${esc(f.motif || '')}` }] : []),
  ];
  z.innerHTML = `<a class="retour" href="#/compta/fournisseurs-factures">${ic('retour')}Factures fournisseurs</a>
    <div class="page-tete fiche-tete"><div><p class="surtitre">Facture fournisseur · ${esc(f.fournisseur)} · réf. ${esc(f.reference)}</p><h1>${esc(f.numero)} ${etat(f.etat)}</h1></div>
      <div class="page-actions">${peutAnnuler ? '<button class="btn danger-l" id="bann">Annuler</button>' : ''}${boutonsAvis(peutAvis)}${peutRegler ? `<button class="btn primaire" id="breg">${ic('plus')}Enregistrer un règlement</button>` : ''}</div></div>
    ${estHisto ? `<div class="bandeau">${ic('info')}<span><b>Dépense historique.</b> Facture du ${dfr(f.date_facture)} traitée avant GroupSystem, saisie le ${dfr(f.created_at)} par ${esc(f.etabli_par)}, sans nouveau circuit de validation.</span></div>` : ''}
    ${f.statut === 'en_attente' ? `<div class="bandeau">${ic('horloge')}<span>En attente de la Direction : ${valides} validation${valides > 1 ? 's' : ''} sur ${f.requis}.${f.requis > 1 ? ' Ce montant demande deux personnes différentes.' : ''}</span></div>` : ''}
    <div class="fiche"><div>
      <div class="carte"><div class="montants"><div><small>Total TTC</small><b>${fcfa(f.total_ttc)}</b></div><div><small>Réglé</small><b class="e">${fcfa(f.montant_regle)}</b></div><div><small>Reste à régler</small><b class="${f.reste ? 's' : ''}">${fcfa(f.reste)}</b></div></div>
        <dl class="det">${ligne('Fournisseur', `${esc(f.fournisseur)}${f.fournisseur_niu ? ` · NIU ${esc(f.fournisseur_niu)}` : ''}`)}${ligne('Référence', esc(f.reference))}${ligne('Date', dfr(f.date_facture))}${ligne('Échéance', dfr(f.date_echeance))}${ligne('Nature', esc(f.nature))}${ligne('Compte', esc(f.compte_charge))}
          ${ligne('Montant HT', fcfa(f.total_ht))}${f.total_taxes ? ligne(`${f.taxe} ${String(f.taux).replace('.', ',')} %`, fcfa(f.total_taxes)) : ''}${ligne('Département', esc(f.departement))}${ligne('Demandeur', esc(f.demandeur))}</dl></div>
      <div class="carte"><div class="carte-tete"><h2>Règlements</h2></div>${f.reglements.length ? `<div class="tb-zone"><table class="tb mini"><thead><tr><th>N°</th><th>Date</th><th>Mode</th><th>Référence</th><th class="n">Montant</th><th></th></tr></thead><tbody>${f.reglements.map((r) => `<tr class="${r.annule ? 'barre' : ''}"><td data-l="N°"><b>${esc(r.numero)}</b> ${ORIGINE(r.origine)}${r.bon ? `<small class="bloc">Bon ${esc(r.bon)}</small>` : ''}</td><td data-l="Date">${dfr(r.date)}</td><td data-l="Mode">${esc(MODES[r.mode] || r.mode)}${r.banque_nom ? `<small class="bloc">${esc(r.banque_nom)}</small>` : ''}${r.cheque_id ? `<small class="bloc"><a href="#/compta/cheques/${r.cheque_id}">Chèque ${esc(ETATS[r.cheque_statut] || r.cheque_statut)}</a></small>` : ''}</td><td data-l="Référence">${esc(r.reference)}</td><td class="n" data-l="Montant">${nb(r.montant)}</td><td>${!r.annule && direction_ou_admin() ? `<button class="btn petit danger-l" data-annreg="${r.id}" data-num="${esc(r.numero)}">Annuler</button>` : r.annule ? etat('annule') : ''}</td></tr>`).join('')}</tbody></table></div>` : `<p class="vide-court">${f.statut === 'validee' ? 'Aucun règlement.' : 'Le règlement est possible une fois la facture validée par la Direction.'}</p>`}</div>
      <div id="pj"></div></div>
      <div class="colonne"><div class="carte"><h2>Historique</h2>${historique(histo)}</div>${blocVerif(f.code)}</div></div>`;
  piecesJointes($('#pj', z), { cible_type: 'ff', cible_id: f.id, cible_libelle: f.numero, tiers: f.fournisseur, categories: ['facture', 'recu', 'justificatif', 'contrat'] });
  const apres = () => rafraichir();
  lierAvis(z, { url: `/api/fournisseurs-factures/${id}/valider`, objet: f.numero, montant: f.total_ttc, peut: peutAvis, apres });
  if ($('#bann', z)) $('#bann', z).onclick = () => confirmerPuis({ titre: `Annuler ${f.numero}`, texte: 'La facture reste visible avec la mention « annulée » ; son écriture d’achat est extournée.', motif: 'Motif', motifRequis: true, motDePasse: true, danger: true, bouton: "Confirmer l'annulation" },
    async (v) => { await api(`/api/fournisseurs-factures/${id}/annuler`, { method: 'POST', body: v }); toast('Facture annulée'); apres(); });
  if (peutRegler) $('#breg', z).onclick = () => formReglement(f);
  $$('[data-annreg]', z).forEach((b) => (b.onclick = () => confirmerPuis({ titre: `Annuler le règlement ${b.dataset.num}`, texte: 'Le bon de caisse, le chèque ou l’opération bancaire liés sont annulés et extournés.', motif: 'Motif', motifRequis: true, motDePasse: true, danger: true, bouton: "Confirmer l'annulation" },
    async (v) => { await api(`/api/reglements/${b.dataset.annreg}/annuler`, { method: 'POST', body: v }); toast('Règlement annulé'); apres(); })));
}

async function formReglement(f) {
  const [bq, p] = await Promise.all([optionsBanques(), api('/api/parametres')]);
  const reprise = p.date_reprise || '2026-12-01';
  const d = fenetre(`Règlement · ${f.numero}`, `<form class="pile">
    ${f.date_facture < reprise ? `<label class="case"><input type="checkbox" id="hist"> Règlement effectué avant le ${dfr(reprise)} (historique : déjà compris dans les soldes d’ouverture, sans bon de caisse ni opération bancaire)</label>` : ''}
    <div class="grille">${dateChamp('date', 'Date du règlement')}${champ('montant', 'Montant (FCFA)', `inputmode="numeric" required value="${f.reste}"`, `Reste à régler : ${fcfa(f.reste)}`)}${choix('mode', 'Mode', Object.entries(MODES), f.reste > p.plafond_depense_especes ? 'virement' : 'especes')}</div>
    <div class="grille"><div id="z-bq"><label for="banque_id">Compte débité</label><select id="banque_id" name="banque_id">${bq}</select></div>${champ('reference', 'Référence (n° de chèque, de virement)', 'maxlength="80"')}</div>
    <p class="aide" id="aide-mode"></p>
    <p class="err" role="alert"></p><div class="actions"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn primaire" type="submit">Enregistrer le règlement</button></div></form>`, { large: true });
  const maj = () => {
    const m = $('#mode', d).value, mt = entierChamp($('#montant', d).value), h = !!$('#hist', d)?.checked;
    $('#z-bq', d).hidden = h || m === 'especes';
    $('#reference', d).required = !h && m === 'cheque';
    if (h) { $('#aide-mode', d).textContent = 'Enregistré pour mémoire à sa date réelle : il solde la facture sans sortir une seconde fois de la caisse ou de la banque.'; return; }
    $('#aide-mode', d).textContent = m === 'especes' ? (mt > p.plafond_depense_especes ? `Au-delà de ${fcfa(p.plafond_depense_especes)}, pas de règlement en espèces : choisissez chèque ou virement.` : 'Un bon de sortie est créé dans le brouillard de caisse.') : m === 'cheque' ? 'Le chèque est inscrit au registre (statut « Émis ») et sort du compte bancaire choisi.' : 'Le montant sort du compte bancaire choisi.';
  };
  d.addEventListener('input', maj); d.addEventListener('change', maj); maj();
  formulaire(d, async (fd) => {
    const b = Object.fromEntries(fd.entries()); b.montant = entierChamp(b.montant); b.historique = !!$('#hist', d)?.checked;
    await api(`/api/fournisseurs-factures/${f.id}/reglements`, { method: 'POST', body: b });
    fermerFenetre(d); toast('Règlement enregistré'); rafraichir();
  });
}

// ---------- Registre des dépenses ----------
export async function vueDepenses(z) {
  const l = await api('/api/depenses');
  const reelles = l.filter((x) => x.paiement !== 'sans_objet');
  z.innerHTML = `${entete('Registre des dépenses', 'Toutes les dépenses : demandes de décaissement, pièces sans reçu et factures fournisseurs, avec leur validation, leur paiement et leurs justificatifs.')}
    <div class="resume"><div><small>Dépenses engagées</small><b>${fcfa(reelles.reduce((s, x) => s + x.montant, 0))}</b></div><div><small>Payées</small><b class="e">${fcfa(reelles.filter((x) => x.paiement === 'paye').reduce((s, x) => s + x.montant, 0))}</b></div>
      <div><small>Sans justificatif</small><b class="s">${reelles.filter((x) => !x.justificatifs).length}</b></div><div class="fort"><small>À payer</small><b>${fcfa(reelles.filter((x) => x.paiement !== 'paye').reduce((s, x) => s + x.montant, 0))}</b></div></div>
    <div class="carte" id="tdep"></div>`;
  tableau($('#tdep'), {
    lignes: l, clic: (x) => aller(x.lien), vide: 'Aucune dépense enregistrée.',
    filtres: [...filtresPeriode('date'),
      { cle: 'origine', titre: 'Origine', options: [['', 'Toutes'], ...[...new Set(l.map((x) => x.origine))].map((o) => [o, o])], test: (x, v) => x.origine === v },
      { cle: 'paiement', titre: 'Paiement', options: [['', 'Tous'], ['paye', 'Payées'], ['a_payer', 'À payer'], ['partiel', 'Partiel']], test: (x, v) => x.paiement === v },
      { cle: 'just', titre: 'Justificatif', options: [['', 'Tous'], ['non', 'Manquant'], ['oui', 'Présent']], test: (x, v) => (v === 'non' ? !x.justificatifs : !!x.justificatifs) },
    ],
    colonnes: [
      { titre: 'N°', cle: 'numero', rendu: (x) => `<b>${esc(x.numero)}</b><small class="bloc">${esc(x.origine)}</small>` },
      { titre: 'Date', cle: 'date', rendu: (x) => dfr(x.date) },
      { titre: 'Désignation', cle: 'designation', rendu: (x) => `${esc(x.designation)}${x.beneficiaire ? `<small class="bloc">${esc(x.beneficiaire)}</small>` : ''}`, texte: (x) => `${x.designation} ${x.beneficiaire} ${x.demandeur}` },
      { titre: 'Compte', cle: 'categorie' }, { titre: 'Demandeur', cle: 'demandeur' },
      { titre: 'Montant', cle: 'montant', num: true, rendu: (x) => nb(x.montant) },
      { titre: 'Pièces', cle: 'justificatifs', num: true, rendu: (x) => (x.justificatifs ? nb(x.justificatifs) : '<small class="s">Aucune</small>') },
      { titre: 'Validation', cle: 'validation', rendu: (x) => etat(x.validation) },
      { titre: 'Paiement', cle: 'paiement', rendu: (x) => etat(x.paiement) },
    ],
  });
}
