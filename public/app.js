// Plateforme G7M – interface. Premier module : la caisse de la Direction.
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const fcfa = (n) => Math.round(Number(n) || 0).toLocaleString('fr-FR').replace(/[  ]/g, ' ') + ' FCFA';
  const dfr = (s) => (s ? String(s).slice(0, 10).split('-').reverse().join('/') : '');
  const hfr = (iso) => (iso ? new Date(iso).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '');
  const auj = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const STATUTS = { en_attente: 'En attente', valide: 'Validé', execute: 'Exécuté', rejete: 'Rejeté', annule: 'Annulé' };
  const MODES = { especes: 'Espèces', cheque: 'Chèque', virement: 'Virement' };
  const st = (s) => `<span class="st ${esc(s)}">${esc(STATUTS[s] || s)}</span>`;

  let MOI = null, CFG = null;
  const a = (d) => MOI && MOI.droits.includes(d);
  const lecteur = () => ['caisse.lecture', 'caisse.saisie', 'valider', 'admin'].some(a);

  async function api(chemin, { method = 'GET', body } = {}) {
    const r = await fetch(chemin, { method, headers: { 'content-type': 'application/json', 'x-g7m': '1' }, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
    let j = {};
    try { j = await r.json(); } catch { /* vide */ }
    if (!r.ok) {
      if (r.status === 401 && chemin !== '/api/connexion') { MOI = null; ecranConnexion(); }
      if (j.code === 'changer') { ecranChangement(); }
      const e = new Error(j.erreur || `Erreur ${r.status}`); e.status = r.status; throw e;
    }
    return j;
  }

  function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 3000); }

  // Étiquettes des cellules pour l'affichage en cartes sur téléphone.
  new MutationObserver(() => {
    for (const c of document.querySelectorAll('.stack td:not([data-l])')) {
      let i = 0, p = c; while ((p = p.previousElementSibling)) i += p.colSpan;
      const t = c.closest('table'); c.dataset.l = t.tHead?.rows[0]?.cells[i]?.textContent || '';
    }
  }).observe(document, { childList: true, subtree: true });

  // ---------- Modale ----------
  const modale = $('#modale');
  function ouvrir(htmlCorps) {
    $('#modale-corps').innerHTML = `<button class="fermer" aria-label="Fermer" data-fermer>×</button>${htmlCorps}`;
    if (!modale.open) modale.showModal();
    return $('#modale-corps');
  }
  function fermer() { if (modale.open) modale.close(); }
  modale.addEventListener('click', (e) => { if (e.target.closest('[data-fermer]')) fermer(); });

  function formulaire(racine, envoi) {
    const f = $('form', racine);
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const b = $('button[type=submit]', f); const er = $('.err', f);
      if (er) er.textContent = '';
      if (b) b.disabled = true;
      try { await envoi(new FormData(f), f); } catch (x) { if (er) er.textContent = x.message; else toast(x.message); } finally { if (b) b.disabled = false; }
    });
    return f;
  }

  // ---------- Connexion ----------
  function ecranConnexion() {
    $('#app').innerHTML = `<div class="connexion"><form autocomplete="on">
      <div class="marque"><div class="logo">G7M</div><div><b>Plateforme G7M</b><small>Groupe 7M Services</small></div></div>
      <label for="email">Adresse email</label><input id="email" name="email" type="email" autocomplete="username" required>
      <label for="mdp">Mot de passe</label><input id="mdp" name="password" type="password" autocomplete="current-password" required>
      <p class="err"></p><div class="actions"><button class="btn p" type="submit">Se connecter</button></div>
      <p class="aide">Vous avez reçu un document ? <a href="/verifier">Vérifier son authenticité</a></p></form></div>`;
    formulaire($('#app'), async (fd) => {
      const r = await api('/api/connexion', { method: 'POST', body: { email: fd.get('email'), password: fd.get('password') } });
      if (r.doit_changer) return ecranChangement();
      demarrer();
    });
  }

  function ecranChangement() {
    $('#app').innerHTML = `<div class="connexion"><form>
      <div class="marque"><div class="logo">G7M</div><div><b>Choisissez votre mot de passe</b><small>Le mot de passe provisoire doit être remplacé</small></div></div>
      <label for="a">Mot de passe provisoire (ou actuel)</label><input id="a" name="ancien" type="password" autocomplete="current-password" required>
      <label for="n">Nouveau mot de passe</label><input id="n" name="nouveau" type="password" autocomplete="new-password" minlength="10" required>
      <p class="aide">Au moins 10 caractères, avec des lettres et des chiffres. Ne le communiquez à personne : il sert aussi à signer.</p>
      <label for="n2">Confirmez le nouveau mot de passe</label><input id="n2" name="n2" type="password" autocomplete="new-password" required>
      <p class="err"></p><div class="actions"><button class="btn p" type="submit">Enregistrer</button></div></form></div>`;
    formulaire($('#app'), async (fd) => {
      if (fd.get('nouveau') !== fd.get('n2')) throw new Error('Les deux mots de passe ne sont pas identiques');
      await api('/api/moi/mot-de-passe', { method: 'POST', body: { ancien: fd.get('ancien'), nouveau: fd.get('nouveau') } });
      toast('Mot de passe enregistré');
      demarrer();
    });
  }

  // ---------- Coque ----------
  const VUES = {
    tableau: { titre: 'Tableau de bord', groupe: 'Caisse', droit: lecteur, rendu: vueTableau },
    brouillard: { titre: 'Brouillard de caisse', groupe: 'Caisse', droit: lecteur, rendu: vueBrouillard },
    documents: { titre: 'Pièces de caisse', groupe: 'Caisse', droit: lecteur, rendu: vueDocuments },
    avances: { titre: 'Avances au personnel', groupe: 'Caisse', droit: lecteur, rendu: vueAvances },
    utilisateurs: { titre: 'Utilisateurs', groupe: 'Administration', droit: () => a('admin'), rendu: vueUtilisateurs },
    parametres: { titre: 'Paramètres', groupe: 'Administration', droit: () => a('admin'), rendu: vueParametres },
    journal: { titre: "Journal d'audit", groupe: 'Administration', droit: () => a('admin') || a('valider'), rendu: vueJournal },
    compte: { titre: 'Mon compte', groupe: null, droit: () => true, rendu: vueCompte },
  };
  const MODULES_A_VENIR = ['Facturation clients', 'Banque', 'Paie et personnel', 'Fiscalité', 'Courriers'];

  async function demarrer() {
    try { const r = await api('/api/moi'); CFG = r.config; MOI = r; }
    catch (e) { if (e.status !== 401) $('#app').innerHTML = `<p class="chargement">${esc(e.message)}</p>`; return; }
    if (MOI.doit_changer) return ecranChangement();
    afficher();
  }

  async function afficher() {
    if (!MOI) return;
    let vue = (location.hash || '').slice(1);
    if (!VUES[vue] || !VUES[vue].droit()) vue = Object.keys(VUES).find((k) => VUES[k].droit());
    let badge = 0;
    try { if (lecteur()) badge = (await api('/api/tableau')).a_valider; } catch { /* ignoré */ }
    const groupes = {};
    for (const [k, v] of Object.entries(VUES)) if (v.groupe && v.droit()) (groupes[v.groupe] ||= []).push([k, v]);
    $('#app').innerHTML = `<div class="coque"><nav class="lat" id="nav">
      <div class="marque"><div class="logo">G7M</div><div><b>Plateforme G7M</b><small>Groupe 7M Services</small></div></div>
      ${Object.entries(groupes).map(([g, l]) => `<div class="grp">${esc(g)}</div>${l.map(([k, v]) => `<a href="#${k}" class="${k === vue ? 'actif' : ''}">${esc(v.titre)}${k === 'documents' && badge ? `<span class="pastille" title="À valider">${badge}</span>` : ''}</a>`).join('')}`).join('')}
      <div class="grp">Modules à venir</div>${MODULES_A_VENIR.map((m) => `<a class="bientot">${esc(m)}</a>`).join('')}
      <a href="/verifier" target="_blank" rel="noopener">Vérifier un document</a>
      <div class="bas"><a href="#compte" class="${vue === 'compte' ? 'actif' : ''}">${esc(MOI.nom)}</a><div style="padding:0 12px;color:#c9d3e6;font-size:13px">${esc(MOI.fonction || MOI.departement)}</div>
      <button id="deco">Se déconnecter</button></div></nav>
      <main><button class="btn burger" id="burger">☰ Menu</button><div id="vue"></div></main></div>`;
    $('#deco').onclick = async () => { await api('/api/deconnexion', { method: 'POST' }).catch(() => {}); MOI = null; ecranConnexion(); };
    $('#burger').onclick = () => $('#nav').classList.toggle('ouvert');
    $('#nav').addEventListener('click', (e) => { if (e.target.closest('a')) $('#nav').classList.remove('ouvert'); });
    const zone = $('#vue');
    zone.innerHTML = '<p class="chargement">Chargement…</p>';
    try { await VUES[vue].rendu(zone); } catch (e) { zone.innerHTML = `<div class="bandeau rouge">${esc(e.message)}</div>`; }
  }
  window.addEventListener('hashchange', afficher);
  const rafraichir = () => afficher();

  // ---------- Tableau de bord ----------
  async function vueTableau(z) {
    const t = await api('/api/tableau');
    const exces = t.solde - t.plafond_encaisse;
    z.innerHTML = `<h1>Caisse de la Direction</h1><p class="sous">Situation au ${dfr(t.jour)}</p>
      ${exces > 0 ? `<div class="bandeau"><b>Encaisse au-dessus du plafond de ${fcfa(t.plafond_encaisse)}.</b> Versez ${fcfa(exces)} en banque au plus tard le prochain jour ouvré (bordereau de remise Ecobank).</div>` : ''}
      ${t.aujourdhui.n && !t.arrete ? `<div class="bandeau">La caisse a fonctionné aujourd'hui : pensez à l'arrêté de caisse de fin de journée.</div>` : ''}
      <div class="chiffres">
        <div class="chiffre fort"><div class="l">Solde de caisse</div><div class="v">${fcfa(t.solde)}</div></div>
        <div class="chiffre"><div class="l">Entrées du jour</div><div class="v e">${fcfa(t.aujourdhui.e)}</div></div>
        <div class="chiffre"><div class="l">Sorties du jour</div><div class="v s">${fcfa(t.aujourdhui.s)}</div></div>
        <div class="chiffre ${t.a_valider ? 'alerte' : ''}"><div class="l">${a('valider') ? 'À valider par vous' : 'En attente de la Direction'}</div><div class="v">${a('valider') ? t.a_valider : t.en_attente}</div></div>
        <div class="chiffre ${t.a_executer ? 'alerte' : ''}"><div class="l">Validées, à payer ou déposer</div><div class="v">${t.a_executer}</div></div>
        <div class="chiffre"><div class="l">Avances au personnel en cours</div><div class="v">${fcfa(t.avances_en_cours)}</div></div>
      </div>
      ${a('caisse.saisie') ? `<div class="barre">${boutonsCreation()}</div>` : ''}
      <div class="carte"><h2>Derniers bons de caisse</h2>${tableMouvements(t.derniers, false)}<p><a href="#brouillard">Voir le brouillard complet</a></p></div>`;
    lierCreation(z);
  }

  function boutonsCreation() {
    return `<button class="btn p" data-creer="DD">Demande de décaissement</button>
      <button class="btn m" data-creer="BE">Entrée en caisse</button>
      <button class="btn m" data-creer="RCL">Reçu client</button>
      <button class="btn" data-creer="PJM">Pièce manquante</button>
      <button class="btn" data-creer="ARR">Arrêté de caisse</button>
      <button class="btn" data-creer="RBQ">Remise en banque</button>
      <button class="btn" data-creer="BTC">Transmission au comptable</button>`;
  }
  function lierCreation(z) { $$('[data-creer]', z).forEach((b) => (b.onclick = () => formCreation(b.dataset.creer))); }

  function tableMouvements(lignes, avecSolde) {
    if (!lignes.length) return '<p class="vide">Aucun mouvement.</p>';
    return `<div class="scroll"><table class="stack"><thead><tr><th>Date</th><th>N° bon</th><th>Libellé</th>${avecSolde ? '<th>Compte</th><th>Tiers</th>' : ''}<th class="n">Entrée</th><th class="n">Sortie</th>${avecSolde ? '<th class="n">Solde</th><th></th>' : ''}</tr></thead><tbody>
      ${lignes.map((m) => `<tr class="${m.annule ? 'annule' : ''}"><td>${dfr(m.date)}</td><td>${esc(m.numero)}</td><td>${esc(m.libelle)}${m.annule ? ` <small>(annulé${m.motif_annulation ? ' : ' + esc(m.motif_annulation) : ''})</small>` : ''}</td>
      ${avecSolde ? `<td>${esc(m.compte)}</td><td>${esc(m.tiers)}</td>` : ''}<td class="n e">${m.sens === 'E' ? fcfa(m.montant) : ''}</td><td class="n s">${m.sens === 'S' ? fcfa(m.montant) : ''}</td>
      ${avecSolde ? `<td class="n">${fcfa(m.solde)}</td><td>${!m.annule && !m.doc_id && (a('valider') || a('admin')) ? `<button class="btn r" data-annmv="${m.id}" data-num="${esc(m.numero)}">Annuler</button>` : ''}</td>` : ''}</tr>`).join('')}
      </tbody></table></div>`;
  }

  // ---------- Brouillard ----------
  async function vueBrouillard(z) {
    const d = new Date();
    const du0 = vueBrouillard.du || `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
    const au0 = vueBrouillard.au || auj();
    const b = await api(`/api/mouvements?du=${du0}&au=${au0}`);
    z.innerHTML = `<h1>Brouillard de caisse</h1><p class="sous">Journal des entrées, des sorties et du solde. Aucune ligne n'est supprimée : une erreur se corrige par annulation motivée.</p>
      <form class="barre" id="periode"><div><label for="du">Du</label><input type="date" id="du" name="du" value="${b.du}"></div><div><label for="au">Au</label><input type="date" id="au" name="au" value="${b.au}"></div>
      <button class="btn m" type="submit">Afficher</button><a class="btn" href="/imprimer/brouillard?du=${b.du}&au=${b.au}" target="_blank" rel="noopener">Imprimer</a>
      ${a('caisse.saisie') ? '<button class="btn p" type="button" data-creer="BE">Entrée en caisse</button><button class="btn p" type="button" data-creer="DD">Demande de décaissement</button>' : ''}</form>
      <div class="chiffres"><div class="chiffre"><div class="l">Solde d'ouverture</div><div class="v">${fcfa(b.ouverture)}</div></div>
      <div class="chiffre"><div class="l">Entrées</div><div class="v e">${fcfa(b.entrees)}</div></div><div class="chiffre"><div class="l">Sorties</div><div class="v s">${fcfa(b.sorties)}</div></div>
      <div class="chiffre fort"><div class="l">Solde de clôture</div><div class="v">${fcfa(b.cloture)}</div></div></div>
      <div class="carte">${tableMouvements(b.lignes, true)}</div>`;
    $('#periode').onsubmit = (e) => { e.preventDefault(); vueBrouillard.du = $('#du').value; vueBrouillard.au = $('#au').value; vueBrouillard(z); };
    lierCreation(z);
    $$('[data-annmv]', z).forEach((bt) => (bt.onclick = () => formAnnulation(`/api/mouvements/${bt.dataset.annmv}/annuler`, `le bon ${bt.dataset.num}`)));
  }

  // ---------- Pièces ----------
  async function vueDocuments(z) {
    const f = vueDocuments.f || { type: '', statut: a('valider') ? 'en_attente' : '' };
    const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v));
    const liste = await api('/api/documents?' + qs);
    z.innerHTML = `<h1>Pièces de caisse</h1><p class="sous">Demandes, reçus, arrêtés et bordereaux. Cliquez sur une ligne pour la voir, la valider ou l'imprimer.</p>
      ${a('caisse.saisie') ? `<div class="barre">${boutonsCreation()}</div>` : ''}
      <form class="barre" id="filtres"><div><label for="ft">Type</label><select id="ft" name="type"><option value="">Tous</option>${Object.entries(CFG.TYPES).map(([k, v]) => `<option value="${k}" ${f.type === k ? 'selected' : ''}>${esc(v.nom)}</option>`).join('')}</select></div>
      <div><label for="fs">Statut</label><select id="fs" name="statut"><option value="">Tous</option>${Object.entries(STATUTS).map(([k, v]) => `<option value="${k}" ${f.statut === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div></form>
      <div class="carte">${liste.length ? `<div class="scroll"><table class="stack"><thead><tr><th>N°</th><th>Date</th><th>Type</th><th>Objet</th><th>Tiers</th><th class="n">Montant</th><th>Validations</th><th>Statut</th></tr></thead><tbody>
      ${liste.map((d) => `<tr class="cliquable" data-id="${d.id}"><td>${esc(d.numero)}</td><td>${dfr(d.date)}</td><td>${esc(CFG.TYPES[d.type]?.nom || d.type)}</td><td>${esc(d.objet)}</td><td>${esc(d.tiers)}</td><td class="n">${d.montant ? fcfa(d.montant) : ''}</td><td>${d.requis ? `${d.nb_valid} / ${d.requis}` : '–'}</td><td>${st(d.statut)}</td></tr>`).join('')}
      </tbody></table></div>` : '<p class="vide">Aucune pièce pour ce filtre.</p>'}</div>`;
    lierCreation(z);
    $('#filtres').onchange = () => { vueDocuments.f = { type: $('#ft').value, statut: $('#fs').value }; vueDocuments(z); };
    $$('tr[data-id]', z).forEach((tr) => (tr.onclick = () => detailDocument(+tr.dataset.id)));
  }

  async function detailDocument(id) {
    const d = await api(`/api/documents/${id}`);
    const x = d.data;
    const T = CFG.TYPES[d.type];
    const valides = d.validations.filter((v) => v.decision === 'valide');
    const dejaVote = d.validations.some((v) => v.user_id === MOI.id);
    const peutValider = a('valider') && d.statut === 'en_attente' && d.created_by !== MOI.id && !dejaVote;
    const peutExecuter = a('caisse.saisie') && d.statut === 'valide' && T.execution;
    const peutAnnuler = d.statut !== 'annule' && (a('valider') || a('admin') || (d.created_by === MOI.id && d.statut === 'en_attente'));
    let details = '';
    if (d.type === 'DD') details = `<dt>Demandeur</dt><dd>${esc(x.demandeur)} ${x.service ? '(' + esc(x.service) + ')' : ''}</dd><dt>Nature</dt><dd>${x.nature === 'avance' ? 'Avance au personnel' : 'Dépense'} – compte ${esc(x.compte)}</dd><dt>Paiement</dt><dd>${MODES[x.mode]}</dd>
      <dt>Lignes</dt><dd>${x.lignes.map((l) => `${esc(l.designation)} : ${esc(l.quantite)} × ${fcfa(l.pu)} = <b>${fcfa(l.total)}</b>`).join('<br>')}</dd>${x.justificatif ? `<dt>Justificatif</dt><dd>${esc(x.justificatif)}</dd>` : ''}`;
    if (d.type === 'PJM') details = `<dt>Raison</dt><dd>${esc(x.raison)}</dd>${x.lieu ? `<dt>Lieu</dt><dd>${esc(x.lieu)}</dd>` : ''}${x.reference ? `<dt>Pièce liée</dt><dd>${esc(x.reference)}</dd>` : ''}`;
    if (d.type === 'ARR') details = `<dt>Compté</dt><dd>${fcfa(x.total)}</dd><dt>Solde théorique</dt><dd>${fcfa(x.theorique)}</dd><dt>Écart</dt><dd class="${x.ecart ? 's' : 'e'}">${fcfa(x.ecart)}</dd>${x.observations ? `<dt>Observations</dt><dd>${esc(x.observations)}</dd>` : ''}`;
    if (d.type === 'RBQ') details = `<dt>Espèces</dt><dd>${fcfa(x.especes)}</dd><dt>Chèques</dt><dd>${x.cheques.map((c) => `${esc(c.numero)} – ${esc(c.tireur)} : ${fcfa(c.montant)}`).join('<br>') || 'Aucun'}</dd>`;
    if (d.type === 'RCL') details = `<dt>Mode</dt><dd>${MODES[x.mode]} ${esc(x.reference)}</dd>${x.facture ? `<dt>Facture</dt><dd>${esc(x.facture)}</dd>` : ''}`;
    if (d.type === 'BTC') details = `<dt>Période</dt><dd>du ${dfr(x.du)} au ${dfr(x.au)}</dd><dt>Pièces</dt><dd>${x.mouvements.length} bons de caisse, ${x.documents.length} pièces</dd>`;
    const c = ouvrir(`<h2>${esc(T.nom)}</h2><p>${esc(d.numero)} ${st(d.statut)}</p>
      <dl class="det"><dt>Date</dt><dd>${dfr(d.date)}</dd>${d.objet ? `<dt>Objet</dt><dd>${esc(d.objet)}</dd>` : ''}${d.tiers ? `<dt>Tiers</dt><dd>${esc(d.tiers)}</dd>` : ''}${d.montant ? `<dt>Montant</dt><dd><b>${fcfa(d.montant)}</b></dd>` : ''}
      ${details}<dt>Établi par</dt><dd>${esc(d.etabli_par)}, le ${hfr(d.created_at)}</dd>
      ${d.requis ? `<dt>Validations</dt><dd>${valides.length} sur ${d.requis} requise${d.requis > 1 ? 's' : ''}${d.validations.map((v) => `<br>${v.decision === 'valide' ? '✔' : '✘'} ${esc(v.nom)} (${hfr(v.at)})${v.commentaire ? ' – ' + esc(v.commentaire) : ''}`).join('')}</dd>` : ''}
      ${d.code ? `<dt>Code</dt><dd class="code">${esc(d.code)}</dd>` : ''}
      ${d.mouvements.length ? `<dt>Bon de caisse</dt><dd>${d.mouvements.map((m) => esc(m.numero) + (m.annule ? ' (annulé)' : '')).join(', ')}</dd>` : ''}
      ${d.motif ? `<dt>${d.statut === 'execute' ? 'Note' : 'Motif'}</dt><dd>${esc(d.motif)}</dd>` : ''}</dl>
      <div class="actions"><a class="btn m" href="/imprimer/doc/${d.id}" target="_blank" rel="noopener">Imprimer</a>
      ${peutValider ? '<button class="btn p" id="bval">Valider et signer</button><button class="btn r" id="brej">Rejeter</button>' : ''}
      ${peutExecuter ? `<button class="btn p" id="bexe">${d.type === 'RBQ' ? 'Confirmer le dépôt en banque' : 'Payer'}</button>` : ''}
      ${peutAnnuler ? '<button class="btn r" id="bann">Annuler la pièce</button>' : ''}</div><div id="zone-action"></div>`);
    if (peutValider) {
      $('#bval', c).onclick = () => formSignature(d, 'valide');
      $('#brej', c).onclick = () => formSignature(d, 'rejete');
    }
    if (peutExecuter) $('#bexe', c).onclick = () => formExecution(d);
    if (peutAnnuler) $('#bann', c).onclick = () => formAnnulation(`/api/documents/${d.id}/annuler`, `la pièce ${d.numero}`, d.id);
  }

  function formSignature(d, decision) {
    const z = $('#zone-action');
    z.innerHTML = `<form class="carte" style="margin-top:14px"><h2>${decision === 'valide' ? 'Valider et signer' : 'Rejeter la demande'}</h2>
      ${decision === 'valide' ? `<p class="aide">Votre signature scannée sera apposée sur ${esc(d.numero)}${d.montant ? ' pour ' + fcfa(d.montant) : ''}.${d.requis > 1 ? ' Ce montant demande deux validations de deux personnes différentes de la Direction.' : ''}</p>` : ''}
      <label for="com">${decision === 'valide' ? 'Commentaire (facultatif)' : 'Motif du rejet'}</label><input id="com" name="commentaire" ${decision === 'rejete' ? 'required' : ''}>
      <label for="pw">Votre mot de passe, pour confirmer</label><input id="pw" name="password" type="password" autocomplete="current-password" required>
      <p class="err"></p><div class="actions"><button class="btn p" type="submit">${decision === 'valide' ? 'Je valide et je signe' : 'Rejeter'}</button></div></form>`;
    formulaire(z, async (fd) => {
      await api(`/api/documents/${d.id}/valider`, { method: 'POST', body: { decision, commentaire: fd.get('commentaire'), password: fd.get('password') } });
      toast(decision === 'valide' ? 'Pièce validée et signée' : 'Pièce rejetée');
      await detailDocument(d.id); rafraichirFond();
    });
    $('#com', z).focus();
  }

  function formExecution(d) {
    const z = $('#zone-action');
    const besoinRef = d.type === 'DD' && d.data.mode !== 'especes';
    z.innerHTML = `<form class="carte" style="margin-top:14px"><h2>${d.type === 'RBQ' ? 'Dépôt en banque' : 'Paiement'}</h2>
      <p class="aide">${d.type === 'RBQ' ? (d.data.especes ? `Un bon de sortie de ${fcfa(d.data.especes)} sera créé dans le brouillard.` : 'Aucune espèce : seuls des chèques sont déposés.') : d.data.mode === 'especes' ? `Un bon de sortie de ${fcfa(d.montant)} sera créé dans le brouillard. Faites signer le bénéficiaire sur la pièce imprimée.` : `Paiement par ${MODES[d.data.mode].toLowerCase()} : rien ne sort de la caisse.`}</p>
      <label for="ref">${besoinRef ? `Numéro du ${d.data.mode === 'cheque' ? 'chèque' : 'virement'}` : 'Référence (facultatif)'}</label><input id="ref" name="reference" ${besoinRef ? 'required' : ''}>
      <p class="err"></p><div class="actions"><button class="btn p" type="submit">Confirmer</button></div></form>`;
    formulaire(z, async (fd) => {
      await api(`/api/documents/${d.id}/executer`, { method: 'POST', body: { reference: fd.get('reference') } });
      toast('Opération enregistrée'); await detailDocument(d.id); rafraichirFond();
    });
  }

  function formAnnulation(url, quoi, docId) {
    const html = `<form class="carte" style="margin-top:14px"><h2>Annuler ${esc(quoi)}</h2><p class="aide">L'annulation est définitive et tracée. La pièce reste visible, barrée « annulée ».</p>
      <label for="mot">Motif</label><input id="mot" name="motif" required>
      <label for="pwa">Votre mot de passe, pour confirmer</label><input id="pwa" name="password" type="password" autocomplete="current-password" required>
      <p class="err"></p><div class="actions"><button class="btn r" type="submit">Confirmer l'annulation</button></div></form>`;
    const z = docId ? $('#zone-action') : ouvrir('');
    z.innerHTML = docId ? html : `<button class="fermer" aria-label="Fermer" data-fermer>×</button>${html}`;
    formulaire(z, async (fd) => {
      await api(url, { method: 'POST', body: { motif: fd.get('motif'), password: fd.get('password') } });
      toast('Annulation enregistrée');
      if (docId) await detailDocument(docId); else fermer();
      rafraichirFond();
    });
  }
  function rafraichirFond() { const v = $('#vue'); const k = (location.hash || '#tableau').slice(1); if (v && VUES[k]) VUES[k].rendu(v).catch(() => {}); else afficher(); }

  // ---------- Formulaires de création ----------
  const opt = (liste, sel) => liste.map(([k, v]) => `<option value="${esc(k)}" ${k === sel ? 'selected' : ''}>${esc(k)} – ${esc(v)}</option>`).join('');
  const champ = (id, lib, attrs = '', aide = '') => `<div><label for="${id}">${lib}</label><input id="${id}" name="${id}" ${attrs}>${aide ? `<p class="aide">${aide}</p>` : ''}</div>`;
  const entierChamp = (v) => Number(String(v || '').replace(/\s/g, '')) || 0;

  function formCreation(type) {
    const titres = { BE: 'Entrée en caisse (bon d’entrée)', ...Object.fromEntries(Object.entries(CFG.TYPES).map(([k, v]) => [k, v.nom])) };
    let corps = '';
    if (type === 'BE') corps = `<div class="grille">${champ('date', 'Date', `type="date" value="${auj()}" max="${auj()}" required`)}
      <div><label for="compte">Origine des fonds</label><select id="compte" name="compte">${opt(CFG.COMPTES_ENTREE)}</select></div></div>
      ${champ('libelle', 'Libellé', 'required maxlength="200"')}<div class="grille">${champ('tiers', 'Remis par (nom)', 'maxlength="150"', 'Obligatoire pour un remboursement d’avance.')}${champ('montant', 'Montant (FCFA)', 'inputmode="numeric" required')}</div>
      <p class="aide">Pour un paiement de client, utilisez plutôt « Reçu client » : le reçu numéroté et vérifiable est remis au client.</p>`;
    if (type === 'DD') corps = `<div class="grille">${champ('date', 'Date', `type="date" value="${auj()}" max="${auj()}" required`)}${champ('demandeur', 'Demandeur', 'maxlength="150" required')}${champ('service', 'Service', 'maxlength="100"')}</div>
      ${champ('objet', 'Objet de la demande', 'maxlength="300" required')}
      <div class="grille"><div><label for="nature">Nature</label><select id="nature" name="nature"><option value="depense">Dépense</option><option value="avance">Avance au personnel</option></select></div>
      <div id="bloc-compte"><label for="compte">Compte de charge</label><select id="compte" name="compte">${opt(CFG.COMPTES_SORTIE.filter(([k]) => k !== '421'))}</select></div>
      ${champ('beneficiaire', 'Bénéficiaire (personne qui reçoit les fonds)', 'maxlength="150" required')}
      <div><label for="mode">Mode de paiement</label><select id="mode" name="mode"><option value="especes">Espèces</option><option value="cheque">Chèque</option><option value="virement">Virement</option></select></div></div>
      <label>Détail (état de besoin)</label><div class="lignes-dd" id="lignes"></div><button type="button" class="btn" id="plus">Ajouter une ligne</button>
      <div class="total" id="total">Total : 0 FCFA</div><p class="aide" id="regle"></p>
      ${champ('justificatif', 'Justificatif prévu (facture, devis…)', 'maxlength="200"')}`;
    if (type === 'PJM') corps = `<div class="grille">${champ('date', 'Date de la dépense', `type="date" value="${auj()}" max="${auj()}" required`)}${champ('montant', 'Montant (FCFA)', 'inputmode="numeric" required')}</div>
      ${champ('objet', 'Nature de la dépense (taxi, petit achat…)', 'maxlength="300" required')}<div class="grille">${champ('beneficiaire', 'Bénéficiaire', 'maxlength="150" required')}${champ('lieu', 'Lieu / trajet', 'maxlength="150"')}</div>
      ${champ('raison', 'Pourquoi le reçu est absent', 'maxlength="300" required')}${champ('reference', 'Pièce liée (n° de demande ou de bon)', 'maxlength="60"')}`;
    if (type === 'ARR') corps = `<div class="grille">${champ('date', 'Date', `type="date" value="${auj()}" max="${auj()}" required`)}<div><label for="periode">Période</label><select id="periode" name="periode"><option value="jour">Fin de journée</option><option value="semaine">Fin de semaine</option></select></div>${champ('controleur', 'Contre-compté par', 'maxlength="150"', 'Coordonnateur administratif')}</div>
      <label>Billets</label><div class="billets">${[10000, 5000, 2000, 1000, 500].map((v) => champ('b' + v, fcfa(v), 'type="number" min="0" step="1" value="0" data-valeur="' + v + '"')).join('')}</div>
      <label>Pièces</label><div class="billets">${[500, 100, 50, 25, 10, 5, 2, 1].map((v) => champ('p' + v, fcfa(v), 'type="number" min="0" step="1" value="0" data-valeur="' + v + '"')).join('')}</div>
      <div class="total" id="total">Total compté : 0 FCFA</div><p class="aide" id="theo"></p>${champ('observations', 'Observations (explication d’un écart)', 'maxlength="500"')}`;
    if (type === 'RBQ') corps = `<div class="grille">${champ('especes', 'Espèces à remettre (FCFA)', 'inputmode="numeric" value="0"')}${champ('deposant', 'Déposant', 'maxlength="150"')}${champ('compte_bancaire', 'Compte', 'value="Ecobank 37220020337" maxlength="80"')}</div>
      <label>Chèques remis</label><div id="cheques"></div><button type="button" class="btn" id="plusch">Ajouter un chèque</button><div class="total" id="total"></div>`;
    if (type === 'RCL') corps = `<div class="grille">${champ('date', 'Date', `type="date" value="${auj()}" max="${auj()}" required`)}${champ('client', 'Client', 'maxlength="150" required list="clients"')}${champ('montant', 'Montant reçu (FCFA)', 'inputmode="numeric" required')}</div>
      <datalist id="clients"><option value="GRUPPO ANTONINI ENERGY Srl"><option value="NGAV GROUP"></datalist>
      ${champ('objet', 'Objet', 'maxlength="300" value="Règlement de facture"')}<div class="grille"><div><label for="mode">Mode</label><select id="mode" name="mode"><option value="especes">Espèces (entre en caisse)</option><option value="cheque">Chèque</option><option value="virement">Virement</option></select></div>
      ${champ('reference', 'N° de chèque ou de virement', 'maxlength="80"')}${champ('facture', 'Facture réglée', 'maxlength="80"')}${champ('remis_par', 'Remis par', 'maxlength="150"')}</div>
      <p class="aide">Le reçu reçoit immédiatement son code et son QR de vérification, que le client peut contrôler en ligne.</p>`;
    if (type === 'BTC') corps = `<div class="grille">${champ('du', 'Du', `type="date" required value="${auj().slice(0, 8)}01"`)}${champ('au', 'Au', `type="date" required value="${auj()}"`)}${champ('destinataire', 'Destinataire', 'value="Comptable externe" maxlength="150"')}</div>
      ${champ('observations', 'Observations', 'maxlength="500"')}<p class="aide">Le bordereau liste automatiquement tous les bons et pièces de la période.</p>`;
    const c = ouvrir(`<h2>${esc(titres[type])}</h2><form>${corps}<p class="err"></p><div class="actions"><button class="btn p" type="submit">Enregistrer</button><button class="btn" type="button" data-fermer>Fermer</button></div></form>`);

    if (type === 'DD') {
      const zl = $('#lignes', c);
      const ajout = () => { const d = document.createElement('div'); d.className = 'l'; d.innerHTML = `<div><input placeholder="Désignation" data-k="designation" required maxlength="200" aria-label="Désignation"></div><div><input placeholder="Qté" data-k="quantite" value="1" inputmode="decimal" aria-label="Quantité"></div><div><input placeholder="Prix unitaire" data-k="pu" inputmode="numeric" required aria-label="Prix unitaire"></div><button type="button" class="btn r" aria-label="Retirer la ligne">×</button>`; zl.append(d); $('button', d).onclick = () => { if (zl.children.length > 1) { d.remove(); calc(); } }; };
      const calc = async () => {
        const tot = $$('.l', zl).reduce((s, l) => s + Math.round((Number($('[data-k=quantite]', l).value.replace(',', '.')) || 0) * entierChamp($('[data-k=pu]', l).value)), 0);
        $('#total', c).textContent = 'Total : ' + fcfa(tot);
        const p = await params();
        const msgs = [];
        if (tot >= p.seuil_double_signature) msgs.push(`Au-delà de ${fcfa(p.seuil_double_signature)} : deux validations de la Direction (deux personnes différentes).`);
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
      $('#plusch', c).onclick = () => { const d = document.createElement('div'); d.className = 'lignes-dd'; d.innerHTML = `<div class="l"><div><input placeholder="N° chèque" data-k="numero" required aria-label="Numéro du chèque"></div><div><input placeholder="Banque" data-k="banque" aria-label="Banque"></div><div><input placeholder="Tireur" data-k="tireur" aria-label="Tireur"></div><div><input placeholder="Montant" data-k="montant" inputmode="numeric" required aria-label="Montant"></div></div>`; zc.append(d); };
      c.addEventListener('input', calc); calc();
    }

    formulaire(c, async (fd) => {
      const g = (k) => fd.get(k);
      if (type === 'BE') {
        const r = await api('/api/mouvements', { method: 'POST', body: { date: g('date'), compte: g('compte'), libelle: g('libelle'), tiers: g('tiers'), montant: entierChamp(g('montant')) } });
        fermer(); toast(`Bon ${r.numero} enregistré`); return rafraichirFond();
      }
      let data = {}, objet = g('objet') || '', date = g('date') || undefined;
      if (type === 'DD') data = { demandeur: g('demandeur'), service: g('service'), beneficiaire: g('beneficiaire'), nature: g('nature'), compte: g('compte'), mode: g('mode'), justificatif: g('justificatif'), lignes: $$('#lignes .l', c).map((l) => ({ designation: $('[data-k=designation]', l).value, quantite: $('[data-k=quantite]', l).value.replace(',', '.'), pu: entierChamp($('[data-k=pu]', l).value) })) };
      if (type === 'PJM') data = { montant: entierChamp(g('montant')), beneficiaire: g('beneficiaire'), lieu: g('lieu'), raison: g('raison'), reference: g('reference') };
      if (type === 'ARR') { data = { periode: g('periode'), controleur: g('controleur'), observations: g('observations'), billets: {}, pieces: {} }; for (const i of $$('[data-valeur]', c)) data[i.id[0] === 'b' ? 'billets' : 'pieces'][i.dataset.valeur] = Number(i.value) || 0; }
      if (type === 'RBQ') data = { especes: entierChamp(g('especes')), deposant: g('deposant'), compte_bancaire: g('compte_bancaire'), cheques: $$('#cheques .l', c).map((l) => ({ numero: $('[data-k=numero]', l).value, banque: $('[data-k=banque]', l).value, tireur: $('[data-k=tireur]', l).value, montant: entierChamp($('[data-k=montant]', l).value) })) };
      if (type === 'RCL') data = { client: g('client'), montant: entierChamp(g('montant')), mode: g('mode'), reference: g('reference'), facture: g('facture'), remis_par: g('remis_par') };
      if (type === 'BTC') { data = { du: g('du'), au: g('au'), destinataire: g('destinataire'), observations: g('observations') }; date = undefined; }
      const d = await api('/api/documents', { method: 'POST', body: { type, date, objet, data } });
      toast(`${d.numero} enregistré`);
      await detailDocument(d.id); rafraichirFond();
    });
  }

  let PARAMS = null;
  async function params() { return (PARAMS ||= await api('/api/parametres')); }

  // ---------- Avances ----------
  async function vueAvances(z) {
    const l = await api('/api/avances');
    z.innerHTML = `<h1>Avances au personnel</h1><p class="sous">Une avance est accordée par une demande de décaissement de nature « avance ». Un remboursement s'enregistre comme une entrée en caisse « remboursement d'avance ».</p>
      <div class="barre"><a class="btn m" href="/imprimer/avances" target="_blank" rel="noopener">Imprimer la fiche de suivi</a>${a('caisse.saisie') ? '<button class="btn p" data-creer="DD">Nouvelle avance</button><button class="btn" data-creer="BE">Remboursement</button>' : ''}</div>
      <div class="carte">${l.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Employé</th><th class="n">Avancé</th><th class="n">Remboursé</th><th class="n">Reste dû</th><th>Mouvements</th></tr></thead><tbody>
      ${l.map((p) => `<tr><td><b>${esc(p.nom)}</b></td><td class="n">${fcfa(p.avances)}</td><td class="n">${fcfa(p.remboursements)}</td><td class="n ${p.reste > 0 ? 's' : 'e'}">${fcfa(p.reste)}</td><td>${p.lignes.map((m) => `${esc(m.numero)} (${dfr(m.date)})`).join(', ')}</td></tr>`).join('')}
      </tbody></table></div>` : '<p class="vide">Aucune avance enregistrée.</p>'}</div>`;
    lierCreation(z);
  }

  // ---------- Administration ----------
  async function vueUtilisateurs(z) {
    const l = await api('/api/utilisateurs');
    z.innerHTML = `<h1>Utilisateurs</h1><p class="sous">Chaque personne a son propre accès. Les droits décident de ce qu'elle voit et fait. La Direction valide avec son mot de passe, et sa signature scannée est apposée sur les pièces.</p>
      <div class="barre"><button class="btn p" id="nouv">Ajouter un utilisateur</button></div>
      <div class="carte"><div class="scroll"><table class="stack"><thead><tr><th>Nom</th><th>Email</th><th>Département</th><th>Droits</th><th>Signature</th><th>État</th></tr></thead><tbody>
      ${l.map((u) => `<tr class="cliquable" data-id="${u.id}"><td><b>${esc(u.nom)}</b><br><small>${esc(u.fonction)}</small></td><td>${esc(u.email)}</td><td>${esc(u.departement)}</td><td>${u.droits.map((d) => esc(d)).join(', ')}</td><td>${u.a_signature ? 'Oui' : '<span class="s">Non</span>'}</td><td>${u.actif ? (u.doit_changer ? 'Mot de passe provisoire' : 'Actif') : '<span class="s">Désactivé</span>'}</td></tr>`).join('')}
      </tbody></table></div></div>`;
    $('#nouv').onclick = () => formUtilisateur();
    $$('tr[data-id]', z).forEach((tr) => (tr.onclick = () => formUtilisateur(l.find((u) => u.id === +tr.dataset.id))));
  }

  function formUtilisateur(u) {
    const c = ouvrir(`<h2>${u ? esc(u.nom) : 'Nouvel utilisateur'}</h2><form>
      <div class="grille">${champ('nom', 'Nom et prénom', `required maxlength="150" value="${esc(u?.nom || '')}"`)}${champ('email', 'Email (identifiant)', `type="email" required ${u ? 'disabled' : ''} value="${esc(u?.email || '')}"`)}
      ${champ('fonction', 'Fonction', `maxlength="100" value="${esc(u?.fonction || '')}"`, 'Ex. : Directeur Général, Comptable')}
      <div><label for="departement">Département</label><select id="departement" name="departement">${CFG.DEPARTEMENTS.map((d) => `<option ${u?.departement === d ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select></div></div>
      <label>Droits</label><div class="cases">${Object.entries(CFG.DROITS).map(([k, v]) => `<label><input type="checkbox" name="droits" value="${k}" ${u?.droits.includes(k) ? 'checked' : ''}> ${esc(v)}</label>`).join('')}</div>
      ${u ? `<div class="cases"><label><input type="checkbox" name="actif" ${u.actif ? 'checked' : ''}> Compte actif</label></div>` : ''}
      <p class="err"></p><div class="actions"><button class="btn p" type="submit">Enregistrer</button></div></form>
      ${u ? `<div class="carte" style="margin-top:16px"><h2>Signature scannée</h2><div id="zsig"></div></div>
      <div class="carte"><h2>Mot de passe</h2><form id="freset"><p class="aide">Génère un nouveau mot de passe provisoire et déconnecte la personne.</p><label for="pwr">Votre mot de passe, pour confirmer</label><input id="pwr" name="password" type="password" autocomplete="current-password" required><p class="err"></p><div class="actions"><button class="btn r" type="submit">Réinitialiser</button></div></form><div id="zmdp"></div></div>` : ''}`);
    formulaire(c, async (fd) => {
      const body = { nom: fd.get('nom'), fonction: fd.get('fonction'), departement: fd.get('departement'), droits: fd.getAll('droits') };
      if (u) { body.actif = !!fd.get('actif'); await api(`/api/utilisateurs/${u.id}`, { method: 'PUT', body }); toast('Utilisateur mis à jour'); fermer(); rafraichirFond(); }
      else {
        body.email = fd.get('email');
        const r = await api('/api/utilisateurs', { method: 'POST', body });
        ouvrir(`<h2>Compte créé</h2><p>Transmettez ce mot de passe provisoire à ${esc(body.nom)} en main propre ou par téléphone. Il ne sera plus affiché. La personne devra le changer à sa première connexion.</p><p class="mdp">${esc(r.mot_de_passe_provisoire)}</p><p>Identifiant : <b>${esc(body.email)}</b></p><div class="actions"><button class="btn p" data-fermer>J'ai noté le mot de passe</button></div>`);
        rafraichirFond();
      }
    });
    if (u) {
      zoneSignature($('#zsig', c), u.id, u.a_signature);
      const fr = $('#freset', c);
      fr.onsubmit = async (e) => {
        e.preventDefault(); $('.err', fr).textContent = '';
        try { const r = await api(`/api/utilisateurs/${u.id}/reinitialiser`, { method: 'POST', body: { password: new FormData(fr).get('password') } }); $('#zmdp', c).innerHTML = `<p>Nouveau mot de passe provisoire (affiché une seule fois) :</p><p class="mdp">${esc(r.mot_de_passe_provisoire)}</p>`; fr.reset(); }
        catch (x) { $('.err', fr).textContent = x.message; }
      };
    }
  }

  function zoneSignature(z, id, existe) {
    z.innerHTML = `<form><p class="aide">${existe ? 'Une signature est enregistrée. Vous pouvez la remplacer.' : 'Aucune signature enregistrée : la personne ne pourra pas valider de pièce.'} Image PNG ou JPEG, fond blanc ou transparent, 300 Ko au maximum.</p>
      <label for="fsig">Fichier de la signature</label><input id="fsig" type="file" accept="image/png,image/jpeg" required><p><img class="sigprev" id="prev" alt="" hidden></p>
      <label for="pws">Votre mot de passe, pour confirmer</label><input id="pws" name="password" type="password" autocomplete="current-password" required>
      <p class="err"></p><div class="actions"><button class="btn m" type="submit">Enregistrer la signature</button></div></form>`;
    let donnee = null;
    $('#fsig', z).onchange = (e) => {
      const f = e.target.files[0]; if (!f) return;
      if (f.size > 300 * 1024) { $('.err', z).textContent = 'Image trop lourde (300 Ko au maximum)'; return; }
      const r = new FileReader(); r.onload = () => { donnee = r.result; const p = $('#prev', z); p.src = donnee; p.hidden = false; }; r.readAsDataURL(f);
    };
    formulaire(z, async (fd) => {
      if (!donnee) throw new Error('Choisissez une image');
      await api(`/api/utilisateurs/${id}/signature`, { method: 'POST', body: { image: donnee, password: fd.get('password') } });
      toast('Signature enregistrée'); zoneSignature(z, id, true);
    });
  }

  async function vueParametres(z) {
    const p = await api('/api/parametres');
    z.innerHTML = `<h1>Paramètres de la caisse</h1><p class="sous">Règles de la note de service sur la caisse. Le solde d'ouverture ne peut être saisi qu'avant le premier mouvement.</p>
      <form class="carte"><div class="grille">${champ('solde_ouverture', "Solde d'ouverture (FCFA)", `inputmode="numeric" value="${p.solde_ouverture}"`)}${champ('date_ouverture', "Date d'ouverture", `type="date" value="${esc(p.date_ouverture)}"`)}</div>
      <div class="grille">${champ('seuil_double_signature', 'Seuil des deux signatures', `inputmode="numeric" value="${p.seuil_double_signature}"`)}${champ('plafond_depense_especes', 'Dépense maximale en espèces', `inputmode="numeric" value="${p.plafond_depense_especes}"`)}${champ('plafond_encaisse', 'Encaisse maximale en fin de journée', `inputmode="numeric" value="${p.plafond_encaisse}"`)}</div>
      <p class="err"></p><div class="actions"><button class="btn p" type="submit">Enregistrer</button></div></form>`;
    formulaire(z, async (fd) => {
      const body = {};
      for (const k of ['seuil_double_signature', 'plafond_depense_especes', 'plafond_encaisse']) body[k] = entierChamp(fd.get(k));
      if (entierChamp(fd.get('solde_ouverture')) !== p.solde_ouverture || fd.get('date_ouverture') !== p.date_ouverture) { body.solde_ouverture = entierChamp(fd.get('solde_ouverture')); body.date_ouverture = fd.get('date_ouverture'); }
      await api('/api/parametres', { method: 'PUT', body }); PARAMS = null; toast('Paramètres enregistrés');
    });
  }

  async function vueJournal(z) {
    const l = await api('/api/journal');
    z.innerHTML = `<h1>Journal d'audit</h1><p class="sous">Les 300 dernières actions : connexions, créations, validations, annulations.</p>
      <div class="carte"><div class="scroll"><table class="stack"><thead><tr><th>Date</th><th>Personne</th><th>Action</th><th>Objet</th><th>Détail</th><th>Adresse IP</th></tr></thead><tbody>
      ${l.map((j) => `<tr><td>${hfr(j.at)}</td><td>${esc(j.nom || '')}</td><td>${esc(j.action.replace(/_/g, ' '))}</td><td>${esc(j.cible || '')}</td><td><small>${esc(j.detail || '')}</small></td><td><small>${esc(j.ip || '')}</small></td></tr>`).join('')}</tbody></table></div></div>`;
  }

  async function vueCompte(z) {
    z.innerHTML = `<h1>Mon compte</h1><p class="sous">${esc(MOI.nom)} – ${esc(MOI.email)}</p>
      <div class="deux"><form class="carte" id="fmdp"><h2>Changer mon mot de passe</h2>
      <label for="ma">Mot de passe actuel</label><input id="ma" name="ancien" type="password" autocomplete="current-password" required>
      <label for="mn">Nouveau mot de passe</label><input id="mn" name="nouveau" type="password" autocomplete="new-password" minlength="10" required>
      <p class="err"></p><div class="actions"><button class="btn p" type="submit">Enregistrer</button></div></form>
      <div class="carte"><h2>Ma signature scannée</h2><div id="zsig"></div></div></div>`;
    const f = $('#fmdp', z);
    f.onsubmit = async (e) => { e.preventDefault(); $('.err', f).textContent = ''; try { const fd = new FormData(f); await api('/api/moi/mot-de-passe', { method: 'POST', body: { ancien: fd.get('ancien'), nouveau: fd.get('nouveau') } }); toast('Mot de passe changé'); f.reset(); } catch (x) { $('.err', f).textContent = x.message; } };
    zoneSignature($('#zsig', z), MOI.id, MOI.a_signature);
  }

  demarrer();
})();
