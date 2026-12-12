// Réglages : utilisateurs, paramètres de caisse, journal d'audit, compte personnel.
import { $, $$, esc, ic, api, toast, hfr, badge, tableau, entete, fenetre, fermerFenetre, formulaire, confirmerPuis, entierChamp, fcfa } from './ui.js';
import { ctx } from './contexte.js';
import { oublierParams } from './caisse.js';

const rafraichir = () => window.dispatchEvent(new Event('g7m:rafraichir'));
const champ = (id, lib, attrs = '', aide = '') => `<div><label for="${id}">${lib}</label><input id="${id}" name="${id}" ${attrs}>${aide ? `<p class="aide">${aide}</p>` : ''}</div>`;
const NOMS_DROITS_COURTS = { admin: 'Administrateur', valider: 'Direction', coordination: 'Coordination', 'compta.saisie': 'Comptable', 'compta.lecture': 'Consultation', 'caisse.saisie': 'Comptable', 'caisse.lecture': 'Consultation' };

// ---------- Utilisateurs ----------
export async function vueUtilisateurs(z) {
  const l = await api('/api/utilisateurs');
  z.innerHTML = `${entete('Utilisateurs', "Chaque personne a son propre accès. Les droits décident de ce qu'elle voit et fait. La Direction valide avec son mot de passe, et sa signature scannée est apposée sur les pièces.", `<button class="btn primaire" id="nouv">${ic('plus')}Ajouter un utilisateur</button>`)}<div class="carte" id="tu"></div>`;
  $('#nouv').onclick = () => formUtilisateur();
  tableau($('#tu'), {
    lignes: l, clic: (u) => formUtilisateur(u),
    filtres: [{ cle: 'etat', titre: 'État', options: [['', 'Tous'], ['actif', 'Actifs'], ['inactif', 'Désactivés']], test: (u, v) => (v === 'actif') === u.actif }],
    colonnes: [
      { titre: 'Nom', cle: 'nom', rendu: (u) => `<span class="ident"><span class="avatar petit">${esc(u.nom.split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase())}</span><span><b>${esc(u.nom)}</b><small class="bloc">${esc(u.fonction)}</small></span></span>` },
      { titre: 'Email', cle: 'email' }, { titre: 'Département', cle: 'departement' },
      { titre: 'Droits', texte: (u) => u.droits.join(' '), rendu: (u) => u.droits.map((d) => `<span class="puce">${esc(NOMS_DROITS_COURTS[d] || d)}</span>`).join(' ') },
      { titre: 'Signature', tri: (u) => u.a_signature, rendu: (u) => (u.a_signature ? badge('valide', 'Enregistrée') : u.droits.includes('valider') ? badge('rejete', 'Manquante') : '<small>—</small>') },
      { titre: 'État', tri: (u) => u.actif, rendu: (u) => (u.actif ? (u.doit_changer ? badge('en_attente', 'Mot de passe provisoire') : badge('valide', 'Actif')) : badge('annule', 'Désactivé')) },
    ],
  });
}

function formUtilisateur(u) {
  const c = fenetre(u ? u.nom : 'Nouvel utilisateur', `<form class="pile" id="fu">
    <div class="grille">${champ('nom', 'Nom et prénom', `required maxlength="150" value="${esc(u?.nom || '')}"`)}${champ('email', 'Email (identifiant)', `type="email" required ${u ? 'disabled' : ''} value="${esc(u?.email || '')}"`)}
    ${champ('fonction', 'Fonction', `maxlength="100" value="${esc(u?.fonction || '')}"`, 'Ex. : Directeur Général, Comptable')}
    <div><label for="departement">Département</label><select id="departement" name="departement">${ctx.cfg.DEPARTEMENTS.map((d) => `<option ${u?.departement === d ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select></div></div>
    <fieldset><legend>Droits</legend><div class="cases">${Object.entries(ctx.cfg.DROITS).map(([k, v]) => `<label class="case"><input type="checkbox" name="droits" value="${k}" ${u?.droits.includes(k) ? 'checked' : ''}><span>${esc(v)}</span></label>`).join('')}</div></fieldset>
    ${u ? `<label class="case"><input type="checkbox" name="actif" ${u.actif ? 'checked' : ''}><span>Compte actif</span></label>` : ''}
    <p class="err" role="alert"></p><div class="actions"><button class="btn" type="button" data-fermer>Annuler</button><button class="btn primaire" type="submit">Enregistrer</button></div></form>
    ${u ? `<div class="separ"></div><h3>Signature scannée</h3><div id="zsig"></div><div class="separ"></div><h3>Mot de passe</h3><p class="aide">Génère un nouveau mot de passe provisoire et déconnecte la personne.</p><button class="btn danger-l" id="breset">Réinitialiser le mot de passe</button><div id="zmdp"></div>` : ''}`, { large: true });
  formulaire($('#fu', c), async (fd) => {
    const body = { nom: fd.get('nom'), fonction: fd.get('fonction'), departement: fd.get('departement'), droits: fd.getAll('droits') };
    if (u) { body.actif = !!fd.get('actif'); await api(`/api/utilisateurs/${u.id}`, { method: 'PUT', body }); toast('Utilisateur mis à jour'); fermerFenetre(c); rafraichir(); return; }
    body.email = fd.get('email');
    const r = await api('/api/utilisateurs', { method: 'POST', body });
    fermerFenetre(c);
    fenetre('Compte créé', `<p>Transmettez ce mot de passe provisoire à ${esc(body.nom)} en main propre ou par téléphone. Il ne sera plus affiché. La personne devra le changer à sa première connexion.</p><p class="mdp">${esc(r.mot_de_passe_provisoire)}</p><p>Identifiant : <b>${esc(body.email)}</b></p><div class="actions"><button class="btn primaire" data-fermer>J'ai noté le mot de passe</button></div>`);
    rafraichir();
  });
  if (u) {
    zoneSignature($('#zsig', c), u.id, u.a_signature);
    $('#breset', c).onclick = () => confirmerPuis({ titre: `Réinitialiser le mot de passe de ${u.nom}`, texte: 'La personne sera déconnectée et devra choisir un nouveau mot de passe.', motDePasse: true, danger: true, bouton: 'Réinitialiser' },
      async (v) => { const r = await api(`/api/utilisateurs/${u.id}/reinitialiser`, { method: 'POST', body: v }); $('#zmdp', c).innerHTML = `<p>Nouveau mot de passe provisoire (affiché une seule fois) :</p><p class="mdp">${esc(r.mot_de_passe_provisoire)}</p>`; });
  }
}

function zoneSignature(z, id, existe) {
  z.innerHTML = `<form class="pile"><p class="aide">${existe ? 'Une signature est enregistrée. Vous pouvez la remplacer.' : 'Aucune signature enregistrée : la personne ne pourra pas valider de pièce.'} Image PNG ou JPEG, fond blanc ou transparent, 300 Ko au maximum.</p>
    <label class="depot"><input type="file" accept="image/png,image/jpeg" required><span>${ic('export')} Choisir l’image de la signature</span></label><img class="sigprev" alt="Aperçu de la signature" hidden>
    <div><label for="pws${id}">Votre mot de passe, pour confirmer</label><input id="pws${id}" name="password" type="password" autocomplete="current-password" required></div>
    <p class="err" role="alert"></p><div class="actions"><button class="btn secondaire" type="submit">Enregistrer la signature</button></div></form>`;
  let donnee = null;
  $('input[type=file]', z).onchange = (e) => {
    const f = e.target.files[0]; if (!f) return;
    if (f.size > 300 * 1024) { $('.err', z).textContent = 'Image trop lourde (300 Ko au maximum)'; return; }
    const r = new FileReader(); r.onload = () => { donnee = r.result; const p = $('.sigprev', z); p.src = donnee; p.hidden = false; $('.depot span', z).textContent = f.name; }; r.readAsDataURL(f);
  };
  formulaire(z, async (fd) => {
    if (!donnee) throw new Error('Choisissez une image');
    await api(`/api/utilisateurs/${id}/signature`, { method: 'POST', body: { image: donnee, password: fd.get('password') } });
    toast('Signature enregistrée'); zoneSignature(z, id, true);
    if (id === ctx.moi.id) ctx.moi.a_signature = true;
  });
}

// ---------- Paramètres ----------
export async function vueParametres(z) {
  const p = await api('/api/parametres');
  z.innerHTML = `${entete('Paramètres de la caisse', "Règles de la note de service sur la caisse. Le solde d'ouverture ne peut être saisi qu'avant le premier mouvement.")}
    <form class="carte pile" id="fp" style="max-width:820px"><h2>Ouverture</h2><div class="grille">${champ('solde_ouverture', "Solde d'ouverture (FCFA)", `inputmode="numeric" value="${p.solde_ouverture}"`)}${champ('date_ouverture', "Date d'ouverture", `type="date" value="${esc(p.date_ouverture)}"`)}</div>
    <h2>Règles de caisse</h2><div class="grille">${champ('seuil_double_signature', 'Seuil des deux signatures (FCFA)', `inputmode="numeric" value="${p.seuil_double_signature}"`, 'À partir de ce montant, deux membres différents de la Direction valident.')}${champ('plafond_depense_especes', 'Dépense maximale en espèces (FCFA)', `inputmode="numeric" value="${p.plafond_depense_especes}"`)}${champ('plafond_encaisse', 'Encaisse maximale en fin de journée (FCFA)', `inputmode="numeric" value="${p.plafond_encaisse}"`)}</div>
    <p class="err" role="alert"></p><div class="actions"><button class="btn primaire" type="submit">Enregistrer</button></div></form>`;
  const f = $('#fp');
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(f);
    const body = {};
    for (const k of ['seuil_double_signature', 'plafond_depense_especes', 'plafond_encaisse']) body[k] = entierChamp(fd.get(k));
    if (entierChamp(fd.get('solde_ouverture')) !== p.solde_ouverture || fd.get('date_ouverture') !== p.date_ouverture) { body.solde_ouverture = entierChamp(fd.get('solde_ouverture')); body.date_ouverture = fd.get('date_ouverture'); }
    const changes = Object.entries(body).filter(([k, v]) => v !== p[k]);
    if (!changes.length) { toast('Aucune modification', 'info'); return; }
    confirmerPuis({ titre: 'Modifier les règles de caisse', texte: `Ces règles s'appliquent immédiatement à toutes les nouvelles pièces :<br>${changes.map(([k, v]) => `· ${esc(k.replace(/_/g, ' '))} : <b>${k === 'date_ouverture' ? esc(v) : fcfa(v)}</b>`).join('<br>')}`, bouton: 'Enregistrer' },
      async () => { await api('/api/parametres', { method: 'PUT', body }); oublierParams(); toast('Paramètres enregistrés'); rafraichir(); });
  });
}

// ---------- Journal d'audit ----------
export async function vueAudit(z) {
  const l = await api('/api/journal');
  const actions = [...new Set(l.map((j) => j.action))].sort();
  z.innerHTML = `${entete("Journal d'audit", 'Les 300 dernières actions : connexions, créations, validations, annulations, exports. Ce journal ne peut pas être modifié.')}<div class="carte" id="ta"></div>`;
  tableau($('#ta'), {
    lignes: l, vide: 'Aucune action enregistrée.',
    filtres: [{ cle: 'action', titre: 'Action', options: [['', 'Toutes'], ...actions.map((x) => [x, x.replace(/_/g, ' ')])], test: (j, v) => j.action === v }],
    colonnes: [
      { titre: 'Date', cle: 'at', rendu: (j) => hfr(j.at) }, { titre: 'Personne', cle: 'nom', rendu: (j) => esc(j.nom || '—') },
      { titre: 'Action', cle: 'action', rendu: (j) => `<span class="puce">${esc(j.action.replace(/_/g, ' '))}</span>` },
      { titre: 'Objet', cle: 'cible' }, { titre: 'Détail', cle: 'detail', rendu: (j) => `<small>${esc(j.detail || '')}</small>` }, { titre: 'Adresse IP', cle: 'ip', rendu: (j) => `<small>${esc(j.ip || '')}</small>` },
    ],
  });
}

// ---------- Mon compte ----------
export async function vueCompte(z) {
  const m = ctx.moi;
  z.innerHTML = `${entete('Mon compte', `${esc(m.nom)} · ${esc(m.email)}`)}
    <div class="grille-2"><form class="carte pile" id="fmdp"><h2>Changer mon mot de passe</h2>
      <div><label for="ma">Mot de passe actuel</label><input id="ma" name="ancien" type="password" autocomplete="current-password" required></div>
      <div><label for="mn">Nouveau mot de passe</label><input id="mn" name="nouveau" type="password" autocomplete="new-password" minlength="10" required><p class="aide">Au moins 10 caractères, avec des lettres et des chiffres.</p></div>
      <p class="err" role="alert"></p><div class="actions"><button class="btn primaire" type="submit">Enregistrer</button></div></form>
      <div class="carte"><h2>Ma signature scannée</h2><div id="zsig"></div></div></div>`;
  formulaire($('#fmdp'), async (fd, f) => { await api('/api/moi/mot-de-passe', { method: 'POST', body: { ancien: fd.get('ancien'), nouveau: fd.get('nouveau') } }); toast('Mot de passe changé'); f.reset(); });
  zoneSignature($('#zsig', z), m.id, m.a_signature);
}
