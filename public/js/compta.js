// Comptabilité : tableau de bord (données réelles), journal, grand livre, balance, plan comptable.
import { $, $$, esc, ic, api, fcfa, nb, dfr, hfr, iso, auj, moisCourt, badge, STATUTS, tableau, entete, etatVide, compter } from './ui.js';
import { ctx, saisie, aller } from './contexte.js';
import { barresGroupees, courbe, barresH, C_ENTREES, C_SORTIES } from './graphiques.js';
import { CREATIONS, formCreation, NOMS_TYPES } from './caisse.js';
import { ETATS } from './commun.js';

// ---------- Périodes ----------
const PERIODES = [['mois', 'Ce mois'], ['trimestre', 'Ce trimestre'], ['annee', 'Cette année'], ['12mois', '12 derniers mois'], ['perso', 'Personnalisée']];
function bornes(cle) {
  const d = new Date(), y = d.getFullYear(), m = d.getMonth();
  if (cle === 'trimestre') return [iso(new Date(y, m - (m % 3), 1)), auj()];
  if (cle === 'annee') return [`${y}-01-01`, auj()];
  if (cle === '12mois') return [iso(new Date(y, m - 11, 1)), auj()];
  return [iso(new Date(y, m, 1)), auj()];
}
const pct = (a, b) => (b ? Math.round(((a - b) / b) * 100) : null);
// eslint-disable-next-line no-unused-vars
function ecart(v, avant, bonSiHausse) {
  const p = pct(v, avant);
  if (p === null) return '<span class="delta neutre">Pas de comparaison possible</span>';
  const bon = p === 0 ? 'neutre' : (p > 0) === bonSiHausse ? 'bon' : 'mauvais';
  return `<span class="delta ${bon}">${ic(p >= 0 ? 'haut' : 'bas')}${Math.abs(p)} % <small>vs période précédente</small></span>`;
}

// ---------- Tableau de bord ----------
export async function vueTableau(z, { q }) {
  const choix = q.get('p') || sessionStorage.getItem('g7m-periode') || 'mois';
  let [du, au] = choix === 'perso' ? [q.get('du') || bornes('mois')[0], q.get('au') || auj()] : bornes(choix);
  const t = await api(`/api/tableau?du=${du}&au=${au}`);
  sessionStorage.setItem('g7m-periode', choix);
  du = t.du; au = t.au;
  const taux = Math.min(100, Math.round((t.solde / (t.plafond_encaisse || 1)) * 100));
  const statuts = Object.fromEntries(t.statuts.map((s) => [s.statut, s]));
  const etiq = (k) => (t.pas === 'jour' ? dfr(k).slice(0, 5) : moisCourt(k));
  const bulle = (k) => (t.pas === 'jour' ? dfr(k) : moisCourt(k));
  const vide = !t.nb_mouvements;
  const k = t.kpi;
  const aValiderTotal = k.a_valider_total;

  z.innerHTML = `${entete('Tableau de bord', `Trésorerie, ventes, achats et caisse · du ${dfr(du)} au ${dfr(au)}`,
    `<div class="segment" role="group" aria-label="Période">${PERIODES.map(([k, l]) => `<button class="${k === choix ? 'on' : ''}" data-p="${k}" aria-pressed="${k === choix}">${l}</button>`).join('')}</div>`)}
    <form class="perso" id="perso" ${choix === 'perso' ? '' : 'hidden'}><label>Du <input type="date" name="du" value="${du}" max="${auj()}" required></label><label>Au <input type="date" name="au" value="${au}" max="${auj()}" required></label><button class="btn secondaire" type="submit">Appliquer</button></form>
    ${t.alertes.length ? `<div class="alertes">${t.alertes.map((x) => `<a class="alerte a-${x.niveau}" href="#/compta/${({ documents: 'pieces' })[x.lien] || x.lien}">${ic(x.niveau === 'attention' ? 'alerte' : 'info')}<span>${esc(x.texte)}</span>${ic('fleche')}</a>`).join('')}</div>` : ''}
    <section class="kpis">
      <a class="kpi principal" href="#/compta/banques"><span class="kpi-l">Trésorerie disponible</span><span class="kpi-v" data-compte="${k.tresorerie}"></span>
        <small>Caisse ${fcfa(k.caisse)} · banques ${fcfa(k.banques)}</small>
        <span class="jauge" title="Caisse : ${taux} % du plafond d'encaisse"><span style="width:${taux}%" class="${t.solde > t.plafond_encaisse ? 'trop' : ''}"></span></span><small>Caisse à ${taux} % du plafond (${fcfa(t.plafond_encaisse)})</small></a>
      <a class="kpi" href="#/compta/brouillard?du=${du}&au=${au}"><span class="kpi-l"><i class="pt" style="background:${C_ENTREES}"></i>Encaissements</span><span class="kpi-v" data-compte="${k.encaissements}"></span><small>Caisse et banques, hors virements internes</small></a>
      <a class="kpi" href="#/compta/brouillard?du=${du}&au=${au}"><span class="kpi-l"><i class="pt" style="background:${C_SORTIES}"></i>Décaissements</span><span class="kpi-v" data-compte="${k.decaissements}"></span><small>Caisse et banques, hors virements internes</small></a>
      <a class="kpi" href="#/compta/etats?du=${du}&au=${au}"><span class="kpi-l">Recettes (produits)</span><span class="kpi-v" data-compte="${k.recettes}"></span><small>Comptes de classe 7 de la période</small></a>
      <a class="kpi" href="#/compta/etats?du=${du}&au=${au}"><span class="kpi-l">Dépenses (charges)</span><span class="kpi-v" data-compte="${k.depenses}"></span><small>Comptes de classe 6 de la période</small></a>
      <a class="kpi ${aValiderTotal ? 'accent' : ''}" href="#/compta/${t.a_valider || !k.a_valider_total ? 'pieces?statut=en_attente' : 'factures?etat=en_attente'}"><span class="kpi-l">${ctx.moi.droits.includes('valider') ? 'En attente de validation' : 'En attente de la Direction'}</span><span class="kpi-v">${aValiderTotal}</span><small>Pièces de caisse et factures${t.a_valider ? ` · ${t.a_valider} pour vous` : ''}</small></a>
    </section>
    <section class="grille-3 synthese">
      <div class="carte"><div class="carte-tete"><h2>Ventes</h2><a class="lien" href="#/compta/factures">Factures</a></div><ul class="chiffres">
        <li><a href="#/compta/factures"><span>Factures émises sur la période</span><b>${k.factures_emises}</b></a></li>
        <li><a href="#/compta/factures?etat=payee"><span>Dont payées</span><b>${k.factures_payees}</b></a></li>
        <li><a href="#/compta/factures?etat=impayee"><span>Factures impayées (toutes)</span><b>${k.factures_impayees}</b></a></li>
        <li><a href="#/compta/factures?etat=en_retard"><span>En retard</span><b class="${k.factures_en_retard ? 's' : ''}">${k.factures_en_retard}${k.retard_total ? ` · ${fcfa(k.retard_total)}` : ''}</b></a></li>
        <li class="fort"><a href="#/compta/balance-auxiliaire?type=clients"><span>Créances clients</span><b>${fcfa(k.creances)}</b></a></li></ul></div>
      <div class="carte"><div class="carte-tete"><h2>Achats</h2><a class="lien" href="#/compta/fournisseurs-factures">Factures fournisseurs</a></div><ul class="chiffres">
        <li><a href="#/compta/fournisseurs-factures"><span>Factures reçues sur la période</span><b>${k.ff_recues}</b></a></li>
        <li><a href="#/compta/fournisseurs-factures?etat=reglee"><span>Dont réglées</span><b>${k.ff_reglees}</b></a></li>
        <li><a href="#/compta/fournisseurs-factures?etat=a_regler"><span>En attente (validation ou règlement)</span><b>${k.ff_en_attente}</b></a></li>
        <li><a href="#/compta/depenses"><span>Dépenses sans justificatif</span><b class="${k.a_justifier ? 's' : ''}">${k.a_justifier}${k.a_justifier_total ? ` · ${fcfa(k.a_justifier_total)}` : ''}</b></a></li>
        <li class="fort"><a href="#/compta/balance-auxiliaire?type=fournisseurs"><span>Dettes fournisseurs</span><b>${fcfa(k.dettes)}</b></a></li></ul></div>
      <div class="carte"><div class="carte-tete"><h2>Caisse et suivi</h2><a class="lien" href="#/compta/pieces">Pièces</a></div><ul class="chiffres">
        <li><a href="#/compta/brouillard"><span>Entrées de caisse</span><b>${fcfa(t.entrees)}</b></a></li>
        <li><a href="#/compta/brouillard"><span>Sorties de caisse</span><b>${fcfa(t.sorties)}</b></a></li>
        <li><a href="#/compta/pieces?statut=valide"><span>Pièces validées à payer</span><b>${t.a_executer}${t.a_executer_total ? ` · ${fcfa(t.a_executer_total)}` : ''}</b></a></li>
        <li><a href="#/compta/cheques"><span>Chèques reçus à encaisser</span><b>${k.cheques_recus}${k.cheques_recus_total ? ` · ${fcfa(k.cheques_recus_total)}` : ''}</b></a></li>
        <li class="fort"><a href="#/compta/avances"><span>Avances au personnel</span><b>${fcfa(k.avances)}</b></a></li></ul></div>
    </section>
    <section class="grille-2">
      <div class="carte"><div class="carte-tete"><h2>Entrées et sorties de caisse</h2><div class="legende"><span><i style="background:${C_ENTREES}"></i>Entrées</span><span><i style="background:${C_SORTIES}"></i>Sorties</span></div>
        <button class="btn petit" id="vtable" aria-pressed="false">Voir en tableau</button></div><div id="g-barres"></div></div>
      <div class="carte"><div class="carte-tete"><h2>Évolution du solde de caisse</h2></div><div id="g-solde"></div></div>
    </section>
    <section class="grille-3">
      <div class="carte"><div class="carte-tete"><h2>Dépenses par nature</h2><small>Sorties de caisse de la période</small></div><div id="g-dep"></div></div>
      <div class="carte"><div class="carte-tete"><h2>Pièces de la période</h2></div>
        <ul class="statuts">${Object.entries(STATUTS).map(([k, l]) => `<li><a href="#/compta/pieces?statut=${k}">${badge(k, l)}<b>${statuts[k]?.n || 0}</b><small>${fcfa(statuts[k]?.total || 0)}</small></a></li>`).join('')}</ul>
        ${saisie() ? `<div class="raccourcis"><div class="sous-grp">Actions rapides</div>${CREATIONS.slice(0, 4).map(([k, l]) => `<button class="btn petit" data-creer="${k}">${ic('plus')}${esc(l)}</button>`).join('')}</div>` : ''}</div>
      <div class="carte"><div class="carte-tete"><h2>Activité récente</h2><a href="#/compta/journal" class="lien">Tout voir</a></div><div id="activite"></div></div>
    </section>`;

  $$('[data-compte]', z).forEach((el) => compter(el, Number(el.dataset.compte)));
  $$('[data-p]', z).forEach((b) => (b.onclick = () => {
    if (b.dataset.p === 'perso') { $$('[data-p]', z).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); $('#perso').hidden = false; $('#perso input').focus(); return; }
    sessionStorage.setItem('g7m-periode', b.dataset.p); aller(`/compta/tableau?p=${b.dataset.p}`);
  }));
  $('#perso').onsubmit = (e) => { e.preventDefault(); const f = new FormData(e.target); aller(`/compta/tableau?p=perso&du=${f.get('du')}&au=${f.get('au')}`); };
  $$('[data-creer]', z).forEach((b) => (b.onclick = () => formCreation(b.dataset.creer)));

  const gb = $('#g-barres'), gs = $('#g-solde');
  const pointsB = t.serie.map((p) => ({ etiquette: etiq(p.k), k: p.k, e: p.e, s: p.s }));
  const dessiner = () => {
    if (vide) {
      gb.innerHTML = etatVide('Aucun mouvement sur la période', 'Les entrées et sorties apparaîtront ici dès le premier bon de caisse.');
    } else if ($('#vtable').getAttribute('aria-pressed') === 'true') {
      gb.innerHTML = `<div class="tb-zone"><table class="tb"><thead><tr><th>${t.pas === 'jour' ? 'Jour' : 'Mois'}</th><th class="n">Entrées</th><th class="n">Sorties</th><th class="n">Solde fin</th></tr></thead><tbody>${t.serie.filter((p) => p.e || p.s).map((p) => `<tr><td>${esc(bulle(p.k))}</td><td class="n">${fcfa(p.e)}</td><td class="n">${fcfa(p.s)}</td><td class="n">${fcfa(p.solde)}</td></tr>`).join('')}</tbody></table></div>`;
    } else barresGroupees(gb, pointsB, { titreBulle: (p) => bulle(p.k) });
    courbe(gs, t.serie.map((p) => ({ etiquette: etiq(p.k), k: p.k, v: p.solde })), { plafond: t.plafond_encaisse, titreBulle: (p) => `Fin ${t.pas === 'jour' ? 'du ' + dfr(p.k) : moisCourt(p.k)}`, nom: 'Solde de caisse' });
  };
  $('#vtable').onclick = (e) => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); e.currentTarget.textContent = on ? 'Voir en graphique' : 'Voir en tableau'; dessiner(); };
  if (vide) $('#vtable').hidden = true;
  dessiner();
  let delai; const surTaille = () => { clearTimeout(delai); delai = setTimeout(() => { if (document.body.contains(gb)) dessiner(); else removeEventListener('resize', surTaille); }, 150); };
  addEventListener('resize', surTaille);

  const gd = $('#g-dep');
  if (t.depenses.length) barresH(gd, t.depenses.slice(0, 7).map((d) => ({ etiquette: `${d.compte} · ${d.intitule}`, v: d.total, compte: d.compte })), { clic: (l) => aller(`/compta/grand-livre?compte=${l.compte}&du=${du}&au=${au}`) });
  else gd.innerHTML = etatVide('Aucune dépense', 'Aucune sortie de caisse sur cette période.');

  const ACT = {
    document: (x) => [`#/compta/pieces/${x.id}`, 'documents', NOMS_TYPES[x.type] || 'Pièce', badge(x.statut)],
    mouvement: (x) => [x.doc_id ? `#/compta/pieces/${x.doc_id}` : `#/compta/brouillard?du=${x.date}&au=${x.date}`, 'caisse', 'Bon de caisse', null],
    facture: (x) => [`#/compta/factures/${x.id}`, 'documents', 'Facture client', `<span class="badge b-${esc(x.statut)}">${esc(ETATS[x.statut] || x.statut)}</span>`],
    paiement: (x) => [`#/compta/factures/${x.facture_id}`, 'caisse', 'Paiement reçu', null],
    reglement: (x) => [`#/compta/fournisseurs-factures/${x.facture_ff_id}`, 'achats', 'Règlement fournisseur', null],
    cheque: (x) => [`#/compta/cheques/${x.id}`, 'caisse', `Chèque ${x.sens === 'recu' ? 'reçu' : 'émis'}`, `<span class="badge b-${esc(x.statut)}">${esc(ETATS[x.statut] || x.statut)}</span>`],
    fichier: (x) => [`/api/fichiers/${x.id}/contenu`, 'documents', 'Pièce jointe', null],
    validation: (x) => [x.cible_type === 'FAC' ? `#/compta/factures/${x.cible_id}` : x.cible_type === 'FF' ? `#/compta/fournisseurs-factures/${x.cible_id}` : '#/compta/pieces', 'verifier', x.cible_type === 'FAC' ? 'Validation de facture' : 'Validation de facture fournisseur', `<span class="badge b-${x.decision === 'valide' ? 'valide' : 'rejete'}">${x.decision === 'valide' ? 'Validée' : 'Rejetée'}</span>`],
  };
  $('#activite').innerHTML = t.activite.length ? `<ul class="activite">${t.activite.map((x) => {
    const [lien, icone, nom, statut] = (ACT[x.genre] || ACT.mouvement)(x);
    const etat = statut || (x.annule ? badge('annule') : x.montant ? `<span class="montant ${x.sens === 'S' ? 's' : x.sens === 'E' ? 'e' : ''}">${x.sens === 'E' ? '+ ' : x.sens === 'S' ? '− ' : ''}${fcfa(x.montant)}</span>` : '');
    return `<li><a href="${lien}" ${x.genre === 'fichier' ? 'target="_blank" rel="noopener"' : ''}><span class="act-ic ${x.genre}">${ic(icone)}</span><span class="act-txt"><b>${esc(x.numero || nom)}</b> ${x.numero ? esc(nom) : ''}<small>${esc(x.libelle || '')}</small></span><span class="act-droite">${etat}<small>${hfr(x.at)}</small></span></a></li>`;
  }).join('')}</ul>` : etatVide('Aucune activité', 'Les dernières opérations s’afficheront ici.');
}

// ---------- Formulaire de période commun aux états comptables ----------
function barrePeriode(du, au, extra = '', exportUrl = '') {
  return `<form class="barre-periode" id="fperiode"><label>Du <input type="date" name="du" value="${du}" required></label><label>Au <input type="date" name="au" value="${au}" required></label>${extra}
    <button class="btn secondaire" type="submit">Afficher</button>${exportUrl ? `<a class="btn" href="${exportUrl}" download>${ic('export')}Exporter (CSV)</a>` : ''}</form>`;
}
function lierPeriode(z, route) {
  $('#fperiode', z).onsubmit = (e) => { e.preventDefault(); const p = new URLSearchParams(new FormData(e.target)); aller(`${route}?${p}`); };
}
const qs = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v)).toString();
const debutAnnee = () => `${new Date().getFullYear()}-01-01`;
const NOTE_AUTO = 'Les écritures de caisse sont passées automatiquement à partir des bons de caisse (journal CA). Une annulation produit une écriture d’extourne : rien n’est effacé.';

// ---------- Journal ----------
export async function vueJournal(z, { q }) {
  const p = { du: q.get('du') || debutAnnee(), au: q.get('au') || auj(), journal: q.get('journal') || '' };
  const j = await api(`/api/compta/journal?${qs(p)}`);
  const lignes = j.ecritures.flatMap((e) => e.lignes.map((l, i) => ({ ...l, premiere: i === 0, e })));
  z.innerHTML = `${entete('Journal des écritures', NOTE_AUTO)}
    ${barrePeriode(j.du, j.au, `<label>Journal <select name="journal"><option value="">Tous</option>${j.journaux.map((x) => `<option value="${esc(x.code)}" ${x.code === j.journal ? 'selected' : ''}>${esc(x.code)} · ${esc(x.intitule)}</option>`).join('')}</select></label>`, `/api/compta/journal.csv?${qs(p)}`)}
    <div class="resume"><div><small>Écritures</small><b>${nb(j.ecritures.length)}</b></div><div><small>Total débit</small><b>${fcfa(j.debit)}</b></div><div><small>Total crédit</small><b>${fcfa(j.credit)}</b></div><div>${j.debit === j.credit ? badge('valide', 'Équilibré') : badge('rejete', 'Déséquilibré')}</div></div>
    <div class="carte" id="tj"></div>`;
  lierPeriode(z, '/compta/journal');
  tableau($('#tj'), {
    lignes, vide: 'Aucune écriture sur cette période.',
    colonnes: [
      { titre: 'Date', cle: 'date', texte: (l) => l.e.date, tri: (l) => l.e.date + l.e.numero, rendu: (l) => (l.premiere ? dfr(l.e.date) : '') },
      { titre: 'N° écriture', texte: (l) => l.e.numero, tri: (l) => l.e.numero, rendu: (l) => (l.premiere ? `<b>${esc(l.e.numero)}</b>` : '') },
      { titre: 'Pièce', texte: (l) => l.e.piece, rendu: (l) => (l.premiere ? esc(l.e.piece) : '') },
      { titre: 'Compte', cle: 'compte', rendu: (l) => `<a href="#/compta/grand-livre?${qs({ compte: l.compte, du: j.du, au: j.au })}">${esc(l.compte)}</a> <small>${esc(l.intitule || '')}</small>` },
      { titre: 'Libellé', cle: 'libelle', rendu: (l) => `${esc(l.libelle)}${l.tiers ? ` <small>· ${esc(l.tiers)}</small>` : ''}` },
      { titre: 'Débit', cle: 'debit', num: true, rendu: (l) => (l.debit ? nb(l.debit) : '') },
      { titre: 'Crédit', cle: 'credit', num: true, rendu: (l) => (l.credit ? nb(l.credit) : '') },
    ],
  });
}

// ---------- Grand livre ----------
export async function vueGrandLivre(z, { q }) {
  const p = { compte: q.get('compte') || '571', du: q.get('du') || debutAnnee(), au: q.get('au') || auj() };
  const [g, plan] = await Promise.all([api(`/api/compta/grand-livre?${qs(p)}`), api('/api/compta/plan')]);
  const mouvementes = plan.filter((c) => c.debit || c.credit);
  z.innerHTML = `${entete('Grand livre', `Compte <b>${esc(g.compte.numero)}</b> · ${esc(g.compte.intitule)}`)}
    ${barrePeriode(g.du, g.au, `<label class="large">Compte <select name="compte">${(mouvementes.some((c) => c.numero === g.compte.numero) ? mouvementes : [...mouvementes, plan.find((c) => c.numero === g.compte.numero)]).filter(Boolean).map((c) => `<option value="${esc(c.numero)}" ${c.numero === g.compte.numero ? 'selected' : ''}>${esc(c.numero)} · ${esc(c.intitule)}</option>`).join('')}</select></label>`, `/api/compta/grand-livre.csv?${qs(p)}`)}
    <div class="resume"><div><small>Report au ${dfr(g.du)}</small><b>${fcfa(g.report)}</b></div><div><small>Débit de la période</small><b>${fcfa(g.debit)}</b></div><div><small>Crédit de la période</small><b>${fcfa(g.credit)}</b></div><div><small>Solde final</small><b class="${g.solde < 0 ? 's' : ''}">${fcfa(Math.abs(g.solde))} ${g.solde > 0 ? 'débiteur' : g.solde < 0 ? 'créditeur' : ''}</b></div></div>
    <div class="carte" id="tg"></div>`;
  lierPeriode(z, '/compta/grand-livre');
  $('#fperiode select[name=compte]').onchange = (e) => e.target.form.requestSubmit();
  tableau($('#tg'), {
    lignes: g.lignes, vide: 'Aucun mouvement sur ce compte pour la période.',
    colonnes: [
      { titre: 'Date', cle: 'date', rendu: (l) => dfr(l.date) },
      { titre: 'N° écriture', cle: 'numero' }, { titre: 'Journal', cle: 'journal' }, { titre: 'Pièce', cle: 'piece' },
      { titre: 'Libellé', cle: 'libelle', rendu: (l) => `${esc(l.libelle)}${l.tiers ? ` <small>· ${esc(l.tiers)}</small>` : ''}` },
      { titre: 'Débit', cle: 'debit', num: true, rendu: (l) => (l.debit ? nb(l.debit) : '') },
      { titre: 'Crédit', cle: 'credit', num: true, rendu: (l) => (l.credit ? nb(l.credit) : '') },
      { titre: 'Solde', cle: 'solde', num: true, rendu: (l) => nb(l.solde) },
    ],
  });
}

// ---------- Balance ----------
export async function vueBalance(z, { q }) {
  const p = { du: q.get('du') || debutAnnee(), au: q.get('au') || auj() };
  const b = await api(`/api/compta/balance?${qs(p)}`);
  const T = b.totaux;
  z.innerHTML = `${entete('Balance générale', 'Soldes de tous les comptes mouvementés. Cliquez sur un compte pour ouvrir son grand livre.')}
    ${barrePeriode(b.du, b.au, '', `/api/compta/balance.csv?${qs(p)}`)}
    <div class="resume"><div><small>Comptes mouvementés</small><b>${b.lignes.length}</b></div><div><small>Total débit</small><b>${fcfa(T.debit)}</b></div><div><small>Total crédit</small><b>${fcfa(T.credit)}</b></div><div>${b.equilibre ? badge('valide', 'Balance équilibrée') : badge('rejete', 'Balance déséquilibrée')}</div></div>
    <div class="carte" id="tb"></div><p class="note">États de synthèse (bilan, compte de résultat) : ils seront produits quand les écritures de banque, de ventes et d’achats seront aussi saisies dans la plateforme. Aujourd’hui seule la caisse alimente la comptabilité.</p>`;
  lierPeriode(z, '/compta/balance');
  tableau($('#tb'), {
    lignes: b.lignes, vide: 'Aucune écriture sur cette période.',
    clic: (l) => aller(`/compta/grand-livre?${qs({ compte: l.numero, du: b.du, au: b.au })}`),
    colonnes: [
      { titre: 'Compte', cle: 'numero', rendu: (l) => `<b>${esc(l.numero)}</b>` }, { titre: 'Intitulé', cle: 'intitule' },
      { titre: 'Report', cle: 'report', num: true, rendu: (l) => (l.report ? nb(l.report) : '') },
      { titre: 'Débit', cle: 'debit', num: true, rendu: (l) => nb(l.debit) }, { titre: 'Crédit', cle: 'credit', num: true, rendu: (l) => nb(l.credit) },
      { titre: 'Solde débiteur', cle: 'solde_debiteur', num: true, rendu: (l) => (l.solde_debiteur ? nb(l.solde_debiteur) : '') },
      { titre: 'Solde créditeur', cle: 'solde_crediteur', num: true, rendu: (l) => (l.solde_crediteur ? nb(l.solde_crediteur) : '') },
    ],
    pied: `<tr><td colspan="2">Totaux</td><td class="n">${nb(T.report)}</td><td class="n">${nb(T.debit)}</td><td class="n">${nb(T.credit)}</td><td class="n">${nb(T.solde_debiteur)}</td><td class="n">${nb(T.solde_crediteur)}</td></tr>`,
  });
}

// ---------- Plan comptable ----------
const CLASSES = { 1: 'Ressources durables', 2: 'Actif immobilisé', 3: 'Stocks', 4: 'Tiers', 5: 'Trésorerie', 6: 'Charges', 7: 'Produits', 8: 'Autres charges et produits' };
export async function vuePlan(z) {
  const plan = await api('/api/compta/plan');
  z.innerHTML = `${entete('Plan comptable', 'Plan SYSCOHADA révisé utilisé par G7M. Cliquez sur un compte pour voir son grand livre.')}<div class="carte" id="tp"></div>`;
  tableau($('#tp'), {
    lignes: plan, clic: (l) => aller(`/compta/grand-livre?compte=${l.numero}`),
    filtres: [{ cle: 'classe', titre: 'Classe', options: [['', 'Toutes'], ...Object.entries(CLASSES).map(([k, v]) => [k, `${k} · ${v}`])], test: (l, v) => String(l.classe) === v },
      { cle: 'mvt', titre: 'Afficher', options: [['', 'Tous les comptes'], ['1', 'Comptes mouvementés']], test: (l) => l.debit || l.credit }],
    colonnes: [
      { titre: 'Compte', cle: 'numero', rendu: (l) => `<b>${esc(l.numero)}</b>` }, { titre: 'Intitulé', cle: 'intitule' },
      { titre: 'Classe', cle: 'classe', rendu: (l) => `${l.classe} · ${esc(CLASSES[l.classe] || '')}` },
      { titre: 'Débit', cle: 'debit', num: true, rendu: (l) => (l.debit ? nb(l.debit) : '') },
      { titre: 'Crédit', cle: 'credit', num: true, rendu: (l) => (l.credit ? nb(l.credit) : '') },
      { titre: 'Solde', num: true, tri: (l) => l.debit - l.credit, rendu: (l) => (l.debit || l.credit ? `${nb(Math.abs(l.debit - l.credit))} ${l.debit > l.credit ? 'D' : l.debit < l.credit ? 'C' : ''}` : '') },
    ],
  });
}
