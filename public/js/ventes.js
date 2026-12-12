// Ventes et achats : clients, factures clients et paiements, fournisseurs, factures fournisseurs et règlements, registre des dépenses.
import {
  $, $$, esc, ic, api, toast, fcfa, nb, dfr, auj, fenetre, fermerFenetre, formulaire, confirmerPuis,
  rafraichir, ligne, champ, choix, dateChamp, etat, ETATS, MODES, optionsComptes, optionsBanques,
  historique, avisHisto, lierAvis, boutonsAvis, peutDonnerAvis, direction_ou_admin, blocVerif,
} from './commun.js';
import { tableau, entete, entierChamp } from './ui.js';
import { ctx, saisie, direction, aller } from './contexte.js';
import { piecesJointes } from './ged.js';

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
  z.innerHTML = `${entete(T.titre, T.sous, saisie() ? `<button class="btn primaire" id="bnt">${ic('plus')}Nouveau ${T.un}</button>` : '')}
    <div class="resume"><div><small>Fiches actives</small><b>${l.filter((t) => t.actif).length}</b></div><div><small>Avec un solde</small><b>${l.filter((t) => t.solde > 0).length}</b></div><div class="fort"><small>${T.solde} au total</small><b>${fcfa(total)}</b></div></div>
    <div class="carte" id="ttiers"></div>`;
  if (saisie()) $('#bnt').onclick = () => formTiers(type);
  tableau($('#ttiers'), {
    lignes: l, vide: `Aucun ${T.un} enregistré. Créez la première fiche avec « Nouveau ${T.un} ».`,
    clic: (t) => (saisie() ? formTiers(type, t) : null),
    filtres: [{ cle: 'actif', titre: 'Fiches', defaut: '1', options: [['1', 'Actives'], ['0', 'Désactivées'], ['', 'Toutes']], test: (t, v) => String(t.actif) === v }],
    colonnes: [
      { titre: 'Code', cle: 'code', rendu: (t) => `<b>${esc(t.code)}</b>` },
      { titre: 'Nom', cle: 'nom', rendu: (t) => `${esc(t.nom)}${t.contact ? `<small class="bloc">${esc(t.contact)}</small>` : ''}` },
      { titre: 'NIU', cle: 'niu' }, { titre: 'Téléphone', cle: 'telephone' },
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
    ${champ('adresse', 'Adresse', `maxlength="250" value="${v('adresse')}"`)}
    <div class="grille">${champ('telephone', 'Téléphone', `maxlength="60" value="${v('telephone')}"`)}${champ('email', 'Email', `type="email" maxlength="150" value="${v('email')}"`)}${champ('contact', 'Personne à contacter', `maxlength="150" value="${v('contact')}"`)}</div>
    <div><label for="notes">Notes</label><textarea id="notes" name="notes" rows="2" maxlength="500">${v('notes')}</textarea></div>
    ${t ? `<label class="case"><input type="checkbox" name="actif" ${t.actif ? 'checked' : ''}> Fiche active</label>` : ''}
    <p class="err" role="alert"></p><div class="actions"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn primaire" type="submit">Enregistrer</button></div></form>`, { large: true });
  formulaire(d, async (fd) => {
    const b = Object.fromEntries(fd.entries());
    b.actif = t ? fd.get('actif') === 'on' : true;
    const r = await api(t ? `${T.api}/${t.id}` : T.api, { method: t ? 'PUT' : 'POST', body: b });
    fermerFenetre(d); toast(t ? 'Fiche enregistrée' : `Fiche ${r.code} créée`); rafraichir();
  });
}
// Création rapide depuis un formulaire de facture : renvoie l'id créé.
function creerTiersRapide(type) {
  return new Promise((res) => {
    const d = fenetre(`Nouveau ${TIERS[type].un}`, `<form class="pile">${champ('nom', 'Nom ou raison sociale', 'required maxlength="150"')}<div class="grille">${champ('niu', 'NIU', 'maxlength="40"')}${champ('telephone', 'Téléphone', 'maxlength="60"')}</div>
      <p class="err" role="alert"></p><div class="actions"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn primaire" type="submit">Créer</button></div></form>`);
    formulaire(d, async (fd) => { const r = await api(TIERS[type].api, { method: 'POST', body: Object.fromEntries(fd.entries()) }); fermerFenetre(d); toast(`Fiche ${r.code} créée`); res(r.id); });
  });
}

// ---------- Factures clients ----------
const ONGLETS_FAC = [['', 'Toutes'], ['brouillon', 'Brouillons'], ['en_attente', 'À valider'], ['impayee', 'Impayées'], ['en_retard', 'En retard'], ['payee', 'Payées'], ['annulee', 'Annulées']];
const testFac = (f, k) => (!k ? true : k === 'impayee' ? ['emise', 'partiellement_payee', 'en_retard'].includes(f.etat) : f.etat === k);
export async function vueFactures(z, { q }) {
  const l = await api('/api/factures');
  let onglet = q.get('etat') ?? (direction() && l.some(aVous) ? 'en_attente' : '');
  const emises = l.filter((f) => !['brouillon', 'en_attente', 'annulee'].includes(f.etat));
  z.innerHTML = `${entete('Factures clients', 'Brouillon, validation par la Direction, émission avec numéro définitif et QR de vérification, puis paiements en une ou plusieurs fois.',
    saisie() ? `<button class="btn primaire" id="bnf">${ic('plus')}Nouvelle facture</button>` : '')}
    <div class="resume"><div><small>Facturé (émis)</small><b>${fcfa(emises.reduce((s, f) => s + f.total_ttc, 0))}</b></div><div><small>Encaissé</small><b class="e">${fcfa(emises.reduce((s, f) => s + f.montant_paye, 0))}</b></div>
      <div><small>En retard</small><b class="s">${fcfa(l.filter((f) => f.etat === 'en_retard').reduce((s, f) => s + f.reste, 0))}</b></div><div class="fort"><small>Reste à encaisser</small><b>${fcfa(emises.reduce((s, f) => s + f.reste, 0))}</b></div></div>
    <div class="onglets" role="tablist">${ONGLETS_FAC.map(([k, t]) => `<button role="tab" data-onglet="${k}" aria-selected="${k === onglet}">${esc(t)} <span>${l.filter((f) => testFac(f, k)).length}</span></button>`).join('')}</div>
    <div class="carte" id="tfac"></div>`;
  if (saisie()) $('#bnf').onclick = () => formFacture();
  const t = () => tableau($('#tfac'), {
    lignes: l.filter((f) => testFac(f, onglet)), clic: (f) => aller(`/compta/factures/${f.id}`),
    vide: onglet ? 'Aucune facture dans cette catégorie.' : 'Aucune facture pour le moment. Créez la première avec « Nouvelle facture ».',
    colonnes: [
      { titre: 'N°', cle: 'numero', rendu: (f) => (f.numero ? `<b>${esc(f.numero)}</b>` : '<small>Brouillon</small>') },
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

export async function formFacture(f = null) {
  if (!saisie()) return;
  const [clients, taxes, comptes] = await Promise.all([api('/api/clients'), api('/api/taxes'), optionsComptes((n) => /^7/.test(n), f?.compte_produit || '706')]);
  const actifs = clients.filter((c) => c.actif);
  const d = fenetre(f ? 'Modifier le brouillon' : 'Nouvelle facture client', `<form class="pile">
    <div class="grille"><div><label for="client_id">Client</label><div class="avec-bouton"><select id="client_id" name="client_id" required><option value="">Choisir…</option>${actifs.map((c) => `<option value="${c.id}" ${c.id === f?.client_id ? 'selected' : ''} data-delai="${c.delai_paiement}">${esc(c.nom)}</option>`).join('')}</select><button type="button" class="btn petit" id="ncli">${ic('plus')}Nouveau</button></div></div>
      ${dateChamp('date_emission', 'Date de la facture', f?.date_emission || auj(), '')}${champ('date_echeance', 'Échéance', `type="date" value="${esc(f?.date_echeance || '')}"`, 'Vide : calculée selon le délai du client.')}</div>
    <div class="grille">${champ('objet', 'Objet', `maxlength="300" value="${esc(f?.objet || '')}"`)}${champ('reference_client', 'Référence du client (bon de commande…)', `maxlength="100" value="${esc(f?.reference_client || '')}"`)}</div>
    <label>Lignes</label><div class="lignes-saisie" id="lignes"></div><button type="button" class="btn petit" id="plus">${ic('plus')}Ajouter une ligne</button>
    <div class="grille">${choix('taxe', 'Taxe', taxes.filter((x) => x.actif).map((x) => [x.code, `${x.libelle || x.code} (${String(x.taux).replace('.', ',')} %)${x.source ? '' : ' · taux à confirmer'}`]), f?.taxe || 'EXO')}
      <div><label for="compte_produit">Compte de produit</label><select id="compte_produit" name="compte_produit">${comptes}</select></div></div>
    <div class="total" id="total"></div>
    <div><label for="conditions">Conditions de règlement</label><textarea id="conditions" name="conditions" rows="2" maxlength="500" placeholder="Vide : conditions par défaut des paramètres">${esc(f?.conditions || '')}</textarea></div>
    <p class="aide">La facture reste un brouillon modifiable. Elle reçoit son numéro définitif et son QR de vérification une fois validée par la Direction.</p>
    <p class="err" role="alert"></p><div class="actions"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn primaire" type="submit">Enregistrer le brouillon</button></div></form>`, { large: true });
  const zl = $('#lignes', d);
  const calc = () => {
    const ht = $$('.l', zl).reduce((s, l) => s + Math.round((Number($('[data-k=quantite]', l).value.replace(',', '.')) || 0) * entierChamp($('[data-k=prix_unitaire]', l).value)), 0);
    const tx = taxes.find((x) => x.code === $('#taxe', d).value)?.taux || 0;
    const tva = Math.round((ht * tx) / 100);
    $('#total', d).innerHTML = `Total HT : ${fcfa(ht)}${tva ? ` · Taxe : ${fcfa(tva)}` : ''} · <b>Total TTC : ${fcfa(ht + tva)}</b>`;
  };
  const ajout = (l = {}) => {
    const x = document.createElement('div'); x.className = 'l lf';
    x.innerHTML = `<input placeholder="Désignation" data-k="designation" required maxlength="300" aria-label="Désignation" value="${esc(l.designation || '')}"><input placeholder="Qté" data-k="quantite" value="${esc(l.quantite ?? 1)}" inputmode="decimal" aria-label="Quantité"><input placeholder="Unité" data-k="unite" maxlength="20" aria-label="Unité" value="${esc(l.unite || '')}"><input placeholder="Prix unitaire" data-k="prix_unitaire" inputmode="numeric" required aria-label="Prix unitaire" value="${l.prix_unitaire ?? ''}"><button type="button" class="btn-ic" aria-label="Retirer la ligne">${ic('fermer')}</button>`;
    zl.append(x); $('button', x).onclick = () => { if (zl.children.length > 1) { x.remove(); calc(); } };
  };
  (f?.lignes?.length ? f.lignes : [{}]).forEach(ajout);
  $('#plus', d).onclick = () => ajout();
  zl.addEventListener('input', calc); $('#taxe', d).onchange = calc; calc();
  $('#ncli', d).onclick = async () => {
    const id = await creerTiersRapide('client');
    const c = (await api('/api/clients')).find((x) => x.id === id);
    if (c) { $('#client_id', d).insertAdjacentHTML('beforeend', `<option value="${c.id}">${esc(c.nom)}</option>`); $('#client_id', d).value = c.id; }
  };
  formulaire(d, async (fd) => {
    const b = Object.fromEntries(fd.entries());
    b.lignes = $$('.l', zl).map((l) => Object.fromEntries($$('[data-k]', l).map((i) => [i.dataset.k, i.dataset.k === 'prix_unitaire' ? entierChamp(i.value) : i.value])));
    const r = await api(f ? `/api/factures/${f.id}` : '/api/factures', { method: f ? 'PUT' : 'POST', body: b });
    fermerFenetre(d); toast('Brouillon enregistré'); aller(`/compta/factures/${r.id}`); rafraichir();
  });
}

export async function vueFacture(z, { args }) {
  const id = +args[0];
  const f = await api(`/api/factures/${id}`);
  const peutAvis = peutDonnerAvis(f);
  const estEmise = f.statut === 'emise';
  const peutPayer = saisie() && estEmise && f.reste > 0;
  const peutAnnuler = f.statut !== 'annulee' && ((f.statut === 'brouillon' && f.created_by === ctx.moi.id) || direction_ou_admin());
  const histo = [
    { ic: 'documents', t: `Établie par ${esc(f.etabli_par)}`, at: f.created_at },
    ...(f.motif && f.statut === 'brouillon' ? [{ ic: 'croix', cls: 'rejete', t: esc(f.motif) }] : []),
    ...avisHisto(f.validations),
    ...(f.emise_at ? [{ ic: 'verifier', cls: 'valide', t: `Émise sous le n° <b>${esc(f.numero)}</b> · code <b class="code">${esc(f.code)}</b>`, at: f.emise_at }] : []),
    ...f.paiements.map((p) => ({ ic: p.annule ? 'croix' : 'caisse', cls: p.annule ? 'rejete' : 'valide', t: `${p.annule ? 'Paiement annulé' : 'Paiement reçu'} ${esc(p.numero)} · ${fcfa(p.montant)} · ${esc(MODES[p.mode] || p.mode)}${p.annule ? ` · ${esc(p.motif_annulation || '')}` : ''}`, at: p.created_at })),
    ...(f.statut === 'annulee' ? [{ ic: 'croix', cls: 'rejete', t: `Annulée : ${esc(f.motif || '')}` }] : []),
  ];
  z.innerHTML = `<a class="retour" href="#/compta/factures">${ic('retour')}Factures clients</a>
    <div class="page-tete fiche-tete"><div><p class="surtitre">Facture client · ${esc(f.client)}</p><h1>${esc(f.numero || 'Brouillon')} ${etat(f.etat)}</h1></div>
      <div class="page-actions">
        ${f.numero ? `<a class="btn" href="/imprimer/facture/${f.id}" target="_blank" rel="noopener">${ic('imprimer')}Imprimer / PDF</a>` : `<a class="btn" href="/imprimer/facture/${f.id}" target="_blank" rel="noopener">${ic('imprimer')}Aperçu</a>`}
        ${saisie() && f.statut === 'brouillon' ? `<button class="btn" id="bmod">Modifier</button><button class="btn primaire" id="bsou">Soumettre à la Direction</button>` : ''}
        ${peutAnnuler ? '<button class="btn danger-l" id="bann">Annuler</button>' : ''}
        ${boutonsAvis(peutAvis)}
        ${peutPayer ? `<button class="btn primaire" id="bpai">${ic('plus')}Enregistrer un paiement</button>` : ''}</div></div>
    ${f.statut === 'en_attente' ? `<div class="bandeau">${ic('horloge')}<span>En attente de validation par la Direction (${f.validations.filter((v) => v.decision === 'valide').length}/${f.requis}).${f.created_by === ctx.moi.id && direction() ? ' Vous avez établi cette facture : un autre membre de la Direction doit la valider.' : ''}</span></div>` : ''}
    ${f.statut === 'brouillon' && f.motif ? `<div class="bandeau rouge">${ic('alerte')}<span>${esc(f.motif)}. Corrigez puis soumettez à nouveau.</span></div>` : ''}
    ${f.etat === 'en_retard' ? `<div class="bandeau rouge">${ic('alerte')}<span>Échéance dépassée depuis le ${dfr(f.date_echeance)} : ${fcfa(f.reste)} restent à encaisser.</span></div>` : ''}
    <div class="fiche"><div>
      <div class="carte"><div class="montants"><div><small>Total TTC</small><b>${fcfa(f.total_ttc)}</b></div><div><small>Payé</small><b class="e">${fcfa(f.montant_paye)}</b></div><div><small>Reste à payer</small><b class="${f.reste ? 's' : ''}">${fcfa(f.reste)}</b></div></div>
        <dl class="det">${ligne('Client', `${esc(f.client)}${f.client_niu ? ` · NIU ${esc(f.client_niu)}` : ''}`)}${ligne('Date', dfr(f.date_emission))}${ligne('Échéance', dfr(f.date_echeance))}${ligne('Objet', esc(f.objet))}${ligne('Référence du client', esc(f.reference_client))}${ligne('Compte de produit', esc(f.compte_produit))}</dl>
        <table class="tb mini"><thead><tr><th>Désignation</th><th class="n">Qté</th><th class="n">Prix unitaire</th><th class="n">Montant HT</th></tr></thead><tbody>${f.lignes.map((l) => `<tr><td data-l="Désignation">${esc(l.designation)}</td><td class="n" data-l="Qté">${esc(String(l.quantite).replace('.', ','))} ${esc(l.unite)}</td><td class="n" data-l="Prix unitaire">${nb(l.prix_unitaire)}</td><td class="n" data-l="Montant HT">${nb(l.montant_ht)}</td></tr>`).join('')}</tbody>
          <tfoot><tr><td colspan="3">Total HT</td><td class="n">${nb(f.total_ht)}</td></tr>${f.total_taxes ? `<tr><td colspan="3">${esc(f.taxe)} ${String(f.taux).replace('.', ',')} %</td><td class="n">${nb(f.total_taxes)}</td></tr>` : ''}<tr><td colspan="3"><b>Total TTC</b></td><td class="n"><b>${nb(f.total_ttc)}</b></td></tr></tfoot></table></div>
      <div class="carte"><div class="carte-tete"><h2>Paiements</h2></div>${f.paiements.length ? `<div class="tb-zone"><table class="tb mini"><thead><tr><th>N°</th><th>Date</th><th>Mode</th><th>Référence</th><th class="n">Montant</th><th></th></tr></thead><tbody>${f.paiements.map((p) => `<tr class="${p.annule ? 'barre' : ''}"><td data-l="N°"><b>${esc(p.numero)}</b>${p.recu_numero ? `<small class="bloc"><a href="#/compta/pieces/${p.recu_id}">Reçu ${esc(p.recu_numero)}</a></small>` : ''}</td><td data-l="Date">${dfr(p.date)}</td><td data-l="Mode">${esc(MODES[p.mode] || p.mode)}${p.banque_nom ? `<small class="bloc">${esc(p.banque_nom)}</small>` : ''}${p.cheque_id ? `<small class="bloc"><a href="#/compta/cheques/${p.cheque_id}">Chèque ${esc(ETATS[p.cheque_statut] || p.cheque_statut)}</a></small>` : ''}</td><td data-l="Référence">${esc(p.reference)}</td><td class="n" data-l="Montant">${nb(p.montant)}</td><td>${!p.annule && direction_ou_admin() ? `<button class="btn petit danger-l" data-annpai="${p.id}" data-num="${esc(p.numero)}">Annuler</button>` : p.annule ? etat('annule') : ''}</td></tr>`).join('')}</tbody></table></div>` : `<p class="vide-court">${estEmise ? 'Aucun paiement reçu.' : 'Les paiements s’enregistrent une fois la facture émise.'}</p>`}</div>
      <div id="pj"></div></div>
      <div class="colonne"><div class="carte"><h2>Historique</h2>${historique(histo)}</div>${blocVerif(f.code)}
        <div class="carte"><h2>Facturation électronique (SFEC)</h2><p class="aide">Statut : <b>${esc({ non_transmise: 'non transmise', pret: 'prête', transmise: 'transmise' }[f.sfec_statut] || f.sfec_statut || 'non transmise')}</b>. La transmission à la DGI sera activée après l’homologation de la plateforme et la remise des clés SFEC de l’entreprise.</p></div></div></div>`;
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
  const bq = await optionsBanques();
  const d = fenetre(`Paiement · facture ${f.numero}`, `<form class="pile">
    <div class="grille">${dateChamp('date', 'Date du paiement')}${champ('montant', 'Montant reçu (FCFA)', `inputmode="numeric" required value="${f.reste}"`, `Reste à payer : ${fcfa(f.reste)}`)}${choix('mode', 'Mode', Object.entries(MODES), 'virement')}</div>
    <div class="grille" id="z-bq">${`<div><label for="banque_id">Compte crédité</label><select id="banque_id" name="banque_id">${bq}</select></div>`}</div>
    <div class="grille">${champ('reference', 'Référence (n° de chèque, de virement, de transaction)', 'maxlength="80"')}<div id="z-ch" hidden>${champ('banque_tiree', 'Banque du chèque', 'maxlength="80"')}</div>${champ('remis_par', 'Remis par', 'maxlength="150"')}</div>
    <p class="aide" id="aide-mode"></p>
    <p class="err" role="alert"></p><div class="actions"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn primaire" type="submit">Enregistrer le paiement</button></div></form>`, { large: true });
  const maj = () => {
    const m = $('#mode', d).value;
    $('#z-bq', d).hidden = ['especes', 'cheque'].includes(m);
    $('#z-ch', d).hidden = m !== 'cheque';
    $('#reference', d).required = m === 'cheque';
    $('#aide-mode', d).textContent = { especes: 'Les espèces entrent dans la caisse de la Direction : un reçu client numéroté avec QR est émis.', cheque: 'Le chèque est inscrit au registre des chèques (statut « Reçu »). Il passera en banque à son dépôt puis à son encaissement.' }[m] || 'Le montant est inscrit au crédit du compte choisi. Un reçu numéroté avec QR est émis.';
  };
  $('#mode', d).onchange = maj; maj();
  formulaire(d, async (fd) => {
    const b = Object.fromEntries(fd.entries()); b.montant = entierChamp(b.montant);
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
    filtres: [{ cle: 'mode', titre: 'Mode', options: [['', 'Tous'], ...Object.entries(MODES)], test: (p, v) => p.mode === v }],
    colonnes: [
      { titre: 'N°', cle: 'numero', rendu: (p) => `<b>${esc(p.numero)}</b>${p.recu_numero ? `<small class="bloc">Reçu ${esc(p.recu_numero)}</small>` : ''}` },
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
    saisie() ? `<button class="btn primaire" id="bnff">${ic('plus')}Enregistrer une facture</button>` : '')}
    <div class="resume"><div><small>Factures validées</small><b>${fcfa(valides.reduce((s, f) => s + f.total_ttc, 0))}</b></div><div><small>Réglé</small><b class="e">${fcfa(valides.reduce((s, f) => s + f.montant_regle, 0))}</b></div>
      <div><small>En attente de validation</small><b>${fcfa(l.filter((f) => f.etat === 'en_attente').reduce((s, f) => s + f.total_ttc, 0))}</b></div><div class="fort"><small>Reste à régler</small><b>${fcfa(valides.reduce((s, f) => s + f.reste, 0))}</b></div></div>
    <div class="onglets" role="tablist">${ONGLETS_FF.map(([k, t]) => `<button role="tab" data-onglet="${k}" aria-selected="${k === onglet}">${esc(t)} <span>${l.filter((f) => testFF(f, k)).length}</span></button>`).join('')}</div>
    <div class="carte" id="tff"></div>`;
  if (saisie()) $('#bnff').onclick = () => formFF();
  const t = () => tableau($('#tff'), {
    lignes: l.filter((f) => testFF(f, onglet)), clic: (f) => aller(`/compta/fournisseurs-factures/${f.id}`),
    vide: onglet ? 'Aucune facture dans cette catégorie.' : 'Aucune facture fournisseur pour le moment.',
    colonnes: [
      { titre: 'N° interne', cle: 'numero', rendu: (f) => `<b>${esc(f.numero)}</b><small class="bloc">Réf. ${esc(f.reference)}</small>`, texte: (f) => `${f.numero} ${f.reference}` },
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

export async function formFF() {
  if (!saisie()) return;
  const [frs, taxes, comptes] = await Promise.all([api('/api/fournisseurs'), api('/api/taxes'), optionsComptes((n) => /^[26]/.test(n) && n.length >= 3, '6055')]);
  const d = fenetre('Enregistrer une facture fournisseur', `<form class="pile">
    <div class="grille"><div><label for="fournisseur_id">Fournisseur</label><div class="avec-bouton"><select id="fournisseur_id" name="fournisseur_id" required><option value="">Choisir…</option>${frs.filter((x) => x.actif).map((x) => `<option value="${x.id}">${esc(x.nom)}</option>`).join('')}</select><button type="button" class="btn petit" id="nfrs">${ic('plus')}Nouveau</button></div></div>
      ${champ('reference', 'N° de la facture du fournisseur', 'required maxlength="80"')}${dateChamp('date_facture', 'Date de la facture')}</div>
    <div class="grille">${champ('nature', "Nature de l'achat ou de la prestation", 'required maxlength="300"')}<div><label for="compte_charge">Compte de charge</label><select id="compte_charge" name="compte_charge">${comptes}</select></div></div>
    <div class="grille">${champ('total_ht', 'Montant HT (FCFA)', 'inputmode="numeric" required')}${choix('taxe', 'Taxe', taxes.filter((x) => x.actif).map((x) => [x.code, `${x.libelle || x.code} (${String(x.taux).replace('.', ',')} %)`]), 'EXO')}${champ('date_echeance', 'Échéance', 'type="date"', 'Vide : selon le délai du fournisseur.')}</div>
    <div class="grille">${champ('departement', 'Département concerné', 'maxlength="100"')}${champ('demandeur', 'Demandeur', 'maxlength="150"')}</div>
    <div class="total" id="total"></div><p class="aide" id="regle"></p>
    <p class="aide">Après l’enregistrement, joignez la facture scannée depuis sa fiche. Elle part ensuite en validation auprès de la Direction.</p>
    <p class="err" role="alert"></p><div class="actions"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn primaire" type="submit">Enregistrer</button></div></form>`, { large: true });
  const p = await api('/api/parametres');
  const calc = () => {
    const ht = entierChamp($('#total_ht', d).value), tx = taxes.find((x) => x.code === $('#taxe', d).value)?.taux || 0, ttc = ht + Math.round((ht * tx) / 100);
    $('#total', d).innerHTML = `<b>Total TTC : ${fcfa(ttc)}</b>`;
    $('#regle', d).textContent = ttc >= p.seuil_double_signature ? `À partir de ${fcfa(p.seuil_double_signature)} : deux validations de la Direction.` : 'Une validation de la Direction.';
  };
  d.addEventListener('input', calc); $('#taxe', d).onchange = calc; calc();
  $('#nfrs', d).onclick = async () => {
    const id = await creerTiersRapide('fournisseur');
    const c = (await api('/api/fournisseurs')).find((x) => x.id === id);
    if (c) { $('#fournisseur_id', d).insertAdjacentHTML('beforeend', `<option value="${c.id}">${esc(c.nom)}</option>`); $('#fournisseur_id', d).value = c.id; }
  };
  formulaire(d, async (fd) => {
    const b = Object.fromEntries(fd.entries()); b.total_ht = entierChamp(b.total_ht);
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
  const histo = [
    { ic: 'documents', t: `Enregistrée par ${esc(f.etabli_par)}`, at: f.created_at }, ...avisHisto(f.validations),
    ...(f.valide_at ? [{ ic: 'verifier', cls: 'valide', t: `Validée${f.code ? ` · code <b class="code">${esc(f.code)}</b>` : ''}`, at: f.valide_at }] : []),
    ...f.reglements.map((r) => ({ ic: r.annule ? 'croix' : 'caisse', cls: r.annule ? 'rejete' : 'valide', t: `${r.annule ? 'Règlement annulé' : 'Réglé'} ${esc(r.numero)} · ${fcfa(r.montant)} · ${esc(MODES[r.mode] || r.mode)}`, at: r.created_at })),
    ...(['annulee', 'rejetee'].includes(f.statut) ? [{ ic: 'croix', cls: 'rejete', t: `${f.statut === 'annulee' ? 'Annulée' : 'Rejetée'} : ${esc(f.motif || '')}` }] : []),
  ];
  z.innerHTML = `<a class="retour" href="#/compta/fournisseurs-factures">${ic('retour')}Factures fournisseurs</a>
    <div class="page-tete fiche-tete"><div><p class="surtitre">Facture fournisseur · ${esc(f.fournisseur)} · réf. ${esc(f.reference)}</p><h1>${esc(f.numero)} ${etat(f.etat)}</h1></div>
      <div class="page-actions">${peutAnnuler ? '<button class="btn danger-l" id="bann">Annuler</button>' : ''}${boutonsAvis(peutAvis)}${peutRegler ? `<button class="btn primaire" id="breg">${ic('plus')}Enregistrer un règlement</button>` : ''}</div></div>
    ${f.statut === 'en_attente' ? `<div class="bandeau">${ic('horloge')}<span>En attente de la Direction : ${valides} validation${valides > 1 ? 's' : ''} sur ${f.requis}.${f.requis > 1 ? ' Ce montant demande deux personnes différentes.' : ''}</span></div>` : ''}
    <div class="fiche"><div>
      <div class="carte"><div class="montants"><div><small>Total TTC</small><b>${fcfa(f.total_ttc)}</b></div><div><small>Réglé</small><b class="e">${fcfa(f.montant_regle)}</b></div><div><small>Reste à régler</small><b class="${f.reste ? 's' : ''}">${fcfa(f.reste)}</b></div></div>
        <dl class="det">${ligne('Fournisseur', `${esc(f.fournisseur)}${f.fournisseur_niu ? ` · NIU ${esc(f.fournisseur_niu)}` : ''}`)}${ligne('Référence', esc(f.reference))}${ligne('Date', dfr(f.date_facture))}${ligne('Échéance', dfr(f.date_echeance))}${ligne('Nature', esc(f.nature))}${ligne('Compte', esc(f.compte_charge))}
          ${ligne('Montant HT', fcfa(f.total_ht))}${f.total_taxes ? ligne(`${f.taxe} ${String(f.taux).replace('.', ',')} %`, fcfa(f.total_taxes)) : ''}${ligne('Département', esc(f.departement))}${ligne('Demandeur', esc(f.demandeur))}</dl></div>
      <div class="carte"><div class="carte-tete"><h2>Règlements</h2></div>${f.reglements.length ? `<div class="tb-zone"><table class="tb mini"><thead><tr><th>N°</th><th>Date</th><th>Mode</th><th>Référence</th><th class="n">Montant</th><th></th></tr></thead><tbody>${f.reglements.map((r) => `<tr class="${r.annule ? 'barre' : ''}"><td data-l="N°"><b>${esc(r.numero)}</b>${r.bon ? `<small class="bloc">Bon ${esc(r.bon)}</small>` : ''}</td><td data-l="Date">${dfr(r.date)}</td><td data-l="Mode">${esc(MODES[r.mode] || r.mode)}${r.banque_nom ? `<small class="bloc">${esc(r.banque_nom)}</small>` : ''}${r.cheque_id ? `<small class="bloc"><a href="#/compta/cheques/${r.cheque_id}">Chèque ${esc(ETATS[r.cheque_statut] || r.cheque_statut)}</a></small>` : ''}</td><td data-l="Référence">${esc(r.reference)}</td><td class="n" data-l="Montant">${nb(r.montant)}</td><td>${!r.annule && direction_ou_admin() ? `<button class="btn petit danger-l" data-annreg="${r.id}" data-num="${esc(r.numero)}">Annuler</button>` : r.annule ? etat('annule') : ''}</td></tr>`).join('')}</tbody></table></div>` : `<p class="vide-court">${f.statut === 'validee' ? 'Aucun règlement.' : 'Le règlement est possible une fois la facture validée par la Direction.'}</p>`}</div>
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
  const d = fenetre(`Règlement · ${f.numero}`, `<form class="pile">
    <div class="grille">${dateChamp('date', 'Date du règlement')}${champ('montant', 'Montant (FCFA)', `inputmode="numeric" required value="${f.reste}"`, `Reste à régler : ${fcfa(f.reste)}`)}${choix('mode', 'Mode', Object.entries(MODES), f.reste > p.plafond_depense_especes ? 'virement' : 'especes')}</div>
    <div class="grille"><div id="z-bq"><label for="banque_id">Compte débité</label><select id="banque_id" name="banque_id">${bq}</select></div>${champ('reference', 'Référence (n° de chèque, de virement)', 'maxlength="80"')}</div>
    <p class="aide" id="aide-mode"></p>
    <p class="err" role="alert"></p><div class="actions"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn primaire" type="submit">Enregistrer le règlement</button></div></form>`, { large: true });
  const maj = () => {
    const m = $('#mode', d).value, mt = entierChamp($('#montant', d).value);
    $('#z-bq', d).hidden = m === 'especes';
    $('#reference', d).required = m === 'cheque';
    $('#aide-mode', d).textContent = m === 'especes' ? (mt > p.plafond_depense_especes ? `Au-delà de ${fcfa(p.plafond_depense_especes)}, pas de règlement en espèces : choisissez chèque ou virement.` : 'Un bon de sortie est créé dans le brouillard de caisse.') : m === 'cheque' ? 'Le chèque est inscrit au registre (statut « Émis ») et sort du compte bancaire choisi.' : 'Le montant sort du compte bancaire choisi.';
  };
  d.addEventListener('input', maj); $('#mode', d).onchange = maj; maj();
  formulaire(d, async (fd) => {
    const b = Object.fromEntries(fd.entries()); b.montant = entierChamp(b.montant);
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
    filtres: [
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
