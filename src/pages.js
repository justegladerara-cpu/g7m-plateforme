// Pages rendues par le serveur : vérification publique et documents à imprimer (A4, papier en-tête G7M).
import { esc, fcfa, dateFr, heureFr, lettres } from './lib.js';

// Papier en-tête officiel de Groupe 7M Services (modèle « Papier en-tête G7M.docx »).
export const SOCIETE = {
  nom: 'GROUPE 7M SERVICES',
  activites: [
    ['Prestation des services OFF/ON', 'Location du Personnel', 'Tuyauterie', 'Soudure'],
    ['Construction Industrielle', 'Formation', 'Commerce', 'Fourniture des Matériels Industriels'],
    ['Location Véhicule', 'Poste Autonome Compresseur', 'Travaux Bâtiment'],
  ],
  ville: 'POINTE-NOIRE', pays: 'RÉPUBLIQUE DU CONGO',
  adresse: ['Avenue Marien NGOUABI', 'Immeuble le KANGOUROU, KM4'],
  tel: '+242 05 696 3799 / 06 566 74 16', email: 'rh.g7mservices@gmail.com',
  rccm: 'CG/PNR/16B 884', niu: 'M2016110000159132', regime: 'Réel – Division : U.P.E',
  banque: 'Compte n° : 37220020337 | RIB 46 | Code SWIFT : ECOC CGCG | IBAN : CG39 30014 00002 37220020337 46',
};

const STATUTS = { en_attente: 'En attente de validation', valide: 'Validé', execute: 'Exécuté', rejete: 'Rejeté', annule: 'Annulé' };

function gabarit(titre, corps, { impression = false } = {}) {
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(titre)}</title><link rel="stylesheet" href="/feuille.css">${impression ? '<script src="/impression.js" defer></script>' : ''}</head>
<body class="${impression ? 'imp' : 'pub'}">${corps}</body></html>`;
}

export function entete() {
  return `<header class="ent"><img class="ent-logo" src="/logo-g7m.png" alt="Groupe 7M Services">
    <div class="ent-txt"><div class="soc">${SOCIETE.nom}</div>${SOCIETE.activites.map((l) => `<div class="act">${l.map(esc).join(' <i>•</i> ')}</div>`).join('')}
    <div class="lieu">${SOCIETE.ville} &nbsp;|&nbsp; ${SOCIETE.pays}</div></div></header>`;
}
export function pied() {
  return `<footer class="pied"><div class="pied-cols">
    <div><b>SIÈGE SOCIAL</b><span>Adresse : ${esc(SOCIETE.adresse[0])}</span><span>${esc(SOCIETE.adresse[1])}</span></div>
    <div><b>CONTACT</b><span>Tél : ${esc(SOCIETE.tel)}</span><span>Email : ${esc(SOCIETE.email)}</span></div>
    <div><b>IDENTIFICATION</b><span>RCCM : ${esc(SOCIETE.rccm)}</span><span>NIU : ${esc(SOCIETE.niu)}</span><span>Régime fiscal : ${esc(SOCIETE.regime)}</span></div>
    </div><div class="pied-banque">${esc(SOCIETE.banque)}</div></footer>`;
}

export function pageMessage(titre, texte) {
  return gabarit(titre, `<main class="carte">${entete()}<h1>${esc(titre)}</h1><p>${esc(texte)}</p><p><a href="/">Aller à la plateforme</a></p>${pied()}</main>`);
}

// ---------- Vérification publique ----------
export async function pageVerification(d, code, origin) {
  const formulaire = `<form class="verif" action="/verifier" method="get">
    <label for="code">Code de vérification inscrit sur le document</label>
    <div class="ligne"><input id="code" name="code" placeholder="G7M-XXXX-XXXX" value="${esc(code || '')}" autocomplete="off" required><button>Vérifier</button></div></form>`;
  let res = '';
  if (code && !d) {
    res = `<section class="res ko"><h2>Document introuvable</h2><p>Aucun document de Groupe 7M Services ne porte le code <b>${esc(code)}</b>. Vérifiez la saisie. Si le code est exact, ce document n'est pas authentique : signalez-le à la Direction.</p></section>`;
  } else if (d) {
    const annule = d.statut === 'annule';
    const ok = d.integre && !annule;
    const sign = d.validations.filter((v) => v.decision === 'valide');
    res = `<section class="res ${ok ? 'ok' : 'ko'}">
      <h2>${annule ? 'Document annulé' : d.integre ? 'Document authentique' : 'Document altéré'}</h2>
      <p>${annule ? `Ce document a été émis puis annulé par la Direction. Il n'a plus de valeur.` : d.integre ? 'Ce document a bien été émis et validé par Groupe 7M Services. Comparez les informations ci-dessous avec le papier que vous avez en main.' : "Les informations enregistrées ne correspondent plus à l'empreinte d'origine. Ne vous fiez pas à ce document et contactez la Direction."}</p>
      <dl>
        <dt>Document</dt><dd>${esc(d.nomType)}</dd>
        <dt>Numéro</dt><dd>${esc(d.numero)}</dd>
        <dt>Date</dt><dd>${esc(dateFr(d.date))}</dd>
        ${d.montant ? `<dt>Montant</dt><dd><b>${esc(fcfa(d.montant))}</b></dd>` : ''}
        ${d.tiers ? `<dt>${d.type === 'RCL' || d.type === 'FAC' ? 'Client' : 'Bénéficiaire'}</dt><dd>${esc(d.tiers)}</dd>` : ''}
        ${d.objet ? `<dt>Objet</dt><dd>${esc(d.objet)}</dd>` : ''}
        <dt>Établi par</dt><dd>${esc(d.etabli_par)}</dd>
        ${sign.map((v) => `<dt>Validé par</dt><dd>${esc(v.nom)}${v.fonction ? `, ${esc(v.fonction)}` : ''}<br><small>le ${esc(heureFr(v.at))}</small></dd>`).join('')}
        <dt>Code</dt><dd><code>${esc(d.code)}</code></dd>
        <dt>Empreinte</dt><dd><code class="emp">${esc(d.empreinte)}</code></dd>
      </dl></section>`;
  }
  return gabarit('Vérifier un document – Groupe 7M Services', `<main class="carte">${entete()}
    <h1>Vérifier l'authenticité d'un document</h1>
    <p>Chaque pièce validée par Groupe 7M Services porte un code unique et un QR code. Scannez le QR code ou saisissez le code pour vérifier qu'elle est authentique.</p>
    ${formulaire}${res}<p class="petit">Plateforme de vérification : ${esc(origin)}/verifier</p>${pied()}</main>`);
}

// ---------- Impressions ----------
function blocSignatures(d, sigs) {
  const cases = [];
  cases.push({ titre: d.type === 'RCL' ? 'Le caissier / la comptable' : 'Établi par', nom: d.etabli_par, img: sigs[d.created_by] });
  for (const v of d.validations.filter((x) => x.decision === 'valide')) {
    cases.push({ titre: 'Validé par la Direction', nom: `${v.nom}${v.fonction ? ', ' + v.fonction : ''}`, img: sigs[v.user_id], date: heureFr(v.at) });
  }
  if (d.type === 'DD' || d.type === 'PJM') cases.push({ titre: 'Bénéficiaire (reçu les fonds)', nom: d.tiers, vide: true });
  if (d.type === 'RCL') cases.push({ titre: 'Client', nom: d.tiers, vide: true });
  if (d.type === 'ARR') cases.push({ titre: 'Contrôlé par', nom: d.data.controleur || '', vide: true });
  if (d.type === 'BTC') cases.push({ titre: 'Reçu par le comptable externe', nom: '', vide: true });
  if (d.type === 'RBQ') cases.push({ titre: 'Cachet de la banque', nom: '', vide: true });
  const enAttente = d.requis - d.validations.filter((x) => x.decision === 'valide').length;
  for (let i = 0; i < enAttente && d.statut === 'en_attente'; i++) cases.push({ titre: 'Validation Direction', nom: 'en attente', vide: true });
  return `<section class="sigs">${cases.map((s) => `<div class="sig"><div class="st">${esc(s.titre)}</div>
    <div class="sz">${s.img && !s.vide && /^data:image\/(png|jpeg);base64,/.test(s.img) ? `<img src="${esc(s.img)}" alt="Signature">` : ''}</div>
    <div class="sn">${esc(s.nom)}</div>${s.date ? `<div class="sd">${esc(s.date)}</div>` : ''}</div>`).join('')}</section>`;
}

function blocVerif(d, origin) {
  if (!d.code) return `<section class="verifb attente"><b>Document non validé.</b> Il n'a pas encore de code de vérification et ne vaut pas autorisation.</section>`;
  return `<section class="verifb"><img class="qr" src="/qr/${esc(d.code)}.svg" alt="QR code de vérification">
    <div><div class="code">${esc(d.code)}</div><div>Vérifiez l'authenticité de ce document en scannant le QR code ou sur <b>${esc(origin)}/verifier</b></div>
    <div class="emp">Empreinte : ${esc(d.empreinte)}</div></div></section>`;
}

function corpsDocument(d) {
  const x = d.data;
  const info = (paires) => `<table class="info">${paires.filter((p) => p[1] !== undefined && p[1] !== '').map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table>`;
  const somme = (m, mot = 'Arrêtée la présente pièce à la somme de') => `<p class="lettres">${mot} : <b>${esc(lettres(m).toUpperCase())} FRANCS CFA</b> (${esc(fcfa(m))}).</p>`;
  const MODES = { especes: 'Espèces', cheque: 'Chèque', virement: 'Virement', mobile_money: 'Mobile Money', carte: 'Carte bancaire', autre: 'Autre' };
  switch (d.type) {
    case 'DD':
      return info([['Demandeur', x.demandeur], ['Service', x.service], ['Bénéficiaire', x.beneficiaire], ['Objet', d.objet], ['Nature', x.nature === 'avance' ? 'Avance au personnel (compte 421)' : `Dépense (compte ${x.compte})`], ['Mode de paiement', MODES[x.mode]], ['Justificatif', x.justificatif]]) +
        `<table class="lignes"><thead><tr><th>Désignation</th><th>Qté</th><th>Prix unitaire</th><th>Total</th></tr></thead><tbody>${x.lignes.map((l) => `<tr><td>${esc(l.designation)}</td><td class="n">${esc(String(l.quantite).replace('.', ','))}</td><td class="n">${esc(fcfa(l.pu))}</td><td class="n">${esc(fcfa(l.total))}</td></tr>`).join('')}</tbody>
        <tfoot><tr><th colspan="3">Total</th><th class="n">${esc(fcfa(d.montant))}</th></tr></tfoot></table>` + somme(d.montant);
    case 'PJM':
      return info([['Nature de la dépense', d.objet], ['Bénéficiaire', x.beneficiaire], ['Lieu', x.lieu], ['Pièce liée', x.reference], ['Raison de l’absence de reçu', x.raison], ['Montant', fcfa(d.montant)]]) +
        somme(d.montant) + `<p class="note">Je soussigné(e) certifie sur l'honneur la réalité de cette dépense, pour laquelle aucun reçu n'a pu être obtenu.</p>`;
    case 'ARR': {
      const lignes = [...Object.entries(x.billets).map(([v, n]) => ['Billet', v, n]), ...Object.entries(x.pieces).map(([v, n]) => ['Pièce', v, n])]
        .sort((p, q) => q[1] - p[1]);
      return info([['Période', x.periode === 'semaine' ? 'Semaine' : 'Journée'], ['Date', dateFr(d.date)]]) +
        `<table class="lignes"><thead><tr><th>Coupure</th><th>Valeur</th><th>Nombre</th><th>Montant</th></tr></thead><tbody>${lignes.map(([t, v, n]) => `<tr><td>${t}</td><td class="n">${esc(fcfa(v))}</td><td class="n">${esc(n)}</td><td class="n">${esc(fcfa(v * n))}</td></tr>`).join('') || '<tr><td colspan="4">Caisse vide</td></tr>'}</tbody>
        <tfoot><tr><th colspan="3">Total compté</th><th class="n">${esc(fcfa(x.total))}</th></tr><tr><th colspan="3">Solde théorique du brouillard</th><th class="n">${esc(fcfa(x.theorique))}</th></tr>
        <tr class="${x.ecart ? 'alerte' : ''}"><th colspan="3">Écart (${x.ecart > 0 ? 'excédent' : x.ecart < 0 ? 'manquant' : 'aucun'})</th><th class="n">${esc(fcfa(x.ecart))}</th></tr></tfoot></table>` +
        (x.observations ? `<p><b>Observations :</b> ${esc(x.observations)}</p>` : '') + `<p class="note">Un écart n'est jamais compensé ni reporté : il est noté tel quel et transmis au DGA le jour même.</p>`;
    }
    case 'RBQ':
      return info([['Banque', 'Ecobank Congo, agence Lumumba'], ['Compte', x.compte_bancaire], ['Déposant', x.deposant], ['Espèces remises', fcfa(x.especes)]]) +
        (x.cheques.length ? `<table class="lignes"><thead><tr><th>N° chèque</th><th>Banque</th><th>Tireur</th><th>Montant</th></tr></thead><tbody>${x.cheques.map((ch) => `<tr><td>${esc(ch.numero)}</td><td>${esc(ch.banque)}</td><td>${esc(ch.tireur)}</td><td class="n">${esc(fcfa(ch.montant))}</td></tr>`).join('')}</tbody></table>` : '') +
        `<table class="lignes"><tfoot><tr><th>Total remis (espèces + chèques)</th><th class="n">${esc(fcfa(d.montant))}</th></tr></tfoot></table>` + somme(d.montant, 'Arrêté le présent bordereau à la somme de');
    case 'RCL':
      return info([['Reçu de', x.client], ['Objet', d.objet], ['Facture réglée', x.facture], ['Mode de paiement', MODES[x.mode]], ['Référence', x.reference], ['Remis par', x.remis_par]]) +
        `<p class="gros">${esc(fcfa(d.montant))}</p>` + somme(d.montant, 'Reçu la somme de');
    case 'BTC':
      return info([['Destinataire', x.destinataire], ['Période', `du ${dateFr(x.du)} au ${dateFr(x.au)}`], ['Nombre de pièces', x.mouvements.length + x.documents.length]]) +
        `<h3>Bons de caisse</h3><table class="lignes"><thead><tr><th>N°</th><th>Date</th><th>Libellé</th><th>Entrée</th><th>Sortie</th></tr></thead><tbody>${x.mouvements.map((m) => `<tr class="${m.annule ? 'barre' : ''}"><td>${esc(m.numero)}</td><td>${esc(dateFr(m.date))}</td><td>${esc(m.libelle)}${m.annule ? ' (ANNULÉ)' : ''}</td><td class="n">${m.sens === 'E' ? esc(fcfa(m.montant)) : ''}</td><td class="n">${m.sens === 'S' ? esc(fcfa(m.montant)) : ''}</td></tr>`).join('') || '<tr><td colspan="5">Aucun</td></tr>'}</tbody></table>
        <h3>Pièces justificatives</h3><table class="lignes"><thead><tr><th>N°</th><th>Date</th><th>Objet</th><th>Statut</th><th>Montant</th></tr></thead><tbody>${x.documents.map((m) => `<tr><td>${esc(m.numero)}</td><td>${esc(dateFr(m.date))}</td><td>${esc(m.objet)}</td><td>${esc(STATUTS[m.statut] || m.statut)}</td><td class="n">${m.montant ? esc(fcfa(m.montant)) : ''}</td></tr>`).join('') || '<tr><td colspan="5">Aucune</td></tr>'}</tbody></table>` +
        (x.observations ? `<p><b>Observations :</b> ${esc(x.observations)}</p>` : '');
  }
  return '';
}

export function pageDocument(d, sigs, origin, TYPES) {
  const filigrane = d.statut === 'annule' ? 'ANNULÉ' : d.statut === 'rejete' ? 'REJETÉ' : d.statut === 'en_attente' ? 'NON VALIDÉ' : '';
  const corps = `<div class="barre-imp"><button id="imprimer">Imprimer</button> <a href="/#/compta/pieces">Retour à la plateforme</a></div>
  <article class="a4">${filigrane ? `<div class="filigrane">${filigrane}</div>` : ''}${entete()}
  <div class="titre"><h1>${esc(TYPES[d.type].nom)}</h1><div class="num">N° <b>${esc(d.numero)}</b><br>Pointe-Noire, le ${esc(dateFr(d.date))}</div></div>
  ${corpsDocument(d)}
  ${d.motif && d.statut !== 'execute' ? `<p class="alerte">Motif : ${esc(d.motif)}</p>` : ''}
  ${d.statut === 'execute' ? `<p class="note">Exécuté le ${esc(heureFr(d.execute_at))}${d.mouvements.length ? ` – bon de caisse ${esc(d.mouvements.map((m) => m.numero).join(', '))}` : ''}${d.motif ? ` – ${esc(d.motif)}` : ''}.</p>` : ''}
  ${blocSignatures(d, sigs)}
  ${blocVerif(d, origin)}
  ${pied()}</article>`;
  return gabarit(`${d.numero} – Groupe 7M Services`, corps, { impression: true });
}

export function pageBrouillard(b, origin) {
  const corps = `<div class="barre-imp"><button id="imprimer">Imprimer</button> <a href="/#/compta/brouillard">Retour à la plateforme</a></div>
  <article class="a4 paysage">${entete()}
  <div class="titre"><h1>Brouillard de caisse</h1><div class="num">Du ${esc(dateFr(b.du))} au ${esc(dateFr(b.au))}<br>Caisse de la Direction</div></div>
  <table class="lignes"><thead><tr><th>Date</th><th>N° bon</th><th>Libellé</th><th>Compte</th><th>Tiers</th><th>Entrée</th><th>Sortie</th><th>Solde</th></tr></thead>
  <tbody><tr class="report"><td colspan="7">Solde à l'ouverture</td><td class="n">${esc(fcfa(b.ouverture))}</td></tr>
  ${b.lignes.map((m) => `<tr class="${m.annule ? 'barre' : ''}"><td>${esc(dateFr(m.date))}</td><td>${esc(m.numero)}</td><td>${esc(m.libelle)}${m.annule ? ` (ANNULÉ : ${esc(m.motif_annulation)})` : ''}</td><td>${esc(m.compte)}</td><td>${esc(m.tiers)}</td><td class="n">${m.sens === 'E' ? esc(fcfa(m.montant)) : ''}</td><td class="n">${m.sens === 'S' ? esc(fcfa(m.montant)) : ''}</td><td class="n">${esc(fcfa(m.solde))}</td></tr>`).join('')}</tbody>
  <tfoot><tr><th colspan="5">Totaux de la période</th><th class="n">${esc(fcfa(b.entrees))}</th><th class="n">${esc(fcfa(b.sorties))}</th><th class="n">${esc(fcfa(b.cloture))}</th></tr></tfoot></table>
  <section class="sigs">${['La comptable', 'Le Coordonnateur administratif', 'Le DGA'].map((t) => `<div class="sig"><div class="st">${t}</div><div class="sz"></div><div class="sn"></div></div>`).join('')}</section>
  ${pied()}</article>`;
  return gabarit('Brouillard de caisse – Groupe 7M Services', corps, { impression: true });
}

export function pageAvances(liste, origin) {
  const corps = `<div class="barre-imp"><button id="imprimer">Imprimer</button> <a href="/#/compta/avances">Retour à la plateforme</a></div>
  <article class="a4">${entete()}
  <div class="titre"><h1>Fiche de suivi des avances au personnel</h1><div class="num">Situation au ${esc(dateFr(new Date(Date.now() + 3600e3).toISOString()))}</div></div>
  ${liste.map((p) => `<h3>${esc(p.nom)} – reste dû : ${esc(fcfa(p.reste))}</h3>
  <table class="lignes"><thead><tr><th>Date</th><th>N° bon</th><th>Libellé</th><th>Avance</th><th>Remboursement</th></tr></thead><tbody>
  ${p.lignes.map((l) => `<tr><td>${esc(dateFr(l.date))}</td><td>${esc(l.numero)}</td><td>${esc(l.libelle)}</td><td class="n">${l.sens === 'S' ? esc(fcfa(l.montant)) : ''}</td><td class="n">${l.sens === 'E' ? esc(fcfa(l.montant)) : ''}</td></tr>`).join('')}
  </tbody><tfoot><tr><th colspan="3">Totaux</th><th class="n">${esc(fcfa(p.avances))}</th><th class="n">${esc(fcfa(p.remboursements))}</th></tr></tfoot></table>`).join('') || '<p>Aucune avance enregistrée.</p>'}
  ${pied()}</article>`;
  return gabarit('Suivi des avances – Groupe 7M Services', corps, { impression: true });
}

// ---------- Facture client ----------
export function pageFacture(f, sigs, origin) {
  const histo = f.origine === 'historique';
  const filigrane = f.statut === 'annulee' ? 'ANNULÉE' : f.statut === 'brouillon' ? 'BROUILLON' : f.statut === 'en_attente' ? 'NON VALIDÉE' : histo ? 'COPIE' : '';
  const avecRemise = f.lignes.some((l) => l.remise_pct);
  const cols = avecRemise ? 5 : 4;
  const n = (v) => esc(String(v).replace('.', ','));
  const sansTaxe = !f.total_taxes;
  const signes = f.validations.filter((v) => v.decision === 'valide');
  const corps = `<div class="barre-imp"><button id="imprimer">Imprimer</button> <a href="/#/compta/factures/${f.id}">Retour à la plateforme</a></div>
  <article class="a4">${filigrane ? `<div class="filigrane">${filigrane}</div>` : ''}${entete()}
  <div class="titre"><h1>FACTURE${f.numero ? ` N° ${esc(f.numero)}` : ''}</h1><div class="num">Pointe-Noire, le ${esc(dateFr(f.date_emission))}<br>Échéance : <b>${esc(dateFr(f.date_echeance))}</b></div></div>
  <section class="fact-tiers"><div><div class="st">Facturé à</div><b>${esc(f.client)}</b>${f.client_adresse ? `<br>${esc(f.client_adresse)}` : ''}${f.client_niu ? `<br>NIU : ${esc(f.client_niu)}` : ''}${f.client_rccm ? `<br>RCCM : ${esc(f.client_rccm)}` : ''}</div>
    <div>${f.objet ? `<div class="st">Objet</div>${esc(f.objet)}` : ''}${f.reference_client ? `<div class="st" style="margin-top:6px">Référence client</div>${esc(f.reference_client)}` : ''}</div></section>
  <table class="lignes"><thead><tr><th>Désignation</th><th>Qté</th><th>Unité</th><th>Prix unitaire</th>${avecRemise ? '<th>Remise</th>' : ''}<th>Montant${sansTaxe ? '' : ' HT'}</th></tr></thead><tbody>
  ${f.lignes.map((l) => `<tr><td>${esc(l.designation)}</td><td class="n">${n(l.quantite)}</td><td>${esc(l.unite)}</td><td class="n">${esc(fcfa(l.prix_unitaire))}</td>${avecRemise ? `<td class="n">${l.remise_pct ? `${n(l.remise_pct)} %` : ''}</td>` : ''}<td class="n">${esc(fcfa(l.montant_ht))}</td></tr>`).join('')}</tbody>
  <tfoot>${f.remise ? `<tr><th colspan="${cols}">Remise</th><th class="n">− ${esc(fcfa(f.remise))}</th></tr>` : ''}${sansTaxe ? `<tr><th colspan="${cols}">Total</th><th class="n">${esc(fcfa(f.total_ttc))}</th></tr>`
    : `<tr><th colspan="${cols}">Total HT</th><th class="n">${esc(fcfa(f.total_ht))}</th></tr><tr><th colspan="${cols}">${esc(f.taxe)} (${n(f.taux)} %)</th><th class="n">${esc(fcfa(f.total_taxes))}</th></tr><tr><th colspan="${cols}">Total TTC</th><th class="n">${esc(fcfa(f.total_ttc))}</th></tr>`}</tfoot></table>
  <p class="lettres">Arrêtée la présente facture à la somme de : <b>${esc(lettres(f.total_ttc).toUpperCase())} FRANCS CFA</b> (${esc(fcfa(f.total_ttc))}).</p>
  ${f.conditions ? `<p><b>Conditions de paiement :</b> ${esc(f.conditions)}</p>` : ''}
  <p class="note">Règlement par virement ou chèque à l'ordre de GROUPE 7M SERVICES — ${esc(SOCIETE.banque)}</p>
  ${f.montant_paye ? `<p class="note">Déjà réglé : ${esc(fcfa(f.montant_paye))} — reste à payer : <b>${esc(fcfa(f.total_ttc - f.montant_paye))}</b></p>` : ''}
  <section class="sigs"><div class="sig"><div class="st">${histo ? 'Saisie par' : 'Établie par'}</div><div class="sz"></div><div class="sn">${esc(f.etabli_par)}</div></div>
  ${signes.map((v) => `<div class="sig"><div class="st">Pour la Direction</div><div class="sz">${sigs[v.user_id] && /^data:image\/(png|jpeg);base64,/.test(sigs[v.user_id]) ? `<img src="${esc(sigs[v.user_id])}" alt="Signature">` : ''}</div><div class="sn">${esc(v.nom)}${v.fonction ? ', ' + esc(v.fonction) : ''}</div><div class="sd">${esc(heureFr(v.at))}</div></div>`).join('')}</section>
  ${f.code ? `<section class="verifb"><img class="qr" src="/qr/${esc(f.code)}.svg" alt="QR code de vérification"><div><div class="code">${esc(f.code)}</div><div>Vérifiez l'authenticité de cette facture en scannant le QR code ou sur <b>${esc(origin)}/verifier</b></div><div class="emp">Empreinte : ${esc(f.empreinte)}</div></div></section>`
    : histo ? `<section class="verifb attente"><b>Copie d’une facture historique.</b> Facture n° ${esc(f.numero)} établie le ${esc(dateFr(f.date_emission))} hors de GroupSystem, saisie le ${esc(dateFr(String(f.created_at).slice(0, 10)))} par ${esc(f.etabli_par)}. Elle ne porte pas de code de vérification : l’original fait foi.</section>`
    : '<section class="verifb attente"><b>Facture non émise.</b> Elle n’a pas encore de numéro ni de code de vérification.</section>'}
  ${pied()}</article>`;
  return gabarit(`Facture ${f.numero || 'brouillon'} – Groupe 7M Services`, corps, { impression: true });
}

// Bon de caisse (BS / BE) au format du modèle « Pièces de caisse G7M » : deux exemplaires par page A4
// (souche gardée en caisse, exemplaire joint au justificatif), sur le papier en-tête de la société.
export function pageBon(m, ctx, origin) {
  const sortie = m.sens === 'S';
  const titre = sortie ? 'BON DE SORTIE DE CAISSE' : "BON D'ENTRÉE DE CAISSE";
  const champ = (k, v) => `<div class="bn-l"><span>${esc(k)}</span><b>${esc(v || '')}</b></div>`;
  const sig = (t, sous, nom, img, date) => `<div class="bn-s"><div class="bn-st">${esc(t)}<small>${esc(sous)}</small></div>
    <div class="bn-sz">${img && /^data:image\/(png|jpeg);base64,/.test(img) ? `<img src="${esc(img)}" alt="Signature">` : ''}</div>
    <div class="bn-sn">Nom : ${esc(nom || '')}</div>${date ? `<div class="bn-sd">${esc(date)}</div>` : ''}</div>`;
  const vals = ctx.validations || [];
  const signatures = sortie
    ? sig('Établi et payé par', 'Personne chargée de la caisse', ctx.etabli_par, ctx.sig_etabli) +
      sig('Autorisation 1', 'DG ou DGA', vals[0]?.nom, vals[0]?.signature, vals[0] ? heureFr(vals[0].at) : '') +
      sig('Autorisation 2', 'Obligatoire dès 50 000 FCFA', vals[1]?.nom, vals[1]?.signature, vals[1] ? heureFr(vals[1].at) : '') +
      sig('Bénéficiaire', '« Reçu la somme ci-dessus »', m.tiers, null)
    : sig('Remis par', 'Personne qui verse les fonds', m.tiers, null) +
      sig('Reçu par', 'Personne chargée de la caisse', ctx.etabli_par, ctx.sig_etabli) +
      sig('Visa Direction', 'DG ou DGA', vals[0]?.nom, vals[0]?.signature, vals[0] ? heureFr(vals[0].at) : '');
  const exemplaire = (lib) => `<section class="bn">${m.annule ? '<div class="filigrane petit-f">ANNULÉ</div>' : ''}
    ${entete()}
    <div class="bn-tete"><div class="bn-ex">${esc(lib)}</div><div class="bn-titre"><b>${titre}</b><span>N° ${esc(m.numero)}</span><span>Date : ${esc(dateFr(m.date))}</span></div></div>
    <div class="bn-champs">
      ${champ(sortie ? 'Bénéficiaire (nom, prénom)' : 'Remis par (nom, prénom)', m.tiers)}
      ${sortie && ctx.service ? champ('Fonction / Service', ctx.service) : ''}
      ${champ(sortie ? 'Motif de la dépense' : 'Objet du versement', m.libelle)}
      ${ctx.piece ? champ(sortie ? 'Pièce d’autorisation' : 'Pièce liée', ctx.piece) : ''}
      ${champ(sortie ? 'Imputation (comptable)' : 'Origine des fonds', `${m.compte}${ctx.intitule ? ' – ' + ctx.intitule : ''}`)}
    </div>
    <div class="bn-montant"><div class="bn-chiffres"><span>MONTANT (FCFA)</span><b>${esc(fcfa(m.montant))}</b></div>
      <div class="bn-lettres"><span>Montant en lettres</span><b>${esc(lettres(m.montant).toUpperCase())} FRANCS CFA</b></div></div>
    <div class="bn-sigs ${sortie ? '' : 'trois'}">${signatures}</div>
    ${m.annule ? `<p class="bn-note alerte">Bon annulé : ${esc(m.motif_annulation || '')}</p>` : `<p class="bn-note">${sortie ? 'Aucun paiement sans autorisation préalable et signature du bénéficiaire. Dès 50 000 FCFA : deux autorisations de personnes différentes. Au-delà de 250 000 FCFA : pas d’espèces (chèque ou virement).' : 'Tout versement en caisse donne lieu à ce bon numéroté, signé par la personne qui remet les fonds.'} Bon annulé : barrer « ANNULÉ » et conserver.</p>`}
    <div class="bn-pied">${esc(SOCIETE.nom)} · RCCM ${esc(SOCIETE.rccm)} · NIU ${esc(SOCIETE.niu)} · Tél. ${esc(SOCIETE.tel)} · ${esc(origin.replace(/^https?:\/\//, ''))}</div>
  </section>`;
  const corps = `<div class="barre-imp"><button id="imprimer">Imprimer</button> <a href="/#/compta/brouillard">Retour à la plateforme</a></div>
  <article class="a4 bons">${exemplaire('Souche (caisse)')}<div class="ciseaux">✂ - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -</div>${exemplaire('Exemplaire (justificatif)')}</article>`;
  return gabarit(`${m.numero} – Groupe 7M Services`, corps, { impression: true });
}
