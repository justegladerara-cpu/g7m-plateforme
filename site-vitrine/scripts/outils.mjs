// Pages des outils en ligne : simulateurs, configurateur de devis et comparateur de prestations.
// Le balisage est statique ; les calculs se font dans le navigateur (public/assets/outils.js).
import { FAMILLES, SERVICES, METIERS } from '../content/services.mjs';
import { banniere, sh, liste, faqHtml, faqLd, filLd, formulaire, ic, esc, svcUrl } from '../shared/ui.mjs';

const SECTEURS_OPT = ['Pétrole et gaz', 'Énergie', 'Industrie', 'Construction et BTP', 'Logistique et bases', 'Commerce et services', 'Administration et institutions', 'Autre secteur'];
const METIERS_OPT = [...METIERS.map((m) => m.t), 'Soudeur', 'Autre métier'];

// ---------- Composants de formulaire du système de design ----------
const tip = (t) => `<button type="button" class="tip" aria-label="${esc(t)}" data-tip="${esc(t)}">?</button>`;
export const range = (n, l, min, max, val, { step = 1, unit = '', aide = '' } = {}) =>
  `<div class="ctl rg"><label for="o-${n}">${esc(l)}${aide ? tip(aide) : ''}<output for="o-${n}" data-unit="${esc(unit)}">${val}${unit ? ' ' + esc(unit) : ''}</output></label><input type="range" id="o-${n}" name="${n}" min="${min}" max="${max}" step="${step}" value="${val}"><span class="rg-l"><span>${min}</span><span>${max}</span></span></div>`;
export const seg = (n, l, opts, val, aide = '') =>
  `<fieldset class="ctl seg"><legend>${esc(l)}${aide ? tip(aide) : ''}</legend><div class="seg-o">${opts.map(([v, t], i) => `<label><input type="radio" name="${n}" value="${esc(v)}"${v === val || (!val && i === 0) ? ' checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div></fieldset>`;
export const sel = (n, l, opts, val = '', aide = '') =>
  `<div class="ctl"><label for="o-${n}">${esc(l)}${aide ? tip(aide) : ''}</label><select id="o-${n}" name="${n}">${opts.map((o) => { const [v, t, a] = Array.isArray(o) ? o : [o, o, '']; return `<option value="${esc(v)}"${v === val ? ' selected' : ''}${a || ''}>${esc(t)}</option>`; }).join('')}</select></div>`;
export const num = (n, l, val, { min = 0, max = 1e9, step = 1, unit = '', aide = '', ph = '' } = {}) =>
  `<div class="ctl"><label for="o-${n}">${esc(l)}${aide ? tip(aide) : ''}</label><div class="num"><input type="number" id="o-${n}" name="${n}" inputmode="decimal" min="${min}" max="${max}" step="${step}" value="${val}"${ph ? ` placeholder="${esc(ph)}"` : ''}>${unit ? `<span>${esc(unit)}</span>` : ''}</div></div>`;
const date = (n, l) => `<div class="ctl"><label for="o-${n}">${esc(l)}</label><input type="date" id="o-${n}" name="${n}"></div>`;
const txt = (n, l, ph = '') => `<div class="ctl"><label for="o-${n}">${esc(l)}</label><textarea id="o-${n}" name="${n}" rows="3" maxlength="1500" placeholder="${esc(ph)}"></textarea></div>`;

const resultat = (kpis, extra = '') => `<aside class="res" aria-live="polite"><div class="res-h"><b>Résultat</b><span class="res-live">Mis à jour en direct</span></div><div class="kpi-g">${kpis.map(([k, l]) => `<div class="kp"><b data-k="${k}">0</b><span>${esc(l)}</span></div>`).join('')}</div>${extra}<div class="res-a"><button type="button" class="btn b2d sm" data-act="copier">${ic('doc')} Copier la synthèse</button><button type="button" class="btn b2d sm" data-act="imprimer">${ic('download')} Imprimer</button><a class="btn b1 sm" href="#transmettre">Transmettre ${ic('arrow')}</a></div></aside>`;
const transmettre = (outil) => `<section class="s alt" id="transmettre"><div class="w split form-split"><div class="prose"><h2>Transmettre à nos équipes</h2><p>La synthèse de votre simulation est reprise dans le formulaire. Vous pouvez la compléter avant l'envoi : un interlocuteur vous recontacte pour préciser le besoin et vous adresser une proposition.</p>${liste(['Numéro de référence immédiat', 'Suivi en ligne de votre demande', 'Aucun engagement de votre part'])}</div><div class="form-card">${formulaire('simulation', { outil })}</div></div></section>`;

const OUTILS = [
  ['mise-a-disposition', 'users', 'Simulateur de mise à disposition', 'Profil, effectif, période, rythme de travail : obtenez la synthèse de votre besoin en personnel et les agents à mobiliser.'],
  ['planification-des-effectifs', 'calendar', 'Planification des effectifs', 'Couverture horaire, postes à tenir, rotations : calculez l\'effectif nécessaire et visualisez le planning des équipes.'],
  ['couts-rh', 'chart', 'Simulateur de coûts RH', 'Comparez gestion interne et mise à disposition avec vos propres hypothèses, mois par mois.'],
  ['besoins-en-personnel', 'target', 'Calculateur de besoins en personnel', 'Secteur, postes, métiers, qualification : structurez votre besoin et transmettez-le en une fois.'],
  ['maturite-numerique', 'gauge', 'Diagnostic de maturité numérique', 'Huit questions sur vos outils, vos données et votre sécurité : votre profil numérique et les priorités recommandées.'],
  ['duree-de-mission', 'clock', 'Calculateur de durée de mission', 'Jours calendaires, jours ouvrés, jours fériés du Congo et cycles de rotation entre deux dates.'],
];

export function pagesOutils({ P, sec, grid, btn }) {
  const base = [['Espace entreprises', '/entreprises/'], ['Simulateurs', '/entreprises/simulateurs/']];
  // ----- Hub -----
  P({ chemin: '/entreprises/simulateurs/', titre: 'Simulateurs et outils en ligne pour les entreprises', desc: 'Simulateurs gratuits de Groupe 7M Services : mise à disposition de personnel, planification des effectifs et rotations, coûts RH, besoins en personnel, durée de mission, configurateur de devis.', actif: '/entreprises/', ld: [filLd(base.slice(0, 2))],
    corps: banniere({ items: base, surtitre: 'Outils en ligne', titre: 'Simulez, comparez, préparez votre demande', intro: 'Des outils gratuits et transparents : chaque calcul affiche ses hypothèses, que vous pouvez modifier. Les résultats sont indicatifs et ne constituent ni un devis ni un engagement.', motif: 'sliders' }) +
      sec(`<div class="g3 tools">${OUTILS.map(([s, i, t, d]) => `<a class="cd lnk tool" href="/entreprises/simulateurs/${s}/"><div class="cd-i">${ic(i)}</div><h2 class="h3">${esc(t)}</h2><p>${esc(d)}</p><span class="sc-go">Ouvrir l'outil ${ic('arrow')}</span></a>`).join('')}<a class="cd lnk tool hl" href="/entreprises/configurateur/"><div class="cd-i">${ic('sliders')}</div><h2 class="h3">Configurateur de devis</h2><p>Choisissez vos prestations, configurez chaque besoin, vérifiez le récapitulatif et envoyez votre demande.</p><span class="sc-go">Configurer ${ic('arrow')}</span></a><a class="cd lnk tool" href="/services/comparateur/"><div class="cd-i">${ic('list')}</div><h2 class="h3">Comparateur de prestations</h2><p>Mettez jusqu'à trois prestations côte à côte : contenu, modalités, secteurs et avantages.</p><span class="sc-go">Comparer ${ic('arrow')}</span></a></div>`) +
      sec(`<div class="note">${ic('shield')}<p><b>Vos données restent sur votre appareil.</b> Les simulations sont calculées dans votre navigateur. Rien n'est transmis tant que vous n'utilisez pas le formulaire « Transmettre ».</p></div>`, 'alt') });

  const outil = (slug, titre, desc, intro, motif, corpsOutil, faq = []) => {
    const chemin = `/entreprises/simulateurs/${slug}/`;
    const items = [...base, [titre, chemin]];
    P({ chemin, titre, desc, actif: '/entreprises/', ld: [filLd(items), ...(faq.length ? [faqLd(faq)] : [])],
      corps: banniere({ items, surtitre: 'Simulateur', titre, intro, motif }) + corpsOutil + transmettre(titre) +
        (faq.length ? sec(sh('Questions fréquentes', 'Comprendre ce calcul') + faqHtml(faq)) : '') });
  };

  // ----- A. Mise à disposition -----
  outil('mise-a-disposition', 'Simulateur de mise à disposition de personnel', 'Estimez votre besoin en personnel : métier, effectif, période, rotation. Synthèse instantanée et agents à mobiliser. Groupe 7M Services, Pointe-Noire.',
    'Décrivez votre besoin : la synthèse se met à jour à chaque réglage.', 'users',
    `<section class="s"><div class="w sim" data-outil="mad"><form class="sim-f">
<h2 class="h3">1. Le profil</h2>${sel('metier', 'Métier ou profil', METIERS_OPT)}${range('effectif', 'Agents présents simultanément sur site', 1, 60, 4, { unit: 'agents' })}
<h2 class="h3">2. La période</h2><div class="two">${date('debut', 'Début de la mission')}${date('fin', 'Fin de la mission')}</div>
${seg('type', 'Type de prestation', [['Arrêt technique', 'Arrêt technique'], ['Temporaire', 'Renfort temporaire'], ['Longue durée', 'Longue durée']], 'Temporaire')}
<h2 class="h3">3. Le rythme</h2>${seg('env', 'Environnement', [['Onshore', 'Onshore'], ['Offshore', 'Offshore']])}
${sel('rythme', 'Rythme de travail', [['5', '5 jours sur 7'], ['6', '6 jours sur 7'], ['7', '7 jours sur 7 (sans rotation)'], ['14/14', 'Rotation 14 / 14'], ['21/21', 'Rotation 21 / 21'], ['28/28', 'Rotation 28 / 28']], '5', 'En rotation, chaque poste est tenu par deux agents qui se relaient : l\'effectif à mobiliser double.')}
${range('heures', 'Heures par jour et par agent', 8, 12, 8, { unit: 'h' })}
${txt('notes', 'Informations complémentaires', 'Exigences HSE, habilitations, langue, hébergement…')}
</form>${resultat([['mobiliser', 'Agents à mobiliser'], ['jours', 'Jours de mission'], ['hj', 'Hommes-jours sur site'], ['heures', 'Heures travaillées']], '<div class="chart" data-chart="planning" role="img" aria-label="Planning des équipes"></div><div class="estim" hidden></div><ul class="synth"></ul>')}</div></section>`,
    [['Le résultat est-il un devis ?', 'Non. Le simulateur structure votre besoin et calcule les volumes (agents, jours, heures). Le prix est établi dans un devis, selon les qualifications, le site et les conditions de la mission.'], ['Pourquoi l\'effectif double-t-il en rotation ?', 'En rotation 14/14, 21/21 ou 28/28, un agent travaille une période puis se repose une période de même durée. Pour garder un poste tenu en permanence, deux agents se relaient.'], ['Puis-je modifier la synthèse avant de l\'envoyer ?', 'Oui. La synthèse est reprise dans le formulaire de transmission, où vous pouvez la compléter librement.']]);

  // ----- B. Planification -----
  outil('planification-des-effectifs', 'Planification des effectifs et des rotations', 'Calculez l\'effectif nécessaire pour tenir vos postes : couverture horaire, postes de 8 ou 12 heures, rotations offshore 14/14, 21/21, 28/28, réserve pour absences.',
    'Combien d\'agents faut-il pour tenir vos postes en continu ? Réglez la couverture et le rythme.', 'calendar',
    `<section class="s"><div class="w sim" data-outil="plan"><form class="sim-f">
${range('postes', 'Postes à tenir simultanément', 1, 50, 3, { unit: 'postes' })}
${seg('couverture', 'Couverture par jour', [['8', '8 h'], ['12', '12 h'], ['16', '16 h'], ['24', '24 h']], '12')}
${seg('poste', 'Durée d\'un poste de travail', [['8', '8 h'], ['12', '12 h']], '12')}
${seg('jours', 'Jours couverts par semaine', [['5', '5 jours'], ['6', '6 jours'], ['7', '7 jours']], '7')}
${seg('regime', 'Régime des agents', [['hebdo', 'Semaine classique'], ['14', 'Rotation 14/14'], ['21', 'Rotation 21/21'], ['28', 'Rotation 28/28']], '28')}
${seg('jagent', 'Jours travaillés par agent et par semaine (semaine classique)', [['5', '5 jours'], ['6', '6 jours']], '5')}
${range('reserve', 'Réserve pour congés et absences', 0, 30, 10, { unit: '%', aide: 'Agents supplémentaires prévus pour remplacer les absents. Mettez 0 si les remplacements sont gérés autrement.' })}
</form>${resultat([['total', 'Agents nécessaires'], ['equipes', 'Équipes par jour'], ['base', 'Sans réserve'], ['hsem', 'Heures par agent et par semaine']], '<div class="chart" data-chart="gantt" role="img" aria-label="Planning des équipes sur huit semaines"></div><details class="hyp"><summary>Formule utilisée</summary><p class="formule"></p></details><ul class="synth"></ul>')}</div></section>`,
    [['Comment l\'effectif est-il calculé ?', 'Nombre d\'équipes par jour (couverture divisée par la durée d\'un poste, arrondie au supérieur) multiplié par le nombre de postes, puis par le facteur du régime : 2 pour une rotation à cycles égaux, jours couverts divisés par jours travaillés pour une semaine classique. La réserve s\'ajoute ensuite, et le total est arrondi à l\'agent supérieur.'], ['Le calcul tient-il compte du droit du travail ?', 'Le calcul donne un ordre de grandeur des effectifs. Les durées de travail, repos et majorations applicables sont vérifiées lors de l\'établissement de la proposition.']]);

  // ----- C. Coûts RH -----
  outil('couts-rh', 'Simulateur de coûts RH : interne ou mise à disposition', 'Comparez le coût d\'un personnel employé en interne et d\'une mise à disposition, avec vos propres hypothèses : salaires, charges, recrutement, gestion, durée. Graphiques mois par mois.',
    'Comparez deux scénarios avec vos chiffres. Toutes les hypothèses sont modifiables et visibles.', 'chart',
    `<section class="s"><div class="w sim" data-outil="couts"><form class="sim-f">
<h2 class="h3">Le besoin</h2>${range('effectif', 'Nombre d\'agents', 1, 100, 5, { unit: 'agents' })}${range('mois', 'Durée du besoin', 1, 36, 6, { unit: 'mois', aide: 'Un besoin court rend le recrutement et la gestion internes proportionnellement plus coûteux.' })}
<h2 class="h3">Scénario 1 : gestion interne</h2>
${num('brut', 'Salaire brut mensuel par agent', 250000, { step: 5000, unit: 'FCFA' })}
${seg('cnss', 'Cotisations patronales', [['auto', 'Barème de référence'], ['manuel', 'Mon taux']], 'auto', 'Barème de référence : pensions 8 % (plafond 1 200 000 FCFA), prestations familiales 10,03 % et accidents du travail 2,25 % (plafond 600 000 FCFA), d\'après la fiche CLEISS sur la sécurité sociale au Congo.')}
${num('taux', 'Mon taux de charges patronales', 20.28, { step: 0.01, unit: '%' })}
${num('autres', 'Autres charges et taxes sur salaires', 0, { step: 0.1, unit: '%', aide: 'Ajoutez ici les autres contributions que votre entreprise supporte sur les salaires (exemple : CAMU, taxes sur salaires).' })}
${num('recrut', 'Coût de recrutement par agent (une fois)', 0, { step: 5000, unit: 'FCFA', aide: 'Annonces, temps passé aux entretiens, visites médicales, formation d\'accueil.' })}
${num('gestion', 'Gestion administrative par agent et par mois', 0, { step: 1000, unit: 'FCFA', aide: 'Temps consacré aux contrats, à la paie, aux déclarations et aux remplacements.' })}
${num('equip', 'Équipements et frais divers par agent et par mois', 0, { step: 1000, unit: 'FCFA', aide: 'EPI, transport, dotations, assurance.' })}
${range('absent', 'Absences à remplacer', 0, 20, 0, { unit: '%' })}
<h2 class="h3">Scénario 2 : mise à disposition</h2>
${num('tarif', 'Tarif mensuel par agent figurant sur votre devis', '', { step: 5000, unit: 'FCFA', ph: 'Selon devis', aide: 'Saisissez le tarif de la proposition reçue. Sans tarif, seul le scénario interne est calculé.' })}
</form>${resultat([['interne', 'Coût total interne'], ['mad', 'Coût total mise à disposition'], ['ecart', 'Écart entre les scénarios'], ['parmois', 'Coût interne par agent et par mois']], '<div class="chart" data-chart="barres" role="img" aria-label="Comparaison des scénarios"></div><div class="chart" data-chart="courbe" role="img" aria-label="Coûts cumulés mois par mois"></div><div class="note sm">' + ic('shield') + '<p>Simulation indicative fondée sur vos hypothèses. Elle ne constitue ni un devis ni une promesse d\'économie.</p></div><ul class="synth"></ul>')}</div></section>`,
    [['D\'où viennent les taux de cotisations ?', 'Le barème de référence reprend les taux publiés par le CLEISS pour la sécurité sociale au Congo : pensions 8 % jusqu\'à 1 200 000 FCFA, prestations familiales 10,03 % et accidents du travail 2,25 % jusqu\'à 600 000 FCFA. Vous pouvez saisir votre propre taux.'], ['Le simulateur garantit-il une économie ?', 'Non. Il compare deux scénarios à partir de vos chiffres. Le coût réel dépend de votre organisation et des conditions de la proposition.']]);

  // ----- D. Besoins en personnel -----
  outil('besoins-en-personnel', 'Calculateur de besoins en personnel', 'Structurez votre besoin en personnel : secteur, effectif actuel, postes à pourvoir par métier et niveau, durée, lieu. Synthèse prête à transmettre à Groupe 7M Services.',
    'Ajoutez les métiers recherchés : la synthèse structurée se construit au fur et à mesure.', 'target',
    `<section class="s"><div class="w sim" data-outil="besoins"><form class="sim-f">
<div class="two">${sel('secteur', 'Secteur d\'activité', SECTEURS_OPT)}${num('actuel', 'Effectif actuel de votre site', 20, { min: 0, max: 100000 })}</div>
<fieldset class="ctl"><legend>Postes à pourvoir</legend><div class="lignes" data-lignes></div><button type="button" class="btn b2d sm" data-act="ajouter">${ic('users')} Ajouter un métier</button></fieldset>
<template id="t-ligne"><div class="ligne"><select name="l_metier" aria-label="Métier">${METIERS_OPT.map((m) => `<option>${esc(m)}</option>`).join('')}</select><div class="stp"><button type="button" data-d="-1" aria-label="Retirer un poste">−</button><input name="l_nb" type="number" min="1" max="500" value="1" aria-label="Nombre de postes"><button type="button" data-d="1" aria-label="Ajouter un poste">+</button></div><select name="l_niv" aria-label="Niveau"><option>Débutant</option><option selected>Confirmé</option><option>Expert</option></select><button type="button" class="x" data-act="retirer" aria-label="Retirer ce métier">×</button></div></template>
${sel('duree', 'Durée du besoin', ['Moins d\'un mois', '1 à 3 mois', '3 à 6 mois', '6 à 12 mois', 'Plus d\'un an', 'Permanent'])}
${seg('lieu', 'Lieu d\'intervention', [['Onshore', 'Onshore'], ['Offshore', 'Offshore'], ['Bureaux', 'Bureaux']])}
<div class="two"><div class="ctl"><label for="o-site">Site ou ville</label><input id="o-site" name="site" maxlength="120" placeholder="Pointe-Noire"></div>${date('debut', 'Date de démarrage')}</div>
</form>${resultat([['postes', 'Postes à pourvoir'], ['metiers', 'Métiers différents'], ['renfort', 'Renfort / effectif actuel']], '<div class="chart" data-chart="anneau" role="img" aria-label="Répartition par métier"></div><ul class="synth"></ul>')}</div></section>`);

  // ----- E. Durée de mission -----
  outil('duree-de-mission', 'Calculateur de durée de mission', 'Calculez la durée d\'une mission entre deux dates : jours calendaires, semaines, jours ouvrés, jours fériés du Congo déduits, nombre de cycles de rotation.',
    'Choisissez deux dates : jours calendaires, jours ouvrés et cycles de rotation s\'affichent aussitôt.', 'clock',
    `<section class="s"><div class="w sim" data-outil="duree"><form class="sim-f">
<div class="two">${date('debut', 'Premier jour')}${date('fin', 'Dernier jour')}</div>
<div class="presets" role="group" aria-label="Durées courantes"><span>Durées courantes :</span><button type="button" data-j="14">2 semaines</button><button type="button" data-j="28">4 semaines</button><button type="button" data-m="3">3 mois</button><button type="button" data-m="6">6 mois</button><button type="button" data-m="12">1 an</button></div>
${seg('semaine', 'Jours travaillés', [['5', 'Lundi au vendredi'], ['6', 'Lundi au samedi'], ['7', 'Tous les jours']])}
<label class="sw"><input type="checkbox" name="feries" checked><span>Déduire les jours fériés légaux du Congo</span></label>
${seg('rotation', 'Cycle de rotation', [['0', 'Aucun'], ['14', '14 / 14'], ['21', '21 / 21'], ['28', '28 / 28']])}
</form>${resultat([['cal', 'Jours calendaires'], ['ouvres', 'Jours travaillés'], ['semaines', 'Semaines'], ['cycles', 'Cycles de rotation']], '<div class="chart" data-chart="mois" role="img" aria-label="Jours travaillés par mois"></div><details class="hyp"><summary>Jours fériés pris en compte</summary><ul class="feries"></ul></details><ul class="synth"></ul>')}</div></section>`,
    [['Quels jours fériés sont déduits ?', 'Les jours fériés légaux du Congo tombant sur un jour travaillé : 1er janvier, lundi de Pâques, 1er mai, Ascension, lundi de Pentecôte, 10 juin, 15 août, 1er novembre, 28 novembre et 25 décembre.'], ['Le premier et le dernier jour sont-ils comptés ?', 'Oui, les deux dates sont incluses dans le calcul.']]);

  // ----- F. Maturité numérique -----
  {
    const AXES = [
      ['gestion', 'Outils de gestion', 'Comment gérez-vous la comptabilité, la paie et les stocks ?', ['Sur papier', 'Avec des fichiers Excel', 'Avec plusieurs logiciels séparés', 'Avec un logiciel de gestion intégré']],
      ['collab', 'Messagerie et collaboration', 'Comment vos équipes échangent-elles et partagent-elles les documents ?', ['Messageries personnelles', 'Messagerie professionnelle seule', 'Messagerie et partage de fichiers', 'Suite collaborative complète (type Microsoft 365)']],
      ['donnees', 'Données et pilotage', 'Comment obtenez-vous vos indicateurs (ventes, coûts, activité) ?', ['Pas d\'indicateurs suivis', 'Calculés à la main', 'Rapports périodiques', 'Tableaux de bord à jour']],
      ['securite', 'Cybersécurité', 'Comment vos données sont-elles protégées ?', ['Aucune mesure particulière', 'Antivirus seulement', 'Antivirus et sauvegardes', 'Politique de sécurité, sauvegardes testées, sensibilisation']],
      ['infra', 'Infrastructure', 'Dans quel état sont vos postes, réseau et serveurs ?', ['Pannes fréquentes', 'Fonctionnel mais vieillissant', 'Correct et entretenu', 'Supervisé et documenté']],
      ['web', 'Présence en ligne', 'Comment vos clients vous trouvent-ils en ligne ?', ['Aucune présence', 'Réseaux sociaux peu actifs', 'Site internet ou réseaux actifs', 'Site à jour, réseaux animés, référencement suivi']],
      ['process', 'Processus', 'Vos demandes, validations et documents circulent-ils en numérique ?', ['Tout sur papier', 'Partiellement', 'Majoritairement', 'Entièrement, avec circuits de validation']],
      ['competences', 'Compétences', 'Vos équipes sont-elles à l\'aise avec les outils numériques ?', ['Peu à l\'aise', 'Usage de base', 'À l\'aise', 'Formées régulièrement']],
    ];
    const q = AXES.map(([k, t, qu, o], i) => `<fieldset class="ctl qz"><legend><span class="qz-n">${i + 1}</span>${esc(t)}<small>${esc(qu)}</small></legend><div class="qz-o">${o.map((x, j) => `<label><input type="radio" name="${k}" value="${j}"${j === 1 ? ' checked' : ''}><span>${esc(x)}</span></label>`).join('')}</div></fieldset>`).join('');
    outil('maturite-numerique', 'Diagnostic de maturité numérique', 'Évaluez gratuitement la maturité numérique de votre entreprise : gestion, collaboration, données, cybersécurité, infrastructure, présence en ligne. Score et priorités recommandées.',
      'Répondez à huit questions : votre profil et les priorités recommandées s\'affichent aussitôt.', 'gauge',
      `<section class="s"><div class="w sim" data-outil="maturite"><form class="sim-f">${q}</form>${resultat([['score', 'Score global'], ['niveau', 'Niveau'], ['priorite', 'Axe prioritaire']], '<div class="chart" data-chart="radar" role="img" aria-label="Profil par axe"></div><div class="reco"></div><ul class="synth"></ul>')}</div></section>`,
      [['Ce diagnostic remplace-t-il un audit ?', 'Non. Il donne une première image à partir de vos réponses. Un audit sur site permet ensuite d\'établir un plan d\'action précis.'], ['Mes réponses sont-elles enregistrées ?', 'Non. Le calcul se fait dans votre navigateur ; rien n\'est envoyé sauf si vous transmettez la synthèse.']]);
  }

  // ----- Configurateur de devis -----
  {
    const chemin = '/entreprises/configurateur/';
    const items = [['Espace entreprises', '/entreprises/'], ['Configurateur de devis', chemin]];
    const cartes = FAMILLES.map((f) => `<div class="cfg-fam" data-fam="${f.slug}"><h3>${ic(f.icone)} ${esc(f.titre)}</h3><div class="cfg-g">${SERVICES.filter((s) => s.famille === f.slug).map((s) => `<label class="cfg-c" data-svc="${s.slug}"><input type="checkbox" name="cfg_svc" value="${esc(s.titre)}" data-slug="${s.slug}"><span class="cfg-i">${ic(s.icone)}</span><span class="cfg-t"><b>${esc(s.titre)}</b><small>${esc(s.court)}</small></span><span class="cfg-k">${ic('check')}</span></label>`).join('')}</div></div>`).join('');
    const etapes = ['Prestations', 'Configuration', 'Lieu et calendrier', 'Coordonnées', 'Récapitulatif'];
    P({ chemin, titre: 'Configurateur de devis en ligne', desc: 'Configurez votre demande de devis auprès de Groupe 7M Services : choix des prestations, quantités, durée, lieu, calendrier et récapitulatif avant envoi.', actif: '/entreprises/', ld: [filLd(items)],
      corps: banniere({ items, surtitre: 'Outils en ligne', titre: 'Configurateur de devis', intro: 'Cinq étapes guidées pour une demande complète, avec un récapitulatif à vérifier avant l\'envoi.', motif: 'sliders' }) +
        `<section class="s"><div class="w"><div class="cfg" data-cfg>
<ol class="stepper" aria-label="Étapes">${etapes.map((e, i) => `<li data-i="${i}"${i === 0 ? ' aria-current="step"' : ''}><span>${i + 1}</span><b>${esc(e)}</b></li>`).join('')}</ol>
<div class="prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="20" aria-label="Progression"><i></i></div>
<form class="form cfg-form" data-form="devis" action="/api/demandes" method="post" enctype="multipart/form-data" novalidate>
<input type="hidden" name="type" value="devis"><input type="hidden" name="t0" value=""><input type="hidden" name="service" value=""><input type="hidden" name="message" value="">
<div class="hp" aria-hidden="true"><label>Ne pas remplir<input type="text" name="site_web" tabindex="-1" autocomplete="off"></label></div>
<div class="etape" data-e="0"><h2 class="h3">Quelles prestations vous intéressent ?</h2><p class="muted">Sélectionnez une ou plusieurs prestations.</p><div class="cfg-q"><input type="search" placeholder="Filtrer les prestations…" aria-label="Filtrer les prestations" data-cfgq></div>${cartes}<p class="err" data-err="0"></p></div>
<div class="etape" data-e="1" hidden><h2 class="h3">Précisez chaque besoin</h2><div data-cfgconf></div></div>
<div class="etape" data-e="2" hidden><h2 class="h3">Où et quand ?</h2>${seg('lieu', 'Lieu d\'intervention', [['Onshore', 'Onshore'], ['Offshore', 'Offshore'], ['Onshore et offshore', 'Les deux'], ['Bureaux ou autre', 'Bureaux ou autre']])}<div class="two"><div class="ctl"><label for="cfg-site">Site ou ville</label><input id="cfg-site" name="site" maxlength="160" placeholder="Exemple : base de Pointe-Noire"></div><div class="ctl"><label for="cfg-date">Date de démarrage souhaitée</label><input id="cfg-date" type="date" name="date_debut"></div></div>${seg('cfg_urg', 'Urgence', [['Normale', 'Normale'], ['Prioritaire', 'Prioritaire'], ['Urgente', 'Urgente (sous 72 h)']])}<div class="ctl"><label for="cfg-notes">Contraintes particulières</label><textarea id="cfg-notes" name="cfg_notes" rows="3" maxlength="1500" placeholder="Exigences HSE, accès au site, horaires…"></textarea></div></div>
<div class="etape" data-e="3" hidden><h2 class="h3">Vos coordonnées</h2><div class="fr two"><div class="f"><label for="cfg-soc">Entreprise <span class="req">*</span></label><input id="cfg-soc" name="societe" required maxlength="120" autocomplete="organization"><small class="err"></small></div><div class="f"><label for="cfg-nom">Nom et prénom <span class="req">*</span></label><input id="cfg-nom" name="nom" required maxlength="120" autocomplete="name"><small class="err"></small></div></div><div class="fr two"><div class="f"><label for="cfg-fn">Fonction</label><input id="cfg-fn" name="fonction" maxlength="120"><small class="err"></small></div><div class="f"><label for="cfg-tel">Téléphone <span class="req">*</span></label><input id="cfg-tel" name="tel" type="tel" inputmode="tel" required maxlength="40" autocomplete="tel"><small class="err"></small></div></div><div class="fr"><div class="f"><label for="cfg-mail">E-mail <span class="req">*</span></label><input id="cfg-mail" name="email" type="email" required maxlength="160" autocomplete="email"><small class="err"></small></div></div>
<div class="fr"><div class="f"><label for="cfg-fic">Documents à joindre (facultatif)</label><label class="drop" for="cfg-fic">${ic('file')}<span><b>Choisir des fichiers</b> ou les déposer ici</span><input type="file" id="cfg-fic" name="fichiers" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png"></label><ul class="fl" data-for="cfg-fic"></ul><small class="aide">PDF, Word, Excel, JPG ou PNG, 5 Mo maximum par fichier, 3 fichiers au plus.</small><small class="err"></small></div></div></div>
<div class="etape" data-e="4" hidden><h2 class="h3">Vérifiez votre demande</h2><div class="recap" data-recap></div>
<label class="consent"><input type="checkbox" name="consentement" value="1" required><span>J'accepte que Groupe 7M Services utilise ces informations pour traiter ma demande et me recontacter. <a href="/confidentialite/">En savoir plus</a></span></label><p class="ferr" role="alert"></p><button class="btn b1 lg" type="submit">Envoyer ma demande de devis ${ic('arrow')}</button></div>
<div class="cfg-nav"><button type="button" class="btn b2d" data-nav="-1" hidden>Retour</button><button type="button" class="btn b1" data-nav="1">Continuer ${ic('arrow')}</button></div>
</form>
<div class="ok" hidden tabindex="-1"><div class="ok-i">${ic('check')}</div><h3>Votre demande est enregistrée</h3><p>Votre numéro de référence : <b class="ok-ref"></b></p><p class="ok-t">Conservez ce numéro : il vous permet de suivre votre demande sur la page <a href="/entreprises/suivi/">Suivi</a>, avec l'adresse e-mail ou le téléphone indiqué.</p><div class="ok-b"><button type="button" class="btn b2d ok-copy">Copier la référence</button><a class="btn b1" href="/entreprises/simulateurs/">Voir les simulateurs</a></div></div>
</div></div></section>` });
  }

  // ----- Comparateur de prestations -----
  {
    const chemin = '/services/comparateur/';
    const items = [['Nos services', '/services/'], ['Comparateur de prestations', chemin]];
    const opts = FAMILLES.map((f) => `<optgroup label="${esc(f.titre)}" data-fam="${f.slug}">${SERVICES.filter((s) => s.famille === f.slug).map((s) => `<option value="${s.slug}" data-svc="${s.slug}">${esc(s.titre)}</option>`).join('')}</optgroup>`).join('');
    const fiches = SERVICES.map((s) => `<template data-svc="${s.slug}" data-fiche="${s.slug}" data-titre="${esc(s.titre)}" data-url="${svcUrl(s)}" data-icone="${s.icone}" data-famille="${esc(FAMILLES.find((f) => f.slug === s.famille).titre)}"><p data-r="court">${esc(s.court)}</p><ul data-r="inclus">${s.inclus.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><ul data-r="modalites">${s.modalites.map(([a, b]) => `<li><b>${esc(a)}</b> ${esc(b)}</li>`).join('')}</ul><ul data-r="secteurs">${s.secteurs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><ul data-r="avantages">${s.avantages.map(([a, b]) => `<li><b>${esc(a)}</b> ${esc(b)}</li>`).join('')}</ul><ul data-r="objectifs">${s.objectifs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></template>`).join('');
    P({ chemin, titre: 'Comparateur de prestations', desc: 'Comparez jusqu\'à trois prestations de Groupe 7M Services côte à côte : description, prestations incluses, modalités, secteurs et avantages.', actif: '/services/', ld: [filLd(items)],
      corps: banniere({ items, surtitre: 'Outils en ligne', titre: 'Comparateur de prestations', intro: 'Choisissez jusqu\'à trois prestations pour les comparer ligne par ligne.', motif: 'list' }) +
        `<section class="s"><div class="w cmp" data-cmp><div class="cmp-sel">${[1, 2, 3].map((i) => `<div class="ctl"><label for="cmp${i}">Prestation ${i}</label><select id="cmp${i}" data-cmpsel><option value="">Choisir…</option>${opts}</select></div>`).join('')}</div><div class="cmp-t" data-cmpt><p class="muted center">Sélectionnez au moins deux prestations pour afficher la comparaison.</p></div><div class="cmp-a"><a class="btn b1" href="/entreprises/configurateur/" data-cmpcfg>Demander un devis pour ces prestations ${ic('arrow')}</a></div>${fiches}</div></section>` });
  }
}
