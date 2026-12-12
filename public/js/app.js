// G7M ERP : connexion, coque de l'application (menu par département, barre du haut) et navigation.
import { $, $$, esc, ic, api, toast, formulaire, surErreurs, fermerFenetre } from './ui.js';
import { ctx, a, saisie, lecteur, aller, routeActuelle } from './contexte.js';
import { vueTableau, vueJournal, vueGrandLivre, vueBalance, vuePlan } from './compta.js';
import { vueBrouillard, vuePieces, vueDetail, vueAvances, formCreation, CREATIONS } from './caisse.js';
import { vueUtilisateurs, vueParametres, vueAudit, vueCompte } from './admin.js';

// Départements de l'entreprise. Seule la Comptabilité est en service ; les autres arrivent module par module.
const DEPARTEMENTS = [
  { cle: 'compta', nom: 'Comptabilité et finances', icone: 'compta', actif: true },
  { cle: 'administration', nom: 'Administration', icone: 'admin' },
  { cle: 'rh', nom: 'Ressources humaines', icone: 'rh' },
  { cle: 'secretariat', nom: 'Secrétariat de direction', icone: 'secretariat' },
  { cle: 'commercial', nom: 'Commercial', icone: 'commercial' },
  { cle: 'achats', nom: 'Achats et fournisseurs', icone: 'achats' },
  { cle: 'operations', nom: 'Opérations et exploitation', icone: 'operations' },
  { cle: 'ged', nom: 'Gestion documentaire', icone: 'documents' },
  { cle: 'direction', nom: 'Direction générale', icone: 'direction' },
];

// Sous-menu de la Comptabilité.
const MENU_COMPTA = [
  { titre: null, liens: [['/compta/tableau', 'Tableau de bord', 'tableau']] },
  { titre: 'Caisse', liens: [['/compta/brouillard', 'Brouillard de caisse'], ['/compta/pieces', 'Pièces de caisse'], ['/compta/avances', 'Avances au personnel']] },
  { titre: 'Comptabilité générale', liens: [['/compta/journal', 'Journal des écritures'], ['/compta/grand-livre', 'Grand livre'], ['/compta/balance', 'Balance générale'], ['/compta/plan', 'Plan comptable']] },
];

const ROUTES = [
  [/^\/compta\/tableau$/, vueTableau, lecteur, 'Tableau de bord'],
  [/^\/compta\/brouillard$/, vueBrouillard, lecteur, 'Brouillard de caisse'],
  [/^\/compta\/pieces$/, vuePieces, lecteur, 'Pièces de caisse'],
  [/^\/compta\/pieces\/(\d+)$/, vueDetail, lecteur, 'Pièce de caisse'],
  [/^\/compta\/avances$/, vueAvances, lecteur, 'Avances au personnel'],
  [/^\/compta\/journal$/, vueJournal, lecteur, 'Journal des écritures'],
  [/^\/compta\/grand-livre$/, vueGrandLivre, lecteur, 'Grand livre'],
  [/^\/compta\/balance$/, vueBalance, lecteur, 'Balance générale'],
  [/^\/compta\/plan$/, vuePlan, lecteur, 'Plan comptable'],
  [/^\/reglages\/utilisateurs$/, vueUtilisateurs, () => a('admin'), 'Utilisateurs'],
  [/^\/reglages\/parametres$/, vueParametres, () => a('admin'), 'Paramètres'],
  [/^\/reglages\/audit$/, vueAudit, () => a('admin') || a('valider'), "Journal d'audit"],
  [/^\/compte$/, vueCompte, () => true, 'Mon compte'],
  [/^\/module\/([a-z]+)$/, vueModule, () => true, 'Module'],
];

surErreurs({ nonConnecte: () => { ctx.moi = null; ecranConnexion(); }, changer: () => ecranChangement() });

// ---------- Connexion ----------
const marque = (titre, sous) => `<div class="marque"><div class="logo">G7M</div><div><b>${esc(titre)}</b><small>${esc(sous)}</small></div></div>`;
function ecranConnexion() {
  document.title = 'Connexion · G7M ERP';
  $('#app').innerHTML = `<div class="connexion"><div class="cx-cote"><div>${marque('G7M ERP', 'Groupe 7M Services')}<h1>La gestion de l'entreprise, au même endroit.</h1><p>Comptabilité, caisse et validations de la Direction, avec des documents vérifiables par QR code.</p></div><small>Pointe-Noire, République du Congo</small></div>
    <form class="cx-form" autocomplete="on"><h2>Connexion</h2><p class="sous">Entrez vos identifiants personnels.</p>
      <label for="email">Adresse email</label><input id="email" name="email" type="email" autocomplete="username" required>
      <label for="mdp">Mot de passe</label><input id="mdp" name="password" type="password" autocomplete="current-password" required>
      <p class="err" role="alert"></p><button class="btn primaire large" type="submit">Se connecter</button>
      <p class="aide">Vous avez reçu un document G7M ? <a href="/verifier">Vérifier son authenticité</a></p></form></div>`;
  formulaire($('.cx-form'), async (fd) => {
    const r = await api('/api/connexion', { method: 'POST', body: { email: fd.get('email'), password: fd.get('password') } });
    if (r.doit_changer) return ecranChangement();
    demarrer();
  });
  $('#email').focus();
}

function ecranChangement() {
  $('#app').innerHTML = `<div class="connexion seul"><form class="cx-form">${marque('Choisissez votre mot de passe', 'Le mot de passe provisoire doit être remplacé')}
      <label for="a">Mot de passe provisoire (ou actuel)</label><input id="a" name="ancien" type="password" autocomplete="current-password" required>
      <label for="n">Nouveau mot de passe</label><input id="n" name="nouveau" type="password" autocomplete="new-password" minlength="10" required>
      <p class="aide">Au moins 10 caractères, avec des lettres et des chiffres. Il sert aussi à confirmer vos signatures : ne le communiquez à personne.</p>
      <label for="n2">Confirmez le nouveau mot de passe</label><input id="n2" name="n2" type="password" autocomplete="new-password" required>
      <p class="err" role="alert"></p><button class="btn primaire large" type="submit">Enregistrer</button></form></div>`;
  formulaire($('.cx-form'), async (fd) => {
    if (fd.get('nouveau') !== fd.get('n2')) throw new Error('Les deux mots de passe ne sont pas identiques');
    await api('/api/moi/mot-de-passe', { method: 'POST', body: { ancien: fd.get('ancien'), nouveau: fd.get('nouveau') } });
    toast('Mot de passe enregistré');
    demarrer();
  });
}

// ---------- Coque ----------
async function demarrer() {
  try { const r = await api('/api/moi'); ctx.cfg = r.config; ctx.moi = r; }
  catch (e) { if (e.status !== 401) $('#app').innerHTML = `<p class="chargement">${esc(e.message)}</p>`; return; }
  if (ctx.moi.doit_changer) return ecranChangement();
  coque();
  afficher();
}

let toutFermer = () => {};
document.addEventListener('click', (e) => { if (!e.target.closest('.menu')) toutFermer(); else if (e.target.closest('a,button[role=menuitem],[data-lien-notif]')) toutFermer(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') toutFermer(); });

const initiales = (n) => String(n || '?').split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase();

function coque() {
  const m = ctx.moi;
  const reglages = [['/reglages/utilisateurs', 'Utilisateurs', a('admin')], ['/reglages/parametres', 'Paramètres', a('admin')], ['/reglages/audit', "Journal d'audit", a('admin') || a('valider')]].filter((x) => x[2]);
  $('#app').innerHTML = `<div class="coque">
    <aside class="lat" id="nav" aria-label="Menu principal">
      <div class="lat-tete">${marque('G7M ERP', 'Groupe 7M Services')}<button class="btn-ic lat-fermer" id="navfermer" aria-label="Fermer le menu">${ic('fermer')}</button></div>
      <nav class="lat-defile">
        <div class="grp">Départements</div>
        ${DEPARTEMENTS.map((d) => d.actif ? `<div class="dep ouvert" data-dep="${d.cle}"><button class="dep-tete" aria-expanded="true">${ic(d.icone)}<span>${esc(d.nom)}</span>${ic('fleche', 'chevron')}</button>
          <div class="dep-sous">${lecteur() ? MENU_COMPTA.map((g) => `${g.titre ? `<div class="sous-grp">${esc(g.titre)}</div>` : ''}${g.liens.map(([h, t]) => `<a href="#${h}" data-lien="${h}">${esc(t)}<span class="pastille" data-pastille="${h}" hidden></span></a>`).join('')}`).join('') : '<p class="lat-note">Vous n’avez pas encore accès à ce module.</p>'}</div></div>`
          : `<a class="dep-tete inactif" href="#/module/${d.cle}" data-lien="/module/${d.cle}">${ic(d.icone)}<span>${esc(d.nom)}</span><small class="bientot">Bientôt</small></a>`).join('')}
        ${reglages.length ? `<div class="grp">Réglages</div>${reglages.map(([h, t]) => `<a class="dep-tete simple" href="#${h}" data-lien="${h}">${ic(h.includes('audit') ? 'horloge' : h.includes('util') ? 'utilisateur' : 'reglages')}<span>${esc(t)}</span></a>`).join('')}` : ''}
      </nav>
      <a class="lat-verif" href="/verifier" target="_blank" rel="noopener">${ic('verifier')}<span>Vérifier un document</span></a>
    </aside>
    <div class="voile" id="voile"></div>
    <div class="zone-principale">
      <header class="haut">
        <button class="btn-ic burger" id="burger" aria-label="Ouvrir le menu">${ic('menu')}</button>
        <div class="fil" id="fil"></div>
        <div class="haut-actions">
          ${saisie() ? `<div class="deroul"><button class="btn primaire" id="bnouveau" aria-haspopup="menu" aria-expanded="false">${ic('plus')}<span>Nouveau</span></button>
            <div class="menu" id="mnouveau" role="menu" hidden>${CREATIONS.map(([k, t, s]) => `<button role="menuitem" data-creer="${k}"><b>${esc(t)}</b><small>${esc(s)}</small></button>`).join('')}</div></div>` : ''}
          <div class="deroul"><button class="btn-ic cloche" id="bcloche" aria-label="Notifications" aria-haspopup="true" aria-expanded="false">${ic('cloche')}<span class="compteur" id="ncloche" hidden></span></button>
            <div class="menu large" id="mcloche" hidden><div class="menu-titre">Notifications</div><div id="lcloche"><p class="menu-vide">Chargement…</p></div></div></div>
          <div class="deroul"><button class="avatar" id="bmoi" aria-label="Mon compte" aria-haspopup="menu" aria-expanded="false">${esc(initiales(m.nom))}</button>
            <div class="menu" id="mmoi" role="menu" hidden><div class="menu-titre"><b>${esc(m.nom)}</b><small>${esc(m.fonction || m.departement || m.email)}</small></div>
              <a role="menuitem" href="#/compte">${ic('utilisateur')} Mon compte</a><a role="menuitem" href="/verifier" target="_blank" rel="noopener">${ic('verifier')} Vérifier un document</a>
              <button role="menuitem" id="deco">${ic('sortie')} Se déconnecter</button></div></div>
        </div>
      </header>
      <main id="vue" tabindex="-1"></main>
    </div></div>`;

  const nav = $('#nav');
  const fermerNav = () => { nav.classList.remove('ouvert'); $('#voile').classList.remove('on'); };
  $('#burger').onclick = () => { nav.classList.add('ouvert'); $('#voile').classList.add('on'); };
  $('#navfermer').onclick = fermerNav; $('#voile').onclick = fermerNav;
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) fermerNav(); });
  $$('.dep-tete[aria-expanded]').forEach((b) => (b.onclick = () => { const d = b.parentElement; d.classList.toggle('ouvert'); b.setAttribute('aria-expanded', d.classList.contains('ouvert')); }));

  // Menus déroulants de la barre du haut.
  const menus = [['#bnouveau', '#mnouveau'], ['#bcloche', '#mcloche'], ['#bmoi', '#mmoi']].filter(([b]) => $(b));
  toutFermer = () => menus.forEach(([b, mm]) => { if ($(mm)) { $(mm).hidden = true; $(b).setAttribute('aria-expanded', 'false'); } });
  for (const [b, mm] of menus) {
    $(b).onclick = (e) => { e.stopPropagation(); const ouvert = !$(mm).hidden; toutFermer(); if (!ouvert) { $(mm).hidden = false; $(b).setAttribute('aria-expanded', 'true'); if (b === '#bcloche') notifications(); } };
  }
  $$('[data-creer]', $('#mnouveau') || document.createElement('div')).forEach((b) => (b.onclick = () => formCreation(b.dataset.creer)));
  $('#deco').onclick = async () => { await api('/api/deconnexion', { method: 'POST' }).catch(() => {}); ctx.moi = null; ecranConnexion(); };
}

// Pastilles du menu et cloche : tirées du tableau de bord (chiffres réels).
async function notifications() {
  if (!lecteur()) { $('#lcloche').innerHTML = '<p class="menu-vide">Aucune notification.</p>'; return; }
  try {
    const t = await api('/api/tableau');
    const cpt = $('#ncloche'); cpt.hidden = !t.alertes.length; cpt.textContent = t.alertes.length;
    $('#lcloche').innerHTML = t.alertes.length
      ? t.alertes.map((x) => `<a href="#/compta/${x.lien === 'documents' ? 'pieces' : x.lien}" class="notif n-${x.niveau}" data-lien-notif>${ic(x.niveau === 'attention' ? 'alerte' : 'info')}<span>${esc(x.texte)}</span></a>`).join('')
      : '<p class="menu-vide">Rien à signaler. Tout est à jour.</p>';
    const p = $('[data-pastille="/compta/pieces"]');
    const v = t.a_valider || (saisie() ? t.a_executer : 0);
    if (p) { p.hidden = !v; p.textContent = v; p.title = t.a_valider ? 'À valider par vous' : 'À payer ou à déposer'; }
  } catch { $('#lcloche').innerHTML = '<p class="menu-vide">Notifications indisponibles.</p>'; }
}

async function afficher() {
  if (!ctx.moi) return;
  if (!$('#vue')) coque();
  fermerFenetre();
  const { chemin, q } = routeActuelle();
  let trouve = ROUTES.find(([re]) => re.test(chemin));
  if (!trouve || !trouve[2]()) {
    const def = lecteur() ? '/compta/tableau' : a('admin') ? '/reglages/utilisateurs' : '/compte';
    if (chemin !== def) return aller(def);
    trouve = ROUTES.find(([re]) => re.test(def));
  }
  const [re, rendu, , titre] = trouve;
  const args = chemin.match(re).slice(1);
  // Menu : lien actif (la fiche d'une pièce garde « Pièces de caisse » en surbrillance).
  $$('[data-lien]').forEach((l) => l.classList.toggle('actif', chemin === l.dataset.lien || chemin.startsWith(l.dataset.lien + '/')));
  const dep = chemin.startsWith('/compta') ? 'Comptabilité et finances' : chemin.startsWith('/reglages') ? 'Réglages' : chemin.startsWith('/module') ? 'Départements' : 'Mon espace';
  $('#fil').innerHTML = `<span>${esc(dep)}</span>${ic('fleche')}<b>${esc(titre)}</b>`;
  document.title = `${titre} · G7M ERP`;
  const zone = $('#vue');
  zone.classList.remove('entre'); void zone.offsetWidth; zone.classList.add('entre');
  zone.innerHTML = '<div class="squelette"><div></div><div></div><div></div></div>';
  try { await rendu(zone, { args, q }); } catch (e) { if (e.status !== 401) zone.innerHTML = `<div class="bandeau rouge">${ic('alerte')}<span>${esc(e.message)}</span></div>`; }
  zone.scrollTop = 0; window.scrollTo(0, 0);
  notifications();
}
window.addEventListener('hashchange', afficher);
window.addEventListener('g7m:rafraichir', () => afficher());

// ---------- Départements en préparation ----------
async function vueModule(z, { args }) {
  const d = DEPARTEMENTS.find((x) => x.cle === args[0]);
  if (!d || d.actif) return aller('/compta/tableau');
  z.innerHTML = `<div class="prep">${ic(d.icone, 'prep-ic')}<span class="badge b-prep">Module en préparation</span><h1>${esc(d.nom)}</h1>
    <p>Ce département rejoindra G7M ERP dans une prochaine étape. Le module <b>Comptabilité et finances</b> est le premier en service : les autres seront ajoutés un par un, avec les mêmes accès et le même circuit de validation.</p>
    ${lecteur() ? `<a class="btn primaire" href="#/compta/tableau">Aller à la Comptabilité</a>` : ''}</div>`;
}

demarrer();
