// Fiscalité (échéances, déclarations, taux), états de synthèse provisoires et balance auxiliaire.
import { $, $$, esc, ic, api, toast, fcfa, nb, dfr, auj, fenetre, fermerFenetre, formulaire, rafraichir, qs, champ, dateChamp, etat } from './commun.js';
import { tableau, entete, etatVide, entierChamp } from './ui.js';
import { a, saisie, aller } from './contexte.js';

const PERIODICITE = { mensuelle: 'Mensuelle', trimestrielle: 'Trimestrielle', annuelle: 'Annuelle' };

export async function vueFiscalite(z, { q }) {
  const annee = Number(q.get('annee')) || new Date().getFullYear();
  const [e, taxes] = await Promise.all([api(`/api/fiscal/echeances?annee=${annee}`), api('/api/taxes')]);
  const l = e.echeances;
  const prochaines = l.filter((x) => x.statut !== 'declaree' && x.echeance >= auj()).slice(0, 1)[0];
  z.innerHTML = `${entete('Fiscalité', 'Échéances calculées à partir des obligations paramétrées. Les dates et taux ne sont jamais inventés : chacun porte sa source, et ceux qui restent à confirmer sont signalés.',
    `<div class="segment" role="group" aria-label="Année">${[annee - 1, annee, annee + 1].map((y) => `<button class="${y === annee ? 'on' : ''}" data-annee="${y}">${y}</button>`).join('')}</div>`)}
    <div class="resume"><div><small>Déclarées</small><b class="e">${l.filter((x) => x.statut === 'declaree').length}</b></div><div><small>En retard</small><b class="s">${l.filter((x) => x.statut === 'en_retard').length}</b></div><div><small>Dans les 10 jours</small><b>${l.filter((x) => x.statut === 'proche').length}</b></div>
      <div class="fort"><small>Prochaine échéance</small><b>${prochaines ? `${dfr(prochaines.echeance)} · ${esc(prochaines.obligation)}` : '—'}</b></div></div>
    <div class="carte" id="tech"></div>
    <section class="grille-2"><div class="carte"><div class="carte-tete"><h2>Taux de taxes</h2></div><div id="ttx"></div></div>
      <div class="carte"><div class="carte-tete"><h2>Obligations paramétrées</h2></div><div id="tobl"></div></div></section>`;
  $$('[data-annee]', z).forEach((b) => (b.onclick = () => aller(`/compta/fiscalite?annee=${b.dataset.annee}`)));
  tableau($('#tech'), {
    lignes: l, vide: 'Aucune échéance paramétrée.',
    filtres: [
      { cle: 'statut', titre: 'Statut', options: [['', 'Tous'], ['en_retard', 'En retard'], ['proche', 'Échéance proche'], ['a_venir', 'À venir'], ['declaree', 'Déclarées']], test: (x, v) => x.statut === v },
      { cle: 'obligation', titre: 'Impôt', options: [['', 'Tous'], ...e.obligations.map((o) => [o.code, o.code])], test: (x, v) => x.obligation === v },
    ],
    colonnes: [
      { titre: 'Échéance', cle: 'echeance', rendu: (x) => `<b>${dfr(x.echeance)}</b>` },
      { titre: 'Obligation', cle: 'libelle', rendu: (x) => `<b>${esc(x.obligation)}</b> ${esc(x.libelle)}${x.confirme ? '' : ' <span class="badge b-proche" title="Date à confirmer auprès de la DGID">À confirmer</span>'}` },
      { titre: 'Période', cle: 'periode_lib' },
      { titre: 'Aide (écritures)', rendu: (x) => (x.aide ? `<small>TVA collectée ${nb(x.aide.collectee)} · récupérable ${nb(x.aide.recuperable)}</small>` : '') },
      { titre: 'Statut', cle: 'statut', rendu: (x) => `${etat(x.statut)}${x.declaration ? `<small class="bloc">Déposée le ${dfr(x.declaration.date_depot)}${x.declaration.montant !== null ? ` · ${nb(x.declaration.montant)}` : ''}</small>` : ''}` },
      ...(saisie() ? [{ titre: '', rendu: (x) => (x.declaration ? '' : `<button class="btn petit" data-declarer="${esc(x.obligation)}|${esc(x.periode)}|${x.echeance}">Déclarée</button>`) }] : []),
    ],
  });
  $$('[data-declarer]', z).forEach((b) => (b.onclick = () => {
    const [obligation, periode, echeance] = b.dataset.declarer.split('|');
    const d = fenetre(`Déclaration ${obligation} · ${periode}`, `<form class="pile"><div class="grille">${dateChamp('date_depot', 'Date de dépôt')}${champ('montant', 'Montant payé (FCFA)', 'inputmode="numeric"')}${champ('reference', 'Référence (quittance, accusé)', 'maxlength="100"')}</div>
      <div><label for="notes">Notes</label><textarea id="notes" name="notes" rows="2" maxlength="500"></textarea></div><p class="aide">Joignez ensuite la déclaration et la quittance dans Documents (type « Document fiscal »).</p>
      <p class="err" role="alert"></p><div class="actions"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn primaire" type="submit">Enregistrer</button></div></form>`);
    formulaire(d, async (fd) => {
      const v = Object.fromEntries(fd.entries());
      await api('/api/fiscal/declarations', { method: 'POST', body: { ...v, obligation, periode, echeance, montant: v.montant === '' ? '' : entierChamp(v.montant) } });
      fermerFenetre(d); toast('Déclaration enregistrée'); rafraichir();
    });
  }));
  tableau($('#ttx'), {
    lignes: taxes, recherche: false, id: 'ttaxes', clic: a('admin') ? (x) => formTaxe(x) : null,
    colonnes: [
      { titre: 'Code', cle: 'code', rendu: (x) => `<b>${esc(x.code)}</b>` }, { titre: 'Libellé', cle: 'libelle' },
      { titre: 'Taux', cle: 'taux', num: true, rendu: (x) => `${String(x.taux).replace('.', ',')} %` },
      { titre: 'Source', cle: 'source', rendu: (x) => (x.source ? `<small>${esc(x.source)}</small>` : '<span class="badge b-proche">À confirmer</span>') },
      { titre: 'État', cle: 'actif', rendu: (x) => (x.actif ? etat('validee', 'Actif') : etat('annule', 'Inactif')) },
    ],
  });
  tableau($('#tobl'), {
    lignes: e.obligations, recherche: false, id: 'tobls', clic: a('admin') ? (o) => formObligation(o) : null,
    colonnes: [
      { titre: 'Code', cle: 'code', rendu: (o) => `<b>${esc(o.code)}</b>` }, { titre: 'Libellé', cle: 'libelle' },
      { titre: 'Rythme', cle: 'periodicite', rendu: (o) => `${esc(PERIODICITE[o.periodicite] || o.periodicite)} · le ${o.jour}${o.mois ? ` (${esc(o.mois)})` : ''}` },
      { titre: 'Source', cle: 'source', rendu: (o) => `${o.source ? `<small>${esc(o.source)}</small>` : ''} ${o.confirme ? '' : '<span class="badge b-proche">À confirmer</span>'}` },
    ],
  });
  if (a('admin')) $('#ttx', z).insertAdjacentHTML('beforeend', '<p class="aide">Cliquez sur une ligne pour modifier un taux. La source officielle est obligatoire ; les factures déjà enregistrées gardent leur taux.</p>');
}

function formTaxe(x) {
  const d = fenetre(`Taxe ${x.code}`, `<form class="pile"><div class="grille">${champ('taux', 'Taux (%)', `inputmode="decimal" required value="${String(x.taux).replace('.', ',')}"`)}<label class="case"><input type="checkbox" name="actif" ${x.actif ? 'checked' : ''}> Taxe utilisable</label></div>
    ${champ('source', 'Source officielle (loi, article, circulaire)', `required maxlength="300" value="${esc(x.source || '')}"`)}
    <p class="err" role="alert"></p><div class="actions"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn primaire" type="submit">Enregistrer</button></div></form>`);
  formulaire(d, async (fd) => {
    await api(`/api/taxes/${x.code}`, { method: 'PUT', body: { taux: fd.get('taux'), source: fd.get('source'), actif: fd.get('actif') === 'on' } });
    fermerFenetre(d); toast('Taux enregistré'); rafraichir();
  });
}
function formObligation(o) {
  const d = fenetre(`Obligation ${o.code}`, `<form class="pile"><p class="texte-conf">${esc(o.libelle)} · ${esc(PERIODICITE[o.periodicite] || o.periodicite)}</p>
    <div class="grille">${champ('jour', 'Jour limite', `type="number" min="1" max="31" required value="${o.jour}"`)}${champ('mois', 'Mois (ex. 03,06,09,12)', `maxlength="40" value="${esc(o.mois)}"`)}</div>
    ${champ('source', 'Source officielle', `required maxlength="300" value="${esc(o.source || '')}"`)}
    <label class="case"><input type="checkbox" name="confirme" ${o.confirme ? 'checked' : ''}> Date confirmée par un texte officiel</label><label class="case"><input type="checkbox" name="actif" ${o.actif ? 'checked' : ''}> Obligation suivie</label>
    <p class="err" role="alert"></p><div class="actions"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn primaire" type="submit">Enregistrer</button></div></form>`);
  formulaire(d, async (fd) => {
    await api(`/api/fiscal/obligations/${o.code}`, { method: 'PUT', body: { jour: fd.get('jour'), mois: fd.get('mois'), source: fd.get('source'), confirme: fd.get('confirme') === 'on', actif: fd.get('actif') === 'on' } });
    fermerFenetre(d); toast('Obligation enregistrée'); rafraichir();
  });
}

// ---------- États de synthèse ----------
export async function vueEtats(z, { q }) {
  const p = { du: q.get('du') || `${new Date().getFullYear()}-01-01`, au: q.get('au') || auj() };
  const e = await api(`/api/compta/etats?${qs(p)}`);
  const r = e.resultat, b = e.bilan;
  const lignes = (l) => l.map((x) => `<tr><td data-l="Compte">${esc(x.racine)}</td><td data-l="Intitulé">${esc(x.intitule)}</td><td class="n" data-l="Montant">${nb(x.montant)}</td></tr>`).join('');
  const rub = (l) => l.map((x) => `<tr class="rub"><td colspan="2"><b>${esc(x.rubrique)}</b></td><td class="n"><b>${nb(x.montant)}</b></td></tr>${x.comptes.map((c) => `<tr><td data-l="Compte">${esc(c.compte)}</td><td data-l="Intitulé">${esc(c.intitule)}</td><td class="n" data-l="Montant">${nb(c.montant)}</td></tr>`).join('')}`).join('');
  const vide = !r.produits.length && !r.charges.length && !b.actif.length && !b.passif.length;
  z.innerHTML = `${entete('États de synthèse', 'Compte de résultat et bilan <b>provisoires</b>, tirés des seules écritures de la plateforme. Ils ne remplacent pas les états financiers SYSCOHADA arrêtés par l’expert-comptable.',
    '<button class="btn" id="bimp">' + ic('imprimer') + 'Imprimer</button>')}
    <form class="barre-periode" id="fperiode"><label>Du <input type="date" name="du" value="${e.du}" required></label><label>Au <input type="date" name="au" value="${e.au}" required></label><button class="btn secondaire" type="submit">Afficher</button></form>
    ${vide ? etatVide('Aucune écriture sur la période', 'Les états se remplissent avec les écritures de caisse, de banque, de ventes et d’achats.') : `
    <div class="resume"><div><small>Produits</small><b class="e">${fcfa(r.total_produits)}</b></div><div><small>Charges</small><b class="s">${fcfa(r.total_charges)}</b></div><div class="fort"><small>Résultat provisoire</small><b>${fcfa(r.resultat)}</b></div></div>
    <section class="grille-2"><div class="carte"><h2>Charges</h2><div class="tb-zone"><table class="tb mini"><tbody>${lignes(r.charges) || '<tr class="vide"><td colspan="3">Aucune charge.</td></tr>'}</tbody><tfoot><tr><td colspan="2">Total des charges</td><td class="n">${nb(r.total_charges)}</td></tr></tfoot></table></div></div>
      <div class="carte"><h2>Produits</h2><div class="tb-zone"><table class="tb mini"><tbody>${lignes(r.produits) || '<tr class="vide"><td colspan="3">Aucun produit.</td></tr>'}</tbody><tfoot><tr><td colspan="2">Total des produits</td><td class="n">${nb(r.total_produits)}</td></tr></tfoot></table></div></div></section>
    <h2 class="titre-section">Bilan au ${dfr(e.au)} ${b.equilibre ? '<span class="badge b-valide">Équilibré</span>' : '<span class="badge b-rejete">Non équilibré</span>'}</h2>
    <section class="grille-2"><div class="carte"><h2>Actif</h2><div class="tb-zone"><table class="tb mini"><tbody>${rub(b.actif) || '<tr class="vide"><td colspan="3">Aucun poste.</td></tr>'}</tbody><tfoot><tr><td colspan="2">Total actif</td><td class="n">${nb(b.total_actif)}</td></tr></tfoot></table></div></div>
      <div class="carte"><h2>Passif</h2><div class="tb-zone"><table class="tb mini"><tbody>${rub(b.passif)}<tr class="rub"><td colspan="2"><b>Résultat cumulé (provisoire)</b></td><td class="n"><b>${nb(b.resultat_cumule)}</b></td></tr></tbody><tfoot><tr><td colspan="2">Total passif</td><td class="n">${nb(b.total_passif)}</td></tr></tfoot></table></div></div></section>`}`;
  $('#fperiode').onsubmit = (ev) => { ev.preventDefault(); aller(`/compta/etats?${new URLSearchParams(new FormData(ev.target))}`); };
  $('#bimp').onclick = () => window.print();
}

// ---------- Balance auxiliaire ----------
export async function vueBalanceAux(z, { q }) {
  const type = q.get('type') === 'fournisseurs' ? 'fournisseurs' : 'clients';
  const au = q.get('au') || auj();
  const r = await api(`/api/compta/balance-auxiliaire?${qs({ type, au })}`);
  const tot = r.lignes.reduce((s, l) => ({ d: s.d + l.debit, c: s.c + l.credit, s: s.s + l.solde }), { d: 0, c: 0, s: 0 });
  z.innerHTML = `${entete('Balance auxiliaire', `Soldes par ${type === 'clients' ? 'client (comptes 41)' : 'fournisseur (comptes 40)'} au ${dfr(au)}, d’après les écritures.`)}
    <div class="onglets" role="tablist">${[['clients', 'Clients'], ['fournisseurs', 'Fournisseurs']].map(([k, t]) => `<button role="tab" data-type="${k}" aria-selected="${k === type}">${t}</button>`).join('')}</div>
    <form class="barre-periode" id="fperiode"><input type="hidden" name="type" value="${type}"><label>Au <input type="date" name="au" value="${au}" required></label><button class="btn secondaire" type="submit">Afficher</button></form>
    <div class="carte" id="tba"></div>`;
  $$('[data-type]', z).forEach((b) => (b.onclick = () => aller(`/compta/balance-auxiliaire?type=${b.dataset.type}&au=${au}`)));
  $('#fperiode').onsubmit = (ev) => { ev.preventDefault(); aller(`/compta/balance-auxiliaire?${new URLSearchParams(new FormData(ev.target))}`); };
  tableau($('#tba'), {
    lignes: r.lignes, vide: 'Aucune écriture de tiers à cette date.',
    pied: `<tr><td>Total</td><td class="n">${nb(tot.d)}</td><td class="n">${nb(tot.c)}</td><td class="n">${nb(type === 'clients' ? tot.s : -tot.s)}</td></tr>`,
    colonnes: [
      { titre: type === 'clients' ? 'Client' : 'Fournisseur', cle: 'tiers', rendu: (l) => `<b>${esc(l.tiers)}</b>` },
      { titre: 'Débit', cle: 'debit', num: true, rendu: (l) => nb(l.debit) }, { titre: 'Crédit', cle: 'credit', num: true, rendu: (l) => nb(l.credit) },
      { titre: type === 'clients' ? 'Solde (dû par le client)' : 'Solde (dû au fournisseur)', cle: 'solde', num: true, rendu: (l) => `<b>${nb(type === 'clients' ? l.solde : -l.solde)}</b>` },
    ],
  });
}
