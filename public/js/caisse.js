// Caisse de la Direction : brouillard, pièces (liste et fiche), avances, formulaires de création.
import { $, $$, esc, ic, api, toast, fcfa, nb, dfr, hfr, auj, badge, STATUTS, MODES, tableau, entete, etatVide, fenetre, fermerFenetre, formulaire, confirmerPuis, entierChamp } from './ui.js';
import { ctx, a, saisie, direction, aller } from './contexte.js';
import { piecesJointes } from './ged.js';

export const NOMS_TYPES = {
  DD: 'Demande de décaissement', PJM: 'Pièce justificative manquante', ARR: 'Arrêté de caisse',
  RBQ: 'Remise en banque', RCL: 'Reçu client', BTC: 'Transmission au comptable',
};
// Pièces que la comptabilité peut créer : [code, libellé, explication].
export const CREATIONS = [
  ['DD', 'Demande de décaissement', 'Dépense ou avance, validée par la Direction'],
  ['BE', 'Entrée en caisse', 'Approvisionnement, remboursement, apport'],
  ['RCL', 'Reçu client', 'Paiement reçu, reçu numéroté avec QR'],
  ['ARR', 'Arrêté de caisse', 'Comptage des billets et pièces'],
  ['PJM', 'Pièce manquante', 'Dépense sans reçu, visée par la Direction'],
  ['RBQ', 'Remise en banque', 'Bordereau de versement Ecobank'],
  ['BTC', 'Transmission au comptable', 'Bordereau des pièces de la période'],
];
const rafraichir = () => window.dispatchEvent(new Event('g7m:rafraichir'));
const qs = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v)).toString();
let PARAMS = null;
const params = async () => (PARAMS ||= await api('/api/parametres'));
export const oublierParams = () => { PARAMS = null; };

// ---------- Brouillard ----------
export async function vueBrouillard(z, { q }) {
  const d = new Date();
  const p = { du: q.get('du') || `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`, au: q.get('au') || auj() };
  const b = await api(`/api/mouvements?${qs(p)}`);
  const peutAnnuler = a('valider') || a('admin');
  z.innerHTML = `${entete('Brouillard de caisse', "Entrées, sorties et solde, ligne par ligne. Aucune ligne n'est supprimée : une erreur se corrige par une annulation motivée.",
    `<a class="btn" href="/imprimer/brouillard?${qs({ du: b.du, au: b.au })}" target="_blank" rel="noopener">${ic('imprimer')}Imprimer / PDF</a>${saisie() ? `<button class="btn secondaire" data-creer="BE">${ic('plus')}Entrée en caisse</button><button class="btn primaire" data-creer="DD">${ic('plus')}Demande de décaissement</button>` : ''}`)}
    <form class="barre-periode" id="fperiode"><label>Du <input type="date" name="du" value="${b.du}" required></label><label>Au <input type="date" name="au" value="${b.au}" required></label><button class="btn secondaire" type="submit">Afficher</button></form>
    <div class="resume"><div><small>Solde d'ouverture</small><b>${fcfa(b.ouverture)}</b></div><div><small>Entrées</small><b class="e">${fcfa(b.entrees)}</b></div><div><small>Sorties</small><b class="s">${fcfa(b.sorties)}</b></div><div class="fort"><small>Solde de clôture</small><b>${fcfa(b.cloture)}</b></div></div>
    <div class="carte" id="tbr"></div>`;
  $('#fperiode').onsubmit = (e) => { e.preventDefault(); aller(`/compta/brouillard?${new URLSearchParams(new FormData(e.target))}`); };
  lierCreation(z);
  tableau($('#tbr'), {
    lignes: b.lignes, vide: 'Aucun mouvement sur cette période.',
    clic: (m) => { if (m.doc_id) aller(`/compta/pieces/${m.doc_id}`); },
    filtres: [{ cle: 'sens', titre: 'Sens', options: [['', 'Tous'], ['E', 'Entrées'], ['S', 'Sorties']], test: (m, v) => m.sens === v }],
    colonnes: [
      { titre: 'Date', cle: 'date', rendu: (m) => dfr(m.date) },
      { titre: 'N° bon', cle: 'numero', rendu: (m) => `<b>${esc(m.numero)}</b>${m.doc_numero ? `<small class="bloc">${esc(m.doc_numero)}</small>` : ''}` },
      { titre: 'Libellé', cle: 'libelle', rendu: (m) => `${esc(m.libelle)}${m.annule ? ` ${badge('annule')}<small class="bloc">${esc(m.motif_annulation || '')}</small>` : ''}` },
      { titre: 'Compte', cle: 'compte' }, { titre: 'Tiers', cle: 'tiers' },
      { titre: 'Entrée', num: true, tri: (m) => (m.sens === 'E' ? m.montant : 0), classe: 'e', rendu: (m) => (m.sens === 'E' ? nb(m.montant) : '') },
      { titre: 'Sortie', num: true, tri: (m) => (m.sens === 'S' ? m.montant : 0), classe: 's', rendu: (m) => (m.sens === 'S' ? nb(m.montant) : '') },
      { titre: 'Solde', cle: 'solde', num: true, rendu: (m) => nb(m.solde) },
      { titre: 'Bon', rendu: (m) => `<span class="actions-ligne"><a class="btn petit" href="/imprimer/bon/${m.id}" target="_blank" rel="noopener" title="Imprimer le bon ${esc(m.numero)}" aria-label="Imprimer le bon ${esc(m.numero)}">${ic('imprimer')}</a><button class="btn petit" data-pjmv="${m.id}" data-num="${esc(m.numero)}" data-tiers="${esc(m.tiers || '')}" title="Bon signé et justificatifs" aria-label="Pièces jointes du bon ${esc(m.numero)}">${ic('documents')}${m.nb_fichiers ? `<small>${m.nb_fichiers}</small>` : ''}</button></span>` },
      ...(peutAnnuler ? [{ titre: '', rendu: (m) => (!m.annule && !m.doc_id ? `<button class="btn petit danger-l" data-annmv="${m.id}" data-num="${esc(m.numero)}">Annuler</button>` : '') }] : []),
    ],
  });
  $('#tbr').addEventListener('click', (e) => {
    const pj = e.target.closest('[data-pjmv]');
    if (pj) {
      e.stopPropagation();
      const f = fenetre(`Bon ${pj.dataset.num} : pièces jointes`, '<div id="pjmv"></div><div class="actions"><button type="button" class="btn" data-fermer>Fermer</button></div>');
      f.addEventListener('close', () => rafraichir(), { once: true });
      piecesJointes($('#pjmv', f), { cible_type: 'mouvement', cible_id: +pj.dataset.pjmv, cible_libelle: pj.dataset.num, tiers: pj.dataset.tiers, categories: ['piece_caisse', 'justificatif', 'recu'], titre: 'Bon signé et justificatifs' });
      return;
    }
    const bt = e.target.closest('[data-annmv]');
    if (bt) confirmerPuis({ titre: `Annuler le bon ${bt.dataset.num}`, texte: "L'annulation est définitive et tracée : la ligne reste visible, barrée, et une écriture d'extourne est passée en comptabilité.", motif: 'Motif de l’annulation', motifRequis: true, motDePasse: true, danger: true, bouton: "Confirmer l'annulation" },
      async (v) => { await api(`/api/mouvements/${bt.dataset.annmv}/annuler`, { method: 'POST', body: v }); toast('Annulation enregistrée'); rafraichir(); });
  });
}

function lierCreation(z) { $$('[data-creer]', z).forEach((b) => (b.onclick = () => formCreation(b.dataset.creer))); }

// ---------- Liste des pièces ----------
document.addEventListener('click', (e) => { const m = $('#mnp'); if (m && !e.target.closest('#bnp')) m.hidden = true; });
export async function vuePieces(z, { q }) {
  const liste = await api('/api/documents');
  const defaut = q.get('statut') ?? (direction() ? 'en_attente' : '');
  z.innerHTML = `${entete('Pièces de caisse', 'Demandes, reçus, arrêtés et bordereaux. Cliquez sur une pièce pour l’ouvrir, la valider ou l’imprimer.',
    saisie() ? `<div class="deroul"><button class="btn primaire" id="bnp">${ic('plus')}Nouvelle pièce</button><div class="menu" id="mnp" hidden>${CREATIONS.filter(([k]) => k !== 'BE').map(([k, t, s]) => `<button data-creer="${k}"><b>${esc(t)}</b><small>${esc(s)}</small></button>`).join('')}</div></div>` : '')}
    <div class="onglets" role="tablist">${[['', 'Toutes'], ...Object.entries(STATUTS)].map(([k, l]) => `<button role="tab" data-onglet="${k}" aria-selected="${k === defaut}">${esc(l)} <span>${liste.filter((d) => !k || d.statut === k).length}</span></button>`).join('')}</div>
    <div class="carte" id="tpi"></div>`;
  if (saisie()) {
    $('#bnp').onclick = (e) => { e.stopPropagation(); $('#mnp').hidden = !$('#mnp').hidden; };
  }
  lierCreation(z);
  let statut = defaut;
  const t = () => tableau($('#tpi'), {
    lignes: liste.filter((d) => !statut || d.statut === statut), clic: (d) => aller(`/compta/pieces/${d.id}`),
    vide: statut ? `Aucune pièce « ${STATUTS[statut].toLowerCase()} ».` : 'Aucune pièce pour le moment.',
    filtres: [{ cle: 'type', titre: 'Type', options: [['', 'Tous'], ...Object.entries(NOMS_TYPES)], test: (d, v) => d.type === v }],
    colonnes: [
      { titre: 'N°', cle: 'numero', rendu: (d) => `<b>${esc(d.numero)}</b>` }, { titre: 'Date', cle: 'date', rendu: (d) => dfr(d.date) },
      { titre: 'Type', cle: 'type', texte: (d) => NOMS_TYPES[d.type], rendu: (d) => esc(NOMS_TYPES[d.type] || d.type) },
      { titre: 'Objet', cle: 'objet', rendu: (d) => `${esc(d.objet)}${d.tiers ? `<small class="bloc">${esc(d.tiers)}</small>` : ''}`, texte: (d) => `${d.objet} ${d.tiers}` },
      { titre: 'Montant', cle: 'montant', num: true, rendu: (d) => (d.montant ? nb(d.montant) : '') },
      { titre: 'Validations', tri: (d) => d.nb_valid, rendu: (d) => (d.requis ? `<span class="progres" title="${d.nb_valid} sur ${d.requis}">${Array.from({ length: d.requis }, (_, i) => `<i class="${i < d.nb_valid ? 'on' : ''}"></i>`).join('')}</span> ${d.nb_valid}/${d.requis}` : '<small>Sans visa</small>') },
      { titre: 'Statut', cle: 'statut', rendu: (d) => `${badge(d.statut)}${direction() && d.statut === 'en_attente' && !d.deja_vote && d.created_by !== ctx.moi.id ? ' <span class="badge b-action">À vous</span>' : ''}` },
    ],
  });
  t();
  $$('[data-onglet]', z).forEach((b) => (b.onclick = () => { statut = b.dataset.onglet; $$('[data-onglet]', z).forEach((x) => x.setAttribute('aria-selected', x === b)); history.replaceState(null, '', `#/compta/pieces${statut ? '?statut=' + statut : ''}`); t(); }));
}

// ---------- Fiche d'une pièce ----------
export async function vueDetail(z, { args }) {
  const id = +args[0];
  const d = await api(`/api/documents/${id}`);
  const x = d.data;
  const T = ctx.cfg.TYPES[d.type];
  const valides = d.validations.filter((v) => v.decision === 'valide');
  const dejaVote = d.validations.some((v) => v.user_id === ctx.moi.id);
  const peutValider = direction() && d.statut === 'en_attente' && d.created_by !== ctx.moi.id && !dejaVote;
  const peutExecuter = saisie() && d.statut === 'valide' && T.execution;
  const peutAnnuler = d.statut !== 'annule' && (a('valider') || a('admin') || (d.created_by === ctx.moi.id && d.statut === 'en_attente'));
  const ligne = (k, v) => (v || v === 0 ? `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>` : '');
  let details = '';
  if (d.type === 'DD') details = ligne('Demandeur', `${esc(x.demandeur)}${x.service ? ` · ${esc(x.service)}` : ''}`) + ligne('Nature', `${x.nature === 'avance' ? 'Avance au personnel' : 'Dépense'} · compte ${esc(x.compte)}`) + ligne('Paiement', esc(MODES[x.mode])) + ligne('Justificatif prévu', esc(x.justificatif));
  if (d.type === 'PJM') details = ligne('Raison de l’absence de reçu', esc(x.raison)) + ligne('Lieu / trajet', esc(x.lieu)) + ligne('Pièce liée', esc(x.reference));
  if (d.type === 'ARR') details = ligne('Total compté', fcfa(x.total)) + ligne('Solde théorique', fcfa(x.theorique)) + ligne('Écart', `<b class="${x.ecart ? 's' : 'e'}">${fcfa(x.ecart)}</b>`) + ligne('Contre-compté par', esc(x.controleur)) + ligne('Observations', esc(x.observations));
  if (d.type === 'RBQ') details = ligne('Espèces', fcfa(x.especes)) + ligne('Compte', esc(x.compte_bancaire)) + ligne('Déposant', esc(x.deposant));
  if (d.type === 'RCL') details = ligne('Mode', `${esc(MODES[x.mode])} ${esc(x.reference)}`) + ligne('Facture réglée', esc(x.facture)) + ligne('Remis par', esc(x.remis_par));
  if (d.type === 'BTC') details = ligne('Période', `du ${dfr(x.du)} au ${dfr(x.au)}`) + ligne('Contenu', `${x.mouvements.length} bons de caisse, ${x.documents.length} pièces`) + ligne('Observations', esc(x.observations));
  let tableauLignes = '';
  if (d.type === 'DD') tableauLignes = `<table class="tb mini"><thead><tr><th>Désignation</th><th class="n">Qté</th><th class="n">Prix unitaire</th><th class="n">Total</th></tr></thead><tbody>${x.lignes.map((l) => `<tr><td data-l="Désignation">${esc(l.designation)}</td><td class="n" data-l="Qté">${esc(l.quantite)}</td><td class="n" data-l="Prix unitaire">${nb(l.pu)}</td><td class="n" data-l="Total">${nb(l.total)}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="3">Total</td><td class="n">${nb(d.montant)}</td></tr></tfoot></table>`;
  if (d.type === 'RBQ' && x.cheques.length) tableauLignes = `<table class="tb mini"><thead><tr><th>Chèque</th><th>Banque</th><th>Tireur</th><th class="n">Montant</th></tr></thead><tbody>${x.cheques.map((c) => `<tr><td data-l="Chèque">${esc(c.numero)}</td><td data-l="Banque">${esc(c.banque)}</td><td data-l="Tireur">${esc(c.tireur)}</td><td class="n" data-l="Montant">${nb(c.montant)}</td></tr>`).join('')}</tbody></table>`;

  // Historique : création, avis de la Direction, exécution, annulation.
  const histo = [
    { ic: 'documents', t: `Établie par ${esc(d.etabli_par)}`, at: d.created_at },
    ...d.validations.map((v) => ({ ic: v.decision === 'valide' ? 'ok' : 'croix', cls: v.decision, t: `${v.decision === 'valide' ? 'Validée et signée' : 'Rejetée'} par ${esc(v.nom)}${v.fonction ? ` (${esc(v.fonction)})` : ''}${v.commentaire ? ` · « ${esc(v.commentaire)} »` : ''}`, at: v.at })),
    ...(d.valide_at ? [{ ic: 'verifier', cls: 'valide', t: `Code de vérification généré : <b class="code">${esc(d.code)}</b>`, at: d.valide_at }] : []),
    ...(d.execute_at ? [{ ic: 'caisse', cls: 'valide', t: `${d.type === 'RBQ' ? 'Dépôt confirmé' : 'Payée'}${d.mouvements.length ? ` · bon ${d.mouvements.map((m) => `<a href="/imprimer/bon/${m.id}" target="_blank" rel="noopener">${esc(m.numero)} ${ic('imprimer')}</a>`).join(', ')}` : ''}`, at: d.execute_at }] : []),
    ...(d.statut === 'annule' || d.statut === 'rejete' ? [{ ic: 'croix', cls: 'rejete', t: `${d.statut === 'annule' ? 'Annulée' : 'Motif du rejet'} : ${esc(d.motif || '')}` }] : []),
  ];

  z.innerHTML = `<a class="retour" href="#/compta/pieces">${ic('retour')}Pièces de caisse</a>
    <div class="page-tete fiche-tete"><div><p class="surtitre">${esc(T.nom)}</p><h1>${esc(d.numero)} ${badge(d.statut)}</h1></div>
      <div class="page-actions"><a class="btn" href="/imprimer/doc/${d.id}" target="_blank" rel="noopener">${ic('imprimer')}Imprimer / PDF</a>
      ${peutAnnuler ? `<button class="btn danger-l" id="bann">Annuler la pièce</button>` : ''}
      ${peutValider ? `<button class="btn danger-l" id="brej">Rejeter</button><button class="btn primaire" id="bval">${ic('ok')}Valider et signer</button>` : ''}
      ${peutExecuter ? `<button class="btn primaire" id="bexe">${ic('caisse')}${d.type === 'RBQ' ? 'Confirmer le dépôt' : 'Payer'}</button>` : ''}</div></div>
    ${d.statut === 'en_attente' && d.requis ? `<div class="bandeau">${ic('horloge')}<span>En attente de la Direction : ${valides.length} validation${valides.length > 1 ? 's' : ''} sur ${d.requis}.${d.requis > 1 ? ' Ce montant demande deux personnes différentes.' : ''}${d.created_by === ctx.moi.id && direction() ? ' Vous avez établi cette pièce : un autre membre de la Direction doit la valider.' : ''}</span></div>` : ''}
    ${peutExecuter ? `<div class="bandeau">${ic('info')}<span>Pièce validée : elle peut maintenant être ${d.type === 'RBQ' ? 'déposée en banque' : 'payée'}.</span></div>` : ''}
    <div class="fiche">
      <div class="carte"><div class="montant-grand">${d.montant ? fcfa(d.montant) : '—'}</div>
        <dl class="det">${ligne('Date', dfr(d.date))}${ligne('Objet', esc(d.objet))}${ligne('Tiers', esc(d.tiers))}${details}</dl>${tableauLignes}</div>
      <div class="colonne">
        <div class="carte"><h2>Historique</h2><ol class="histo">${histo.map((h) => `<li class="${h.cls || ''}">${ic(h.ic)}<div><span>${h.t}</span>${h.at ? `<small>${hfr(h.at)}</small>` : ''}</div></li>`).join('')}</ol></div>
        <div id="pj"></div>
        ${d.code ? `<div class="carte verif"><h2>Vérification publique</h2><img src="/qr/${esc(d.code)}.svg" alt="QR code de vérification" width="112" height="112"><p>Code <b class="code">${esc(d.code)}</b></p><a href="/v/${esc(d.code)}" target="_blank" rel="noopener" class="lien">Ouvrir la page de vérification</a></div>` : ''}
      </div></div>`;

  piecesJointes($('#pj', z), { cible_type: 'document', cible_id: d.id, cible_libelle: d.numero, tiers: d.tiers || '', categories: ['piece_caisse', 'justificatif', 'recu', 'facture'], titre: 'Pièce signée et justificatifs' });
  const apres = async (msg) => { toast(msg); rafraichir(); };
  if (peutValider) {
    $('#bval').onclick = () => confirmerPuis({ titre: `Valider ${d.numero}`, texte: `Votre signature scannée sera apposée sur cette pièce${d.montant ? ` de <b>${fcfa(d.montant)}</b>` : ''}, et l’action sera enregistrée à votre nom.`, motif: 'Commentaire (facultatif)', motDePasse: true, bouton: 'Je valide et je signe' },
      async (v) => { await api(`/api/documents/${id}/valider`, { method: 'POST', body: { decision: 'valide', commentaire: v.motif, password: v.password } }); await apres('Pièce validée et signée'); });
    $('#brej').onclick = () => confirmerPuis({ titre: `Rejeter ${d.numero}`, texte: 'La pièce sera rejetée et ne pourra plus être payée. Le motif est communiqué à la comptabilité.', motif: 'Motif du rejet', motifRequis: true, motDePasse: true, danger: true, bouton: 'Rejeter la pièce' },
      async (v) => { await api(`/api/documents/${id}/valider`, { method: 'POST', body: { decision: 'rejete', commentaire: v.motif, password: v.password } }); await apres('Pièce rejetée'); });
  }
  if (peutExecuter) {
    const besoinRef = d.type === 'DD' && x.mode !== 'especes';
    const texte = d.type === 'RBQ' ? (x.especes ? `Un bon de sortie de <b>${fcfa(x.especes)}</b> sera créé dans le brouillard.` : 'Aucune espèce : seuls des chèques sont déposés.')
      : x.mode === 'especes' ? `Un bon de sortie de <b>${fcfa(d.montant)}</b> sera créé dans le brouillard. Faites signer le bénéficiaire sur la pièce imprimée.` : `Paiement par ${esc(MODES[x.mode].toLowerCase())} : rien ne sort de la caisse.`;
    $('#bexe').onclick = () => confirmerPuis({ titre: d.type === 'RBQ' ? 'Confirmer le dépôt en banque' : `Payer ${d.numero}`, texte, bouton: 'Confirmer',
      champs: `<div><label for="c-ref">${besoinRef ? `Numéro du ${x.mode === 'cheque' ? 'chèque' : 'virement'}` : 'Référence (facultatif)'}</label><input id="c-ref" name="reference" maxlength="80" ${besoinRef ? 'required' : ''}></div>` },
    async (v) => { await api(`/api/documents/${id}/executer`, { method: 'POST', body: { reference: v.reference } }); await apres('Opération enregistrée'); });
  }
  if (peutAnnuler) {
    $('#bann').onclick = () => confirmerPuis({ titre: `Annuler ${d.numero}`, texte: "L'annulation est définitive et tracée. La pièce reste visible avec la mention « annulée » ; son éventuel bon de caisse est annulé et extourné en comptabilité.", motif: 'Motif de l’annulation', motifRequis: true, motDePasse: true, danger: true, bouton: "Confirmer l'annulation" },
      async (v) => { await api(`/api/documents/${id}/annuler`, { method: 'POST', body: v }); await apres('Annulation enregistrée'); });
  }
}

// ---------- Avances ----------
export async function vueAvances(z) {
  const l = await api('/api/avances');
  const total = l.reduce((s, p) => s + p.reste, 0);
  z.innerHTML = `${entete('Avances au personnel', "Une avance s'accorde par une demande de décaissement de nature « avance ». Un remboursement s'enregistre comme une entrée en caisse « remboursement d'avance ».",
    `<a class="btn" href="/imprimer/avances" target="_blank" rel="noopener">${ic('imprimer')}Imprimer la fiche</a>${saisie() ? `<button class="btn secondaire" data-creer="BE">${ic('plus')}Remboursement</button><button class="btn primaire" data-creer="DD">${ic('plus')}Nouvelle avance</button>` : ''}`)}
    <div class="resume"><div><small>Employés concernés</small><b>${l.length}</b></div><div><small>Total avancé</small><b>${fcfa(l.reduce((s, p) => s + p.avances, 0))}</b></div><div><small>Total remboursé</small><b>${fcfa(l.reduce((s, p) => s + p.remboursements, 0))}</b></div><div class="fort"><small>Reste dû</small><b>${fcfa(total)}</b></div></div>
    <div class="carte" id="tav"></div>`;
  lierCreation(z);
  tableau($('#tav'), {
    lignes: l, vide: 'Aucune avance enregistrée.',
    colonnes: [
      { titre: 'Employé', cle: 'nom', rendu: (p) => `<b>${esc(p.nom)}</b>` },
      { titre: 'Avancé', cle: 'avances', num: true, rendu: (p) => nb(p.avances) }, { titre: 'Remboursé', cle: 'remboursements', num: true, rendu: (p) => nb(p.remboursements) },
      { titre: 'Reste dû', cle: 'reste', num: true, rendu: (p) => `<b class="${p.reste > 0 ? 's' : 'e'}">${nb(p.reste)}</b>` },
      { titre: 'Mouvements', texte: (p) => p.lignes.map((m) => m.numero).join(' '), rendu: (p) => p.lignes.map((m) => `<span class="puce">${esc(m.numero)} · ${dfr(m.date)}</span>`).join(' ') },
    ],
  });
}

// Après l'enregistrement d'un bon : proposer tout de suite son impression sur le papier en-tête.
export function bonEnregistre(r) {
  const d = fenetre(`Bon ${r.numero} enregistré`, `<div class="pile"><p class="texte-conf">Le bon <b>${esc(r.numero)}</b> est inscrit au brouillard de caisse. Imprimez-le (deux exemplaires sur une page A4) et faites-le signer.</p>
    <div class="actions"><button type="button" class="btn" data-fermer>Fermer</button><a class="btn primaire" href="/imprimer/bon/${r.id}" target="_blank" rel="noopener" data-fermer>${ic('imprimer')}Imprimer le bon</a></div></div>`);
  return d;
}

// ---------- Formulaires de création ----------
const opt = (liste, sel) => liste.map(([k, v]) => `<option value="${esc(k)}" ${k === sel ? 'selected' : ''}>${esc(k)} · ${esc(v)}</option>`).join('');
const champ = (id, lib, attrs = '', aide = '') => `<div><label for="${id}">${lib}</label><input id="${id}" name="${id}" ${attrs}>${aide ? `<p class="aide">${aide}</p>` : ''}</div>`;
const dateChamp = (lib = 'Date') => champ('date', lib, `type="date" value="${auj()}" max="${auj()}" required`);

export function formCreation(type) {
  if (!saisie()) return;
  const titres = { BE: 'Entrée en caisse (bon d’entrée)', ...Object.fromEntries(Object.entries(ctx.cfg.TYPES).map(([k, v]) => [k, v.nom])) };
  let corps = '';
  if (type === 'BE') corps = `<div class="grille">${dateChamp()}<div><label for="compte">Origine des fonds</label><select id="compte" name="compte">${opt(ctx.cfg.COMPTES_ENTREE)}</select></div></div>
    ${champ('libelle', 'Libellé', 'required maxlength="200"')}<div class="grille">${champ('tiers', 'Remis par (nom)', 'maxlength="150"', 'Obligatoire pour un remboursement d’avance.')}${champ('montant', 'Montant (FCFA)', 'inputmode="numeric" required')}</div>
    <p class="aide">Pour un paiement de client, utilisez plutôt « Reçu client » : le reçu numéroté et vérifiable est remis au client.</p>`;
  if (type === 'DD') corps = `<div class="grille">${dateChamp()}${champ('demandeur', 'Demandeur', 'maxlength="150" required')}${champ('service', 'Service', 'maxlength="100"')}</div>
    ${champ('objet', 'Objet de la demande', 'maxlength="300" required')}
    <div class="grille"><div><label for="nature">Nature</label><select id="nature" name="nature"><option value="depense">Dépense</option><option value="avance">Avance au personnel</option></select></div>
    <div id="bloc-compte"><label for="compte">Compte de charge</label><select id="compte" name="compte">${opt(ctx.cfg.COMPTES_SORTIE.filter(([k]) => k !== '421'))}</select></div>
    ${champ('beneficiaire', 'Bénéficiaire (personne qui reçoit les fonds)', 'maxlength="150" required')}
    <div><label for="mode">Mode de paiement</label><select id="mode" name="mode"><option value="especes">Espèces</option><option value="cheque">Chèque</option><option value="virement">Virement</option></select></div></div>
    <label>Détail (état de besoin)</label><div class="lignes-saisie" id="lignes"></div><button type="button" class="btn petit" id="plus">${ic('plus')}Ajouter une ligne</button>
    <div class="total" id="total">Total : 0 FCFA</div><p class="aide regle" id="regle"></p>
    ${champ('justificatif', 'Justificatif prévu (facture, devis…)', 'maxlength="200"')}`;
  if (type === 'PJM') corps = `<div class="grille">${dateChamp('Date de la dépense')}${champ('montant', 'Montant (FCFA)', 'inputmode="numeric" required')}</div>
    ${champ('objet', 'Nature de la dépense (taxi, petit achat…)', 'maxlength="300" required')}<div class="grille">${champ('beneficiaire', 'Bénéficiaire', 'maxlength="150" required')}${champ('lieu', 'Lieu / trajet', 'maxlength="150"')}</div>
    ${champ('raison', 'Pourquoi le reçu est absent', 'maxlength="300" required')}${champ('reference', 'Pièce liée (n° de demande ou de bon)', 'maxlength="60"')}`;
  if (type === 'ARR') corps = `<div class="grille">${dateChamp()}<div><label for="periode">Période</label><select id="periode" name="periode"><option value="jour">Fin de journée</option><option value="semaine">Fin de semaine</option></select></div>${champ('controleur', 'Contre-compté par', 'maxlength="150"', 'Coordonnateur administratif')}</div>
    <label>Billets</label><div class="billets">${[10000, 5000, 2000, 1000, 500].map((v) => champ('b' + v, fcfa(v), 'type="number" min="0" step="1" value="0" data-valeur="' + v + '"')).join('')}</div>
    <label>Pièces</label><div class="billets">${[500, 100, 50, 25, 10, 5, 2, 1].map((v) => champ('p' + v, fcfa(v), 'type="number" min="0" step="1" value="0" data-valeur="' + v + '"')).join('')}</div>
    <div class="total" id="total">Total compté : 0 FCFA</div><p class="aide" id="theo"></p>${champ('observations', 'Observations (explication d’un écart)', 'maxlength="500"')}`;
  if (type === 'RBQ') corps = `<div class="grille">${champ('especes', 'Espèces à remettre (FCFA)', 'inputmode="numeric" value="0"')}${champ('deposant', 'Déposant', 'maxlength="150"')}${champ('compte_bancaire', 'Compte', 'value="Ecobank 37220020337" maxlength="80"')}</div>
    <label>Chèques remis</label><div class="lignes-saisie" id="cheques"></div><button type="button" class="btn petit" id="plusch">${ic('plus')}Ajouter un chèque</button><div class="total" id="total"></div>`;
  if (type === 'RCL') corps = `<div class="grille">${dateChamp()}${champ('client', 'Client', 'maxlength="150" required')}${champ('montant', 'Montant reçu (FCFA)', 'inputmode="numeric" required')}</div>
    ${champ('objet', 'Objet', 'maxlength="300" value="Règlement de facture"')}<div class="grille"><div><label for="mode">Mode</label><select id="mode" name="mode"><option value="especes">Espèces (entre en caisse)</option><option value="cheque">Chèque</option><option value="virement">Virement</option></select></div>
    ${champ('reference', 'N° de chèque ou de virement', 'maxlength="80"')}${champ('facture', 'Facture réglée', 'maxlength="80"')}${champ('remis_par', 'Remis par', 'maxlength="150"')}</div>
    <p class="aide">Le reçu reçoit immédiatement son code et son QR de vérification, que le client peut contrôler en ligne.</p>`;
  if (type === 'BTC') corps = `<div class="grille">${champ('du', 'Du', `type="date" required value="${auj().slice(0, 8)}01"`)}${champ('au', 'Au', `type="date" required value="${auj()}"`)}${champ('destinataire', 'Destinataire', 'value="Comptable externe" maxlength="150"')}</div>
    ${champ('observations', 'Observations', 'maxlength="500"')}<p class="aide">Le bordereau liste automatiquement tous les bons et pièces de la période.</p>`;
  const c = fenetre(titres[type], `<form class="pile">${corps}<p class="err" role="alert"></p><div class="actions"><button class="btn" type="button" data-fermer>Annuler</button><button class="btn primaire" type="submit">Enregistrer</button></div></form>`, { large: ['DD', 'ARR', 'RBQ'].includes(type) });

  if (type === 'DD') {
    const zl = $('#lignes', c);
    const ajout = () => {
      const d = document.createElement('div'); d.className = 'l';
      d.innerHTML = `<input placeholder="Désignation" data-k="designation" required maxlength="200" aria-label="Désignation"><input placeholder="Qté" data-k="quantite" value="1" inputmode="decimal" aria-label="Quantité"><input placeholder="Prix unitaire" data-k="pu" inputmode="numeric" required aria-label="Prix unitaire"><button type="button" class="btn-ic" aria-label="Retirer la ligne">${ic('fermer')}</button>`;
      zl.append(d); $('button', d).onclick = () => { if (zl.children.length > 1) { d.remove(); calc(); } };
    };
    const calc = async () => {
      const tot = $$('.l', zl).reduce((s, l) => s + Math.round((Number($('[data-k=quantite]', l).value.replace(',', '.')) || 0) * entierChamp($('[data-k=pu]', l).value)), 0);
      $('#total', c).textContent = 'Total : ' + fcfa(tot);
      const p = await params();
      const msgs = [];
      if (tot >= p.seuil_double_signature) msgs.push(`À partir de ${fcfa(p.seuil_double_signature)} : deux validations de la Direction (deux personnes différentes).`);
      if ($('#mode', c).value === 'especes' && tot > p.plafond_depense_especes) msgs.push(`Au-delà de ${fcfa(p.plafond_depense_especes)}, pas de paiement en espèces : choisissez chèque ou virement.`);
      $('#regle', c).textContent = msgs.join(' ');
    };
    ajout(); $('#plus', c).onclick = ajout; zl.addEventListener('input', calc); $('#mode', c).onchange = calc;
    $('#nature', c).onchange = () => { $('#bloc-compte', c).style.display = $('#nature', c).value === 'avance' ? 'none' : ''; };
  }
  if (type === 'ARR') {
    const calc = () => { const t = $$('[data-valeur]', c).reduce((s, i) => s + (Number(i.value) || 0) * Number(i.dataset.valeur), 0); $('#total', c).textContent = 'Total compté : ' + fcfa(t); };
    c.addEventListener('input', calc);
    api('/api/tableau').then((t) => { $('#theo', c).textContent = `Solde actuel du brouillard : ${fcfa(t.solde)}. L'écart est calculé à l'enregistrement.`; }).catch(() => {});
  }
  if (type === 'RBQ') {
    const zc = $('#cheques', c);
    const calc = () => { const t = entierChamp($('#especes', c).value) + $$('[data-k=montant]', zc).reduce((s, i) => s + entierChamp(i.value), 0); $('#total', c).textContent = 'Total remis : ' + fcfa(t); };
    $('#plusch', c).onclick = () => {
      const d = document.createElement('div'); d.className = 'l l4';
      d.innerHTML = `<input placeholder="N° chèque" data-k="numero" required aria-label="Numéro du chèque"><input placeholder="Banque" data-k="banque" aria-label="Banque"><input placeholder="Tireur" data-k="tireur" aria-label="Tireur"><input placeholder="Montant" data-k="montant" inputmode="numeric" required aria-label="Montant"><button type="button" class="btn-ic" aria-label="Retirer le chèque">${ic('fermer')}</button>`;
      zc.append(d); $('button', d).onclick = () => { d.remove(); calc(); };
    };
    c.addEventListener('input', calc); calc();
  }

  formulaire(c, async (fd) => {
    const g = (k) => fd.get(k);
    if (type === 'BE') {
      const r = await api('/api/mouvements', { method: 'POST', body: { date: g('date'), compte: g('compte'), libelle: g('libelle'), tiers: g('tiers'), montant: entierChamp(g('montant')) } });
      fermerFenetre(c); rafraichir(); return bonEnregistre(r);
    }
    let data = {}, objet = g('objet') || '', date = g('date') || undefined;
    if (type === 'DD') data = { demandeur: g('demandeur'), service: g('service'), beneficiaire: g('beneficiaire'), nature: g('nature'), compte: g('compte'), mode: g('mode'), justificatif: g('justificatif'), lignes: $$('#lignes .l', c).map((l) => ({ designation: $('[data-k=designation]', l).value, quantite: $('[data-k=quantite]', l).value.replace(',', '.'), pu: entierChamp($('[data-k=pu]', l).value) })) };
    if (type === 'PJM') data = { montant: entierChamp(g('montant')), beneficiaire: g('beneficiaire'), lieu: g('lieu'), raison: g('raison'), reference: g('reference') };
    if (type === 'ARR') { data = { periode: g('periode'), controleur: g('controleur'), observations: g('observations'), billets: {}, pieces: {} }; for (const i of $$('[data-valeur]', c)) data[i.id[0] === 'b' ? 'billets' : 'pieces'][i.dataset.valeur] = Number(i.value) || 0; }
    if (type === 'RBQ') data = { especes: entierChamp(g('especes')), deposant: g('deposant'), compte_bancaire: g('compte_bancaire'), cheques: $$('#cheques .l', c).map((l) => ({ numero: $('[data-k=numero]', l).value, banque: $('[data-k=banque]', l).value, tireur: $('[data-k=tireur]', l).value, montant: entierChamp($('[data-k=montant]', l).value) })) };
    if (type === 'RCL') data = { client: g('client'), montant: entierChamp(g('montant')), mode: g('mode'), reference: g('reference'), facture: g('facture'), remis_par: g('remis_par') };
    if (type === 'BTC') { data = { du: g('du'), au: g('au'), destinataire: g('destinataire'), observations: g('observations') }; date = undefined; }
    const d = await api('/api/documents', { method: 'POST', body: { type, date, objet, data } });
    fermerFenetre(c);
    toast(`${d.numero} enregistré`);
    aller(`/compta/pieces/${d.id}`);
  });
}
