// Trésorerie : comptes bancaires et Mobile Money, opérations, relevés et rapprochement, registre des chèques.
import {
  $, $$, esc, ic, api, toast, fcfa, nb, dfr, auj, fenetre, fermerFenetre, formulaire, confirmerPuis,
  rafraichir, qs, ligne, champ, choix, dateChamp, etat, optionsComptes, optionsBanques, historique, direction_ou_admin,
} from './commun.js';
import { tableau, entete, etatVide, entierChamp } from './ui.js';
import { a, saisie, aller } from './contexte.js';
import { piecesJointes } from './ged.js';

// ---------- Comptes bancaires ----------
export async function vueBanques(z) {
  const { banques } = await api('/api/banques');
  const total = banques.filter((b) => b.actif).reduce((s, b) => s + b.solde, 0);
  z.innerHTML = `${entete('Banques et Mobile Money', 'Soldes calculés à partir des opérations enregistrées. Ils ne sont confirmés qu’après rapprochement avec un relevé importé.',
    a('admin') ? `<button class="btn primaire" id="bnb">${ic('plus')}Nouveau compte</button>` : '')}
    <div class="resume"><div><small>Comptes actifs</small><b>${banques.filter((b) => b.actif).length}</b></div><div><small>Opérations non rapprochées</small><b>${banques.reduce((s, b) => s + b.non_rapprochees, 0)}</b></div><div class="fort"><small>Total des soldes</small><b>${fcfa(total)}</b></div></div>
    <div class="cartes-bq">${banques.length ? banques.map((b) => `<a class="carte bq ${b.actif ? '' : 'inactif'}" href="#/compta/banques/${b.id}">
      <div class="bq-tete"><span class="bq-ic">${ic(b.type === 'mobile_money' ? 'info' : 'caisse')}</span><div><b>${esc(b.nom)}</b><small>${esc(b.agence || (b.type === 'mobile_money' ? 'Mobile Money' : 'Banque'))}${b.numero_compte ? ` · ${esc(b.numero_compte)}` : ''}</small></div></div>
      <div class="bq-solde">${fcfa(b.solde)}</div><small>Compte ${esc(b.compte_comptable)} · journal ${esc(b.journal)}</small>
      <small class="${b.non_rapprochees ? 's' : 'e'}">${b.non_rapprochees ? `${b.non_rapprochees} opération${b.non_rapprochees > 1 ? 's' : ''} à rapprocher` : 'Tout est rapproché'}</small></a>`).join('') : etatVide('Aucun compte', 'L’administrateur peut ajouter les comptes bancaires et Mobile Money de l’entreprise.')}</div>`;
  if (a('admin')) $('#bnb').onclick = () => {
    const d = fenetre('Nouveau compte bancaire ou Mobile Money', `<form class="pile">
      <div class="grille">${choix('type', 'Type', [['banque', 'Compte bancaire'], ['mobile_money', 'Mobile Money']])}${champ('nom', 'Banque ou opérateur', 'required maxlength="120"')}${champ('agence', 'Agence', 'maxlength="120"')}</div>
      <div class="grille">${champ('numero_compte', 'N° de compte ou de téléphone', 'maxlength="60"')}${champ('iban', 'IBAN / RIB', 'maxlength="60"')}${champ('swift', 'SWIFT', 'maxlength="20"')}</div>
      <div class="grille">${champ('compte_comptable', 'Compte comptable (classe 5)', `required pattern="5[0-9]{2,7}" value="${521 + banques.length + 1}"`, 'Par exemple 5212 pour une deuxième banque.')}${champ('solde_initial', 'Solde de départ (FCFA)', 'inputmode="numeric" value="0"')}${dateChamp('date_solde_initial', 'À la date du')}</div>
      <p class="err" role="alert"></p><div class="actions"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn primaire" type="submit">Créer le compte</button></div></form>`, { large: true });
    formulaire(d, async (fd) => { const b = Object.fromEntries(fd.entries()); b.solde_initial = entierChamp(b.solde_initial); await api('/api/banques', { method: 'POST', body: b }); fermerFenetre(d); toast('Compte créé'); rafraichir(); });
  };
}

export async function vueBanque(z, { args, q }) {
  const id = +args[0];
  const p = { du: q.get('du') || `${auj().slice(0, 8)}01`, au: q.get('au') || auj() };
  const [o, ref] = await Promise.all([api(`/api/banques/${id}/operations?${qs(p)}`), api('/api/banques')]);
  const b = o.banque;
  const types = ref.types;
  z.innerHTML = `<a class="retour" href="#/compta/banques">${ic('retour')}Banques</a>
    ${entete(b.nom, `${esc(b.agence || '')}${b.numero_compte ? ` · ${esc(b.numero_compte)}` : ''} · compte ${esc(b.compte_comptable)} · solde actuel <b>${fcfa(b.solde)}</b>`,
    `<a class="btn" href="#/compta/rapprochement/${id}">${ic('verifier')}Rapprochement</a>${saisie() ? `<button class="btn primaire" id="bop">${ic('plus')}Opération</button>` : ''}`)}
    <form class="barre-periode" id="fperiode"><label>Du <input type="date" name="du" value="${o.du}" required></label><label>Au <input type="date" name="au" value="${o.au}" required></label><button class="btn secondaire" type="submit">Afficher</button></form>
    <div class="resume"><div><small>Solde au ${dfr(o.du)}</small><b>${fcfa(o.ouverture)}</b></div><div><small>Entrées</small><b class="e">${fcfa(o.entrees)}</b></div><div><small>Sorties</small><b class="s">${fcfa(o.sorties)}</b></div><div class="fort"><small>Solde au ${dfr(o.au)}</small><b>${fcfa(o.cloture)}</b></div></div>
    <div class="carte" id="tops"></div>`;
  $('#fperiode').onsubmit = (e) => { e.preventDefault(); aller(`/compta/banques/${id}?${new URLSearchParams(new FormData(e.target))}`); };
  const peutAnnuler = direction_ou_admin();
  tableau($('#tops'), {
    lignes: o.lignes, vide: 'Aucune opération sur cette période.',
    filtres: [{ cle: 'type', titre: 'Type', options: [['', 'Tous'], ...Object.entries(types)], test: (x, v) => x.type === v }],
    colonnes: [
      { titre: 'Date', cle: 'date', rendu: (x) => dfr(x.date) },
      { titre: 'N°', cle: 'numero', rendu: (x) => `<b>${esc(x.numero)}</b><small class="bloc">${esc(types[x.type] || x.type)}</small>` },
      { titre: 'Libellé', cle: 'libelle', rendu: (x) => `${esc(x.libelle)}${x.annule ? ` ${etat('annule')}<small class="bloc">${esc(x.motif_annulation || '')}</small>` : ''}${x.reference ? `<small class="bloc">Réf. ${esc(x.reference)}</small>` : ''}` },
      { titre: 'Contrepartie', cle: 'compte_contrepartie' },
      { titre: 'Entrée', num: true, classe: 'e', tri: (x) => (x.sens === 'E' ? x.montant : 0), rendu: (x) => (x.sens === 'E' ? nb(x.montant) : '') },
      { titre: 'Sortie', num: true, classe: 's', tri: (x) => (x.sens === 'S' ? x.montant : 0), rendu: (x) => (x.sens === 'S' ? nb(x.montant) : '') },
      { titre: 'Solde', cle: 'solde', num: true, rendu: (x) => nb(x.solde) },
      { titre: 'Relevé', rendu: (x) => (x.annule ? '' : x.releve_ligne_id ? '<span class="badge b-valide">Rapprochée</span>' : '<small>Non rapprochée</small>') },
      ...(peutAnnuler ? [{ titre: '', rendu: (x) => (!x.annule && ['manuelle', 'releve'].includes(x.origine_type) ? `<button class="btn petit danger-l" data-annop="${x.id}" data-num="${esc(x.numero)}">Annuler</button>` : '') }] : []),
    ],
  });
  $$('[data-annop]', z).forEach((bt) => (bt.onclick = () => confirmerPuis({ titre: `Annuler ${bt.dataset.num}`, texte: "L'opération reste visible, barrée, et son écriture est extournée.", motif: 'Motif', motifRequis: true, motDePasse: true, danger: true, bouton: "Confirmer l'annulation" },
    async (v) => { await api(`/api/operations/${bt.dataset.annop}/annuler`, { method: 'POST', body: v }); toast('Opération annulée'); rafraichir(); })));
  if (saisie()) $('#bop').onclick = () => formOperation(b, types);
}

async function formOperation(b, types, depuis = null) {
  const comptes = await optionsComptes((n) => n.length >= 3 && n !== b.compte_comptable, depuis ? (depuis.sens === 'S' ? '631' : '') : '631');
  const d = fenetre(depuis ? 'Créer l’opération depuis le relevé' : `Nouvelle opération · ${b.nom}`, `<form class="pile">
    ${depuis ? `<p class="texte-conf">${dfr(depuis.date)} · ${esc(depuis.libelle)} · <b>${depuis.sens === 'E' ? '+' : '−'} ${fcfa(depuis.montant)}</b></p>` : ''}
    <div class="grille">${choix('type', 'Type', Object.entries(types), depuis ? (depuis.sens === 'S' ? 'frais' : 'virement_recu') : 'frais')}${depuis ? '' : dateChamp()}${depuis ? '' : champ('montant', 'Montant (FCFA)', 'inputmode="numeric" required')}
      <div id="z-sens">${choix('sens', 'Sens', [['E', 'Entrée (crédit du compte)'], ['S', 'Sortie (débit du compte)']], 'S')}</div></div>
    ${champ('libelle', 'Libellé', `required maxlength="200" value="${esc(depuis?.libelle || '')}"`)}
    <div class="grille"><div><label for="compte_contrepartie">Compte de contrepartie</label><select id="compte_contrepartie" name="compte_contrepartie">${comptes}</select><p class="aide">631 frais bancaires, 671 intérêts, 585 virement caisse ↔ banque, 411 client, 401 fournisseur…</p></div>
      ${champ('tiers', 'Tiers (facultatif)', 'maxlength="150"')}${depuis ? '' : champ('reference', 'Référence', 'maxlength="80"')}</div>
    <p class="err" role="alert"></p><div class="actions"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn primaire" type="submit">Enregistrer</button></div></form>`, { large: true });
  const SENS = { depot: 'E', virement_recu: 'E', remise_cheque: 'E', retrait: 'S', virement_emis: 'S', frais: 'S', agios: 'S', cheque_emis: 'S' };
  const maj = () => { $('#z-sens', d).hidden = !!depuis || !!SENS[$('#type', d).value]; };
  $('#type', d).onchange = maj; maj();
  formulaire(d, async (fd) => {
    const v = Object.fromEntries(fd.entries());
    if (depuis) await api(`/api/releve-lignes/${depuis.id}/operation`, { method: 'POST', body: v });
    else { v.montant = entierChamp(v.montant); await api(`/api/banques/${b.id}/operations`, { method: 'POST', body: v }); }
    fermerFenetre(d); toast('Opération enregistrée'); rafraichir();
  });
}

// ---------- Rapprochement ----------
export async function vueRapprochement(z, { args }) {
  const { banques, types } = await api('/api/banques');
  const id = +args[0] || banques[0]?.id;
  if (!id) { z.innerHTML = etatVide('Aucun compte bancaire', 'Ajoutez d’abord un compte dans Banques.'); return; }
  const r = await api(`/api/banques/${id}/rapprochement`);
  const t = r.totaux;
  z.innerHTML = `${entete('Rapprochement bancaire', 'Importez le relevé de la banque (CSV ou export Excel enregistré en CSV), puis associez chaque ligne à une opération de la plateforme.',
    `${banques.length > 1 ? `<select id="chbq" class="sel-entete" aria-label="Compte">${banques.map((b) => `<option value="${b.id}" ${b.id === id ? 'selected' : ''}>${esc(b.nom)}</option>`).join('')}</select>` : ''}${saisie() ? `<label class="btn primaire fic-choix">${ic('export')}<span>Importer un relevé</span><input type="file" id="frel" accept=".csv,.txt" hidden></label>` : ''}`)}
    ${!r.a_releve ? `<div class="bandeau">${ic('info')}<span>Aucun relevé importé pour ${esc(r.banque.nom)} : rien n’est rapproché. Le relevé doit contenir au moins les colonnes <b>Date</b>, <b>Libellé</b> et <b>Débit / Crédit</b> (ou <b>Montant</b>). Les lignes déjà importées sont ignorées automatiquement.</span></div>` : ''}
    <div class="resume"><div><small>Solde de la plateforme</small><b>${fcfa(r.banque.solde)}</b></div><div><small>Lignes rapprochées</small><b class="e">${t.rapprochees}</b></div><div><small>Lignes du relevé à traiter</small><b class="${t.a_traiter ? 's' : ''}">${t.a_traiter}</b></div><div><small>Opérations sans ligne de relevé</small><b>${r.operations_non_rapprochees.length}</b></div></div>
    <section class="grille-2"><div class="carte"><div class="carte-tete"><h2>Lignes du relevé</h2></div><div id="trel"></div></div>
      <div class="carte"><div class="carte-tete"><h2>Opérations non rapprochées</h2><small>Entrées ${fcfa(t.ops_non_rapprochees_entrees)} · sorties ${fcfa(t.ops_non_rapprochees_sorties)}</small></div><div id="tonr"></div></div></section>`;
  if ($('#chbq', z)) $('#chbq', z).onchange = (e) => aller(`/compta/rapprochement/${e.target.value}`);
  const inp = $('#frel', z);
  if (inp) inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    try {
      const contenu = await f.text();
      const x = await api(`/api/banques/${id}/releves`, { method: 'POST', body: { contenu, nom_fichier: f.name } });
      toast(`${x.nouvelles} ligne${x.nouvelles > 1 ? 's' : ''} importée${x.nouvelles > 1 ? 's' : ''}${x.doublons ? `, ${x.doublons} déjà présente${x.doublons > 1 ? 's' : ''}` : ''}`);
      rafraichir();
    } catch (e) { toast(e.message, 'erreur'); }
    inp.value = '';
  };
  const ops = r.operations_non_rapprochees;
  tableau($('#trel'), {
    lignes: r.lignes, vide: 'Aucune ligne de relevé.', id: 'trl',
    filtres: [{ cle: 'etat', titre: 'Lignes', defaut: 'a', options: [['a', 'À traiter'], ['r', 'Rapprochées'], ['', 'Toutes']], test: (l, v) => (v === 'a' ? !l.operation_id : !!l.operation_id) }],
    colonnes: [
      { titre: 'Date', cle: 'date', rendu: (l) => dfr(l.date) },
      { titre: 'Libellé', cle: 'libelle', rendu: (l) => `${esc(l.libelle)}${l.reference ? `<small class="bloc">${esc(l.reference)}</small>` : ''}` },
      { titre: 'Montant', cle: 'montant', num: true, rendu: (l) => `<span class="${l.sens === 'E' ? 'e' : 's'}">${l.sens === 'E' ? '+' : '−'} ${nb(l.montant)}</span>` },
      { titre: 'Rapprochement', rendu: (l) => {
        if (l.operation_id) return `<span class="badge b-valide">${esc(l.op_numero)}</span>${saisie() ? ` <button class="btn petit" data-dissocier="${l.id}">Défaire</button>` : ''}`;
        if (!saisie()) return '<small>À traiter</small>';
        const memes = ops.filter((o) => o.sens === l.sens && o.montant === l.montant);
        const sug = new Set((l.suggestions || []).map((s) => s.id));
        return `<span class="rap-actions">${memes.length ? `<select data-ligne="${l.id}" aria-label="Opération correspondante"><option value="">Associer à…</option>${memes.map((o) => `<option value="${o.id}" ${sug.has(o.id) && sug.size === 1 ? 'selected' : ''}>${sug.has(o.id) ? '★ ' : ''}${esc(o.numero)} · ${dfr(o.date)} · ${esc(o.libelle.slice(0, 40))}</option>`).join('')}</select><button class="btn petit primaire" data-associer="${l.id}">OK</button>` : ''}<button class="btn petit" data-creerop="${l.id}">Créer l’opération</button></span>`;
      } },
    ],
  });
  tableau($('#tonr'), {
    lignes: ops, vide: 'Toutes les opérations ont leur ligne de relevé.', recherche: false, id: 'tor',
    colonnes: [
      { titre: 'Date', cle: 'date', rendu: (o) => dfr(o.date) }, { titre: 'N°', cle: 'numero', rendu: (o) => `<b>${esc(o.numero)}</b><small class="bloc">${esc(o.libelle)}</small>` },
      { titre: 'Montant', cle: 'montant', num: true, rendu: (o) => `<span class="${o.sens === 'E' ? 'e' : 's'}">${o.sens === 'E' ? '+' : '−'} ${nb(o.montant)}</span>` },
    ],
  });
  z.addEventListener('click', async (e) => {
    const as = e.target.closest('[data-associer]'), di = e.target.closest('[data-dissocier]'), cr = e.target.closest('[data-creerop]');
    try {
      if (as) {
        const sel = $(`select[data-ligne="${as.dataset.associer}"]`, z);
        if (!sel.value) return toast('Choisissez l’opération correspondante', 'erreur');
        await api('/api/rapprochement', { method: 'POST', body: { ligne_id: +as.dataset.associer, operation_id: +sel.value } }); toast('Ligne rapprochée'); rafraichir();
      }
      if (di) { await api('/api/rapprochement', { method: 'POST', body: { ligne_id: +di.dataset.dissocier, dissocier: true } }); toast('Rapprochement défait'); rafraichir(); }
      if (cr) formOperation(r.banque, types, r.lignes.find((l) => l.id === +cr.dataset.creerop));
    } catch (x) { toast(x.message, 'erreur'); }
  });
}

// ---------- Registre des chèques ----------
const SENS_CH = { recu: 'Reçus', emis: 'Émis' };
const nbCh = (n) => `${n} chèque${n > 1 ? 's' : ''}`;
export async function vueCheques(z, { q }) {
  const r = await api('/api/cheques');
  let sens = q.get('sens') || 'recu';
  const enCours = (s) => r.cheques.filter((c) => c.sens === s && ['recu', 'depose', 'emis', 'en_attente'].includes(c.statut));
  z.innerHTML = `${entete('Registre des chèques', 'Chèques reçus des clients et chèques émis, du dépôt à l’encaissement, avec les scans (recto, verso, bordereau, preuve d’encaissement).',
    saisie() ? `<button class="btn ${direction_ou_admin() ? '' : 'primaire'}" id="bchr">${ic('plus')}Chèque reçu</button>${direction_ou_admin() ? `<button class="btn primaire" id="bche">${ic('plus')}Chèque émis</button>` : ''}` : '')}
    <div class="resume"><div><small>Reçus, à encaisser</small><b>${nbCh(enCours('recu').length)} · ${fcfa(enCours('recu').reduce((s, c) => s + c.montant, 0))}</b></div><div><small>Émis, non encore débités</small><b>${nbCh(enCours('emis').length)} · ${fcfa(enCours('emis').reduce((s, c) => s + c.montant, 0))}</b></div><div><small>Rejetés</small><b class="s">${r.cheques.filter((c) => c.statut === 'rejete').length}</b></div></div>
    <div class="onglets" role="tablist">${Object.entries(SENS_CH).map(([k, t]) => `<button role="tab" data-onglet="${k}" aria-selected="${k === sens}">${t} <span>${r.cheques.filter((c) => c.sens === k).length}</span></button>`).join('')}</div>
    <div class="carte" id="tch"></div>`;
  const t = () => tableau($('#tch'), {
    lignes: r.cheques.filter((c) => c.sens === sens), clic: (c) => aller(`/compta/cheques/${c.id}`), vide: sens === 'recu' ? 'Aucun chèque reçu.' : 'Aucun chèque émis.',
    filtres: [{ cle: 'statut', titre: 'Statut', options: [['', 'Tous'], ...Object.entries(r.statuts).filter(([k]) => (sens === 'recu' ? !['emis', 'en_attente'].includes(k) : !['recu', 'depose'].includes(k)))], test: (c, v) => c.statut === v }],
    colonnes: [
      { titre: 'N° chèque', cle: 'numero', rendu: (c) => `<b>${esc(c.numero)}</b><small class="bloc">${esc(c.banque_tiree || c.banque_nom || '')}</small>` },
      { titre: 'Date', tri: (c) => c.date_reception || c.date_emission, rendu: (c) => dfr(c.date_reception || c.date_emission) },
      { titre: sens === 'recu' ? 'Émetteur' : 'Bénéficiaire', cle: 'nom_tiers' },
      { titre: 'Motif', cle: 'motif', rendu: (c) => esc(c.origine_libelle || c.motif) },
      { titre: 'Montant', cle: 'montant', num: true, rendu: (c) => nb(c.montant) },
      { titre: 'Scans', cle: 'nb_fichiers', num: true, rendu: (c) => (c.nb_fichiers ? nb(c.nb_fichiers) : '<small>—</small>') },
      { titre: 'Statut', cle: 'statut', texte: (c) => r.statuts[c.statut], rendu: (c) => etat(c.statut, r.statuts[c.statut]) },
    ],
  });
  t();
  $$('[data-onglet]', z).forEach((b) => (b.onclick = () => { sens = b.dataset.onglet; $$('[data-onglet]', z).forEach((x) => x.setAttribute('aria-selected', x === b)); t(); }));
  if ($('#bchr', z)) $('#bchr', z).onclick = () => formCheque('recu');
  if ($('#bche', z)) $('#bche', z).onclick = () => formCheque('emis');
}

async function formCheque(sens) {
  const [bq, comptes] = await Promise.all([optionsBanques(), optionsComptes((n) => n.length >= 3, sens === 'recu' ? '411' : '401')]);
  const d = fenetre(sens === 'recu' ? 'Chèque reçu (hors facture)' : 'Chèque émis', `<form class="pile">
    ${sens === 'recu' ? '<p class="aide">Pour un chèque qui règle une facture client, passez plutôt par la facture : « Enregistrer un paiement », mode chèque.</p>' : '<p class="aide">Un chèque émis engage l’entreprise : il est réservé à la Direction et confirmé par votre mot de passe. Pour une facture fournisseur, utilisez son règlement.</p>'}
    <div class="grille">${champ('numero', 'N° du chèque', 'required maxlength="40"')}${dateChamp('date', sens === 'recu' ? 'Date de réception' : "Date d'émission")}${champ('montant', 'Montant (FCFA)', 'inputmode="numeric" required')}</div>
    <div class="grille">${champ('nom_tiers', sens === 'recu' ? 'Émetteur (tireur)' : 'Bénéficiaire', 'required maxlength="150"')}${sens === 'recu' ? champ('banque_tiree', 'Banque du chèque', 'maxlength="80"') : `<div><label for="banque_id">Compte débité</label><select id="banque_id" name="banque_id">${bq}</select></div>`}
      ${sens === 'recu' ? champ('date_encaissement_prevue', 'Encaissement prévu le', 'type="date"') : ''}</div>
    <div class="grille">${champ('motif', 'Motif', 'maxlength="300"')}<div><label for="compte_contrepartie">Compte de contrepartie</label><select id="compte_contrepartie" name="compte_contrepartie">${comptes}</select></div></div>
    ${sens === 'emis' ? '<div><label for="c-mdp">Votre mot de passe, pour confirmer</label><input id="c-mdp" name="password" type="password" autocomplete="current-password" required></div>' : ''}
    <p class="err" role="alert"></p><div class="actions"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn primaire" type="submit">Enregistrer</button></div></form>`, { large: true });
  formulaire(d, async (fd) => {
    const v = Object.fromEntries(fd.entries()); v.sens = sens; v.montant = entierChamp(v.montant);
    const c = await api('/api/cheques', { method: 'POST', body: v });
    fermerFenetre(d); toast('Chèque enregistré'); aller(`/compta/cheques/${c.id}`); rafraichir();
  });
}

const ACTIONS_CH = { depose: 'Déposé en banque', encaisse: 'Encaissé', en_attente: "En attente d'encaissement", rejete: 'Rejeté', annule: 'Annuler le chèque' };
export async function vueCheque(z, { args }) {
  const id = +args[0];
  const [h, ref] = await Promise.all([api(`/api/cheques/${id}`), api('/api/cheques')]);
  const possibles = saisie() ? (ref.transitions[h.statut] || []).filter((s) => s !== 'annule' || direction_ou_admin()) : [];
  const lien = h.origine_type === 'paiement' ? 'Paiement de facture client' : h.origine_type === 'reglement' ? 'Règlement de facture fournisseur' : h.origine_type === 'document' ? 'Demande de décaissement' : '';
  const histo = [
    { ic: 'documents', t: `${h.sens === 'recu' ? 'Reçu' : 'Émis'} le ${dfr(h.date_reception || h.date_emission)}`, at: h.created_at },
    ...(h.date_depot ? [{ ic: 'caisse', cls: 'valide', t: `Déposé le ${dfr(h.date_depot)}${h.banque_nom ? ` chez ${esc(h.banque_nom)}` : ''}` }] : []),
    ...(h.date_encaissement ? [{ ic: 'ok', cls: 'valide', t: `Encaissé le ${dfr(h.date_encaissement)}` }] : []),
    ...(['rejete', 'annule'].includes(h.statut) ? [{ ic: 'croix', cls: 'rejete', t: `${h.statut === 'rejete' ? 'Rejeté' : 'Annulé'} : ${esc(h.motif_rejet || '')}` }] : []),
  ];
  z.innerHTML = `<a class="retour" href="#/compta/cheques?sens=${h.sens}">${ic('retour')}Registre des chèques</a>
    <div class="page-tete fiche-tete"><div><p class="surtitre">Chèque ${h.sens === 'recu' ? 'reçu' : 'émis'}</p><h1>N° ${esc(h.numero)} ${etat(h.statut, ref.statuts[h.statut])}</h1></div>
      <div class="page-actions">${possibles.map((s) => `<button class="btn ${['rejete', 'annule'].includes(s) ? 'danger-l' : 'primaire'}" data-vers="${s}">${esc(ACTIONS_CH[s] || s)}</button>`).join('')}</div></div>
    <div class="fiche"><div><div class="carte"><div class="montant-grand">${fcfa(h.montant)}</div>
      <dl class="det">${ligne(h.sens === 'recu' ? 'Émetteur' : 'Bénéficiaire', esc(h.nom_tiers))}${ligne('Banque du chèque', esc(h.banque_tiree))}${ligne('Compte bancaire', esc(h.banque_nom))}${ligne('Motif', esc(h.motif))}${ligne('Lié à', lien ? `${esc(lien)} ${esc(h.origine_libelle)}` : esc(h.origine_libelle))}${ligne('Encaissement prévu', dfr(h.date_encaissement_prevue))}${ligne('Contrepartie', esc(h.compte_contrepartie))}</dl></div>
      <div id="pj"></div></div>
      <div class="colonne"><div class="carte"><h2>Historique</h2>${historique(histo)}</div></div></div>`;
  piecesJointes($('#pj', z), { cible_type: 'cheque', cible_id: h.id, cible_libelle: `n° ${h.numero}`, tiers: h.nom_tiers, categories: ['recto', 'verso', 'bordereau', 'depot', 'encaissement'], titre: 'Scans du chèque' });
  const bq = await optionsBanques(h.banque_id);
  $$('[data-vers]', z).forEach((b) => (b.onclick = () => {
    const vers = b.dataset.vers, grave = ['rejete', 'annule'].includes(vers);
    const besoinBq = (vers === 'depose' || (vers === 'encaisse' && h.sens === 'recu'));
    const texte = { depose: 'Indiquez la banque où le chèque est remis. Pensez à joindre le bordereau de remise.', encaisse: h.sens === 'recu' ? 'Le montant entre sur le compte bancaire choisi (écriture banque / chèques à encaisser).' : 'Le chèque a été débité par la banque.', en_attente: 'Le chèque a été remis au bénéficiaire et attend d’être débité.', rejete: 'Un chèque rejeté annule le paiement ou le règlement lié : la facture redevient due.', annule: 'Le chèque et son opération bancaire sont annulés ; le règlement lié aussi.' }[vers];
    confirmerPuis({ titre: `Chèque n° ${h.numero} : ${ACTIONS_CH[vers]}`, texte, danger: grave, motif: grave ? 'Motif' : null, motifRequis: grave, motDePasse: grave, bouton: 'Confirmer',
      champs: `${dateChamp('date', 'Date')}${besoinBq ? `<div><label for="c-bq">Banque</label><select id="c-bq" name="banque_id">${bq}</select></div>` : ''}` },
    async (v) => { await api(`/api/cheques/${id}/statut`, { method: 'POST', body: { ...v, statut: vers } }); toast('Statut mis à jour'); rafraichir(); });
  }));
}
