// Administration du site Groupe 7M Services : demandes, candidatures, offres, actualités, prestations, compte.
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dt = (d) => d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '';
  const dj = (d) => d ? new Date(d.length === 10 ? d + 'T12:00:00' : d).toLocaleDateString('fr-FR') : '';
  let META = {}, vue = 'tableau';
  const toast = (m) => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600); };
  async function api(chemin, opts = {}) {
    const r = await fetch('/api/admin' + chemin, { ...opts, headers: opts.body ? { 'content-type': 'application/json' } : {}, body: opts.body ? JSON.stringify(opts.body) : undefined });
    const d = await r.json().catch(() => ({ ok: false, message: 'Réponse inattendue.' }));
    if (r.status === 401 && chemin !== '/login') { montrerLogin(); throw new Error('auth'); }
    if (!d.ok) { toast(d.message || 'Erreur'); throw Object.assign(new Error(d.message), { data: d }); }
    return d;
  }
  const modal = (html) => { $('#mc').innerHTML = html; $('#modal').hidden = false; $('#mc').querySelector('input,select,textarea,button')?.focus(); };
  const fermer = () => { $('#modal').hidden = true; };
  $('#mx').onclick = fermer; $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') fermer(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') fermer(); });

  function montrerLogin() { $('#app').hidden = true; $('#login').hidden = false; $('#le').focus(); }
  $('#lf').addEventListener('submit', async (e) => {
    e.preventDefault(); $('#lerr').textContent = '';
    try { await api('/login', { method: 'POST', body: { email: $('#le').value, motdepasse: $('#lp').value } }); $('#lp').value = ''; demarrer(); }
    catch (er) { $('#lerr').textContent = er.message === 'auth' ? '' : er.message; }
  });
  $('#out').onclick = async () => { await api('/logout', { method: 'POST' }).catch(() => {}); montrerLogin(); };
  $$('#tabs button').forEach((b) => b.onclick = () => aller(b.dataset.v));
  function aller(v) { vue = v; $$('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.v === v)); history.replaceState(null, '', '#' + v); VUES[v](); }

  async function demarrer() {
    try { META = await api('/me'); } catch { return; }
    $('#login').hidden = true; $('#app').hidden = false; $('#who').textContent = META.email;
    const v = location.hash.slice(1); aller(VUES[v] ? v : 'tableau');
  }

  const VUES = {
    async tableau() {
      const s = await api('/stats');
      $('#view').innerHTML = `<h1>Tableau de bord</h1><div class="kpis">
<div class="kpi hot" data-v="demandes"><b>${s.demandesNouvelles}</b><span>Nouvelles demandes d'entreprises</span></div>
<div class="kpi hot" data-v="candidatures"><b>${s.candNouvelles}</b><span>Nouvelles candidatures</span></div>
<div class="kpi" data-v="demandes"><b>${s.demandes}</b><span>Demandes au total</span></div>
<div class="kpi" data-v="candidatures"><b>${s.candidatures}</b><span>Candidatures au total</span></div>
<div class="kpi" data-v="offres"><b>${s.offres}</b><span>Offres publiées</span></div>
<div class="kpi" data-v="articles"><b>${s.articles}</b><span>Publications en ligne</span></div></div>
<div class="help">Chaque demande et chaque candidature reçoit un numéro de référence. Changez son statut ici : le demandeur voit le nouveau statut sur la page de suivi du site.</div>`;
      $$('.kpi').forEach((k) => k.onclick = () => aller(k.dataset.v));
    },
    demandes: () => liste('demandes'),
    candidatures: () => liste('candidatures'),
    offres, articles, prestations, reglages, compte,
  };

  // ---------- Demandes et candidatures ----------
  let filtres = {};
  async function liste(seg) {
    const cand = seg === 'candidatures';
    const L = cand ? META.statutsCand : META.statutsDemande;
    const f = filtres[seg] ||= {};
    const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
    const d = await api(`/${seg}?${qs}`);
    const types = cand ? { offre: 'Sur offre', spontanee: 'Spontanée', cv: 'Dépôt de CV' } : META.types;
    $('#view').innerHTML = `<h1>${cand ? 'Candidatures' : 'Demandes des entreprises'}</h1>
<div class="bar"><label class="grow">Recherche<input id="fq" value="${esc(f.q || '')}" placeholder="Nom, société, référence, téléphone…"></label><label>Statut<select id="fs"><option value="">Tous</option>${Object.entries(L).map(([k, v]) => `<option value="${k}"${f.statut === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label><label>Type<select id="ft"><option value="">Tous</option>${Object.entries(types).map(([k, v]) => `<option value="${k}"${f.type === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label><button class="btn" id="fx">Exporter (CSV)</button></div>
${d.items.length ? `<table><thead><tr><th>Référence</th><th>Date</th><th>${cand ? 'Candidat' : 'Demandeur'}</th><th>${cand ? 'Métier / offre' : 'Type / service'}</th><th>Statut</th><th>Contact</th></tr></thead><tbody>${d.items.map((r, i) => `<tr class="click" data-i="${i}" tabindex="0"><td><b>${esc(r.ref)}</b></td><td>${dt(r.created_at)}</td><td>${cand ? esc(`${r.prenom || ''} ${r.nom || ''}`) : esc(r.societe || '') + '<br><span class="muted">' + esc(r.nom || '') + '</span>'}</td><td>${cand ? esc(r.metier || '') + (r.offre ? `<br><span class="muted">${esc(r.offre)}</span>` : `<br><span class="muted">${esc(types[r.mode] || '')}</span>`) : esc(META.types[r.type] || r.type) + (r.service ? `<br><span class="muted">${esc(r.service)}</span>` : '')}</td><td><span class="st ${r.statut}">${esc(L[r.statut] || r.statut)}</span></td><td>${esc(r.tel || '')}<br><span class="muted">${esc(r.email || '')}</span></td></tr>`).join('')}</tbody></table>` : '<div class="empty">Aucun élément pour ces critères.</div>'}`;
    const rel = () => { f.q = $('#fq').value.trim(); f.statut = $('#fs').value; f.type = $('#ft').value; liste(seg); };
    let tq; $('#fq').oninput = () => { clearTimeout(tq); tq = setTimeout(rel, 400); };
    $('#fs').onchange = rel; $('#ft').onchange = rel;
    $('#fx').onclick = () => exporter(seg, d.items, cand, L);
    $$('tr.click').forEach((tr) => { const o = () => fiche(seg, d.items[+tr.dataset.i], L, cand); tr.onclick = o; tr.onkeydown = (e) => { if (e.key === 'Enter') o(); }; });
  }
  function exporter(seg, items, cand, L) {
    const cols = cand ? ['ref', 'created_at', 'prenom', 'nom', 'tel', 'email', 'metier', 'offre', 'statut'] : ['ref', 'created_at', 'type', 'societe', 'nom', 'tel', 'email', 'service', 'statut'];
    const val = (r, c) => c === 'statut' ? L[r.statut] : r[c] ?? '';
    const csv = [cols.join(';'), ...items.map((r) => cols.map((c) => `"${String(val(r, c)).replace(/"/g, '""')}"`).join(';'))].join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' })); a.download = `${seg}-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  }
  function fiche(seg, r, L, cand) {
    const lib = (k) => k.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
    modal(`<h2>${esc(r.ref)}</h2><p class="muted">Reçue le ${dt(r.created_at)}${r.offre ? ` · Offre : ${esc(r.offre)}` : ''}</p>
<dl class="kv">${Object.entries(r.donnees).map(([k, v]) => `<dt>${esc(lib(k))}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
${r.fichiers.length ? `<h3>Documents</h3><div class="files">${r.fichiers.map((f) => `<a class="btn sm" href="/api/admin/fichier?k=${encodeURIComponent(f.cle)}">${esc(f.role)} : ${esc(f.nom)} (${(f.taille / 1048576).toFixed(1)} Mo)</a>`).join('')}</div>` : ''}
<h3>Suivi</h3><ul class="hist">${r.historique.map((h) => `<li>${dt(h.date)} : ${esc(L[h.statut] || h.statut)}${h.par ? ` (${esc(h.par)})` : ''}</li>`).join('')}</ul>
<div class="form"><label>Statut<select id="ms">${Object.entries(L).map(([k, v]) => `<option value="${k}"${r.statut === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
<label>Notes internes (non visibles par le demandeur)<textarea id="mn">${esc(r.notes)}</textarea></label>
<div class="actions"><button class="btn b1" id="msv">Enregistrer</button>${r.tel ? `<a class="btn" href="https://wa.me/${esc(r.tel.replace(/\D/g, '').replace(/^0/, '242'))}" target="_blank" rel="noopener">WhatsApp</a><a class="btn" href="tel:${esc(r.tel)}">Appeler</a>` : ''}${r.email ? `<a class="btn" href="mailto:${esc(r.email)}?subject=${encodeURIComponent('Groupe 7M Services – ' + r.ref)}">E-mail</a>` : ''}<button class="btn del" id="mdel">Supprimer</button></div></div>`);
    $('#msv').onclick = async () => { await api(`/${seg}/${r.id}`, { method: 'PATCH', body: { statut: $('#ms').value, notes: $('#mn').value } }); toast('Enregistré'); fermer(); liste(seg); };
    $('#mdel').onclick = async () => { if (!confirm(`Supprimer définitivement ${r.ref} et ses documents ?`)) return; await api(`/${seg}/${r.id}`, { method: 'DELETE' }); toast('Supprimé'); fermer(); liste(seg); };
  }

  // ---------- Offres d'emploi ----------
  const STO = { brouillon: 'Brouillon', publiee: 'Publiée', pourvue: 'Pourvue', archivee: 'Archivée' };
  async function offres() {
    const d = await api('/offres');
    $('#view').innerHTML = `<h1>Offres d'emploi</h1><div class="bar"><button class="btn b1" id="new">Nouvelle offre</button></div>
<div class="help">Une offre « Publiée » apparaît sur la page Nos offres d'emploi jusqu'à sa date limite. « Pourvue » la garde visible sans formulaire ; « Archivée » la retire du site.</div>
${d.items.length ? `<table><thead><tr><th>Offre</th><th>Statut</th><th>Candidatures</th><th>Date limite</th><th>Lien</th></tr></thead><tbody>${d.items.map((o, i) => `<tr class="click" data-i="${i}" tabindex="0"><td><b>${esc(o.titre)}</b><br><span class="muted">${esc([o.metier, o.lieu, o.contrat].filter(Boolean).join(' · '))}</span></td><td><span class="st ${o.statut}">${STO[o.statut]}</span></td><td>${o.nb_cand}</td><td>${dj(o.date_limite)}</td><td>${o.statut === 'publiee' || o.statut === 'pourvue' ? `<a href="/carrieres/offres/${esc(o.slug)}/" target="_blank" rel="noopener">Voir</a>` : ''}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">Aucune offre. Créez la première avec « Nouvelle offre ».</div>'}`;
    $('#new').onclick = () => editOffre({});
    $$('tr.click').forEach((tr) => { const o = () => editOffre(d.items[+tr.dataset.i]); tr.onclick = (e) => { if (e.target.tagName !== 'A') o(); }; tr.onkeydown = (e) => { if (e.key === 'Enter') o(); }; });
  }
  function editOffre(o) {
    const opt = (arr, v) => arr.map((x) => `<option${x === v ? ' selected' : ''}>${x}</option>`).join('');
    modal(`<h2>${o.id ? 'Modifier l\'offre' : 'Nouvelle offre'}</h2><div class="form">
<label>Titre du poste *<input id="o_titre" value="${esc(o.titre)}" maxlength="160"></label>
<div class="grid2"><label>Métier<input id="o_metier" value="${esc(o.metier)}" list="metiers"></label><label>Lieu<input id="o_lieu" value="${esc(o.lieu || 'Pointe-Noire')}"></label>
<label>Environnement<select id="o_environnement"><option value=""></option>${opt(['Onshore', 'Offshore', 'Onshore et offshore', 'Bureau'], o.environnement)}</select></label><label>Contrat<select id="o_contrat"><option value=""></option>${opt(['CDI', 'CDD', 'Mission', 'Stage'], o.contrat)}</select></label>
<label>Secteur<select id="o_secteur"><option value=""></option>${opt(['Pétrole et gaz', 'Industrie', 'Construction et BTP', 'Énergie', 'Mines', 'Logistique et transport', 'Services aux entreprises', 'Informatique et numérique', 'Communication'], o.secteur)}</select></label><label>Expérience demandée<select id="o_experience"><option value=""></option>${opt(['Débutant accepté', '1 à 3 ans', '3 à 5 ans', '5 à 10 ans', 'Plus de 10 ans'], o.experience)}</select></label>
<label>Niveau d'études<select id="o_etudes"><option value=""></option>${opt(['Sans diplôme exigé', 'CAP / BEP', 'BT / Bac', 'BTS / Bac+2', 'Licence / Bac+3', 'Master / Bac+5', 'Ingénieur'], o.etudes)}</select></label>
<label>Nombre de postes<input id="o_nb_postes" type="number" min="1" value="${esc(o.nb_postes || '')}"></label><label>Date limite<input id="o_date_limite" type="date" value="${esc(o.date_limite || '')}"></label></div>
<datalist id="metiers">${['Électricien', 'Électricien confirmé (electrical senior)', 'Pipefitter', 'Chaudronnier', 'Manœuvre', 'Chauffeur', 'Agent de gardiennage'].map((m) => `<option>${m}</option>`).join('')}</datalist>
<label>Résumé (2 lignes, affiché dans la liste)<input id="o_resume" value="${esc(o.resume)}" maxlength="400"></label>
<label>Description du poste<textarea id="o_description">${esc(o.description)}</textarea></label>
<label>Missions (une par ligne)<textarea id="o_missions">${esc(o.missions)}</textarea></label>
<label>Profil recherché (un point par ligne)<textarea id="o_profil">${esc(o.profil)}</textarea></label>
<label>Conditions (une par ligne)<textarea id="o_conditions">${esc(o.conditions)}</textarea></label>
<label>Statut<select id="o_statut">${Object.entries(STO).map(([k, v]) => `<option value="${k}"${(o.statut || 'brouillon') === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
<div class="actions"><button class="btn b1" id="osv">Enregistrer</button>${o.id ? '<button class="btn del" id="odel">Supprimer</button>' : ''}</div></div>`);
    $('#osv').onclick = async () => {
      const b = {}; ['titre', 'metier', 'lieu', 'environnement', 'contrat', 'secteur', 'experience', 'etudes', 'nb_postes', 'date_limite', 'resume', 'description', 'missions', 'profil', 'conditions', 'statut'].forEach((k) => b[k] = $('#o_' + k).value);
      await api(o.id ? `/offres/${o.id}` : '/offres', { method: o.id ? 'PUT' : 'POST', body: b }); toast('Offre enregistrée'); fermer(); offres();
    };
    if (o.id) $('#odel').onclick = async () => { if (!confirm('Supprimer cette offre ? Les candidatures reçues sont conservées.')) return; await api(`/offres/${o.id}`, { method: 'DELETE' }); fermer(); offres(); };
  }

  // ---------- Actualités ----------
  async function articles() {
    const d = await api('/articles');
    $('#view').innerHTML = `<h1>Actualités et ressources</h1><div class="bar"><button class="btn b1" id="new">Nouvelle publication</button></div>
${d.items.length ? `<table><thead><tr><th>Titre</th><th>Rubrique</th><th>Date</th><th>Statut</th><th>Lien</th></tr></thead><tbody>${d.items.map((a, i) => `<tr class="click" data-i="${i}" tabindex="0"><td><b>${esc(a.titre)}</b></td><td>${esc(META.categories[a.cat])}</td><td>${dj(a.date)}</td><td><span class="st ${a.statut}">${a.statut === 'publie' ? 'Publiée' : 'Brouillon'}</span></td><td>${a.statut === 'publie' ? `<a href="/actualites/${esc(a.slug)}/" target="_blank" rel="noopener">Voir</a>` : ''}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">Aucune publication.</div>'}`;
    $('#new').onclick = () => editArticle({});
    $$('tr.click').forEach((tr) => { const o = () => editArticle(d.items[+tr.dataset.i]); tr.onclick = (e) => { if (e.target.tagName !== 'A') o(); }; tr.onkeydown = (e) => { if (e.key === 'Enter') o(); }; });
  }
  function editArticle(a) {
    modal(`<h2>${a.id ? 'Modifier la publication' : 'Nouvelle publication'}</h2><div class="form">
<label>Titre *<input id="a_titre" value="${esc(a.titre)}" maxlength="200"></label>
<div class="grid2"><label>Rubrique<select id="a_cat">${Object.entries(META.categories).map(([k, v]) => `<option value="${k}"${a.cat === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label><label>Date de publication<input id="a_date" type="date" value="${esc(a.date || new Date().toISOString().slice(0, 10))}"></label><label>Statut<select id="a_statut"><option value="publie"${a.statut !== 'brouillon' ? ' selected' : ''}>Publiée</option><option value="brouillon"${a.statut === 'brouillon' ? ' selected' : ''}>Brouillon</option></select></label></div>
<label>Résumé (affiché dans les listes)<input id="a_resume" value="${esc(a.resume)}" maxlength="400"></label>
<label>Texte * <span class="muted">(une ligne vide entre deux paragraphes ; « ## » au début d'une ligne pour un intertitre ; « - » pour une liste)</span><textarea id="a_corps" style="min-height:300px">${esc(a.corps)}</textarea></label>
<div class="actions"><button class="btn b1" id="asv">Enregistrer</button>${a.id ? '<button class="btn del" id="adel">Supprimer</button>' : ''}</div></div>`);
    $('#asv').onclick = async () => {
      const b = {}; ['titre', 'cat', 'date', 'statut', 'resume', 'corps'].forEach((k) => b[k] = $('#a_' + k).value);
      await api(a.id ? `/articles/${a.id}` : '/articles', { method: a.id ? 'PUT' : 'POST', body: b }); toast('Publication enregistrée'); fermer(); articles();
    };
    if (a.id) $('#adel').onclick = async () => { if (!confirm('Supprimer cette publication ?')) return; await api(`/articles/${a.id}`, { method: 'DELETE' }); fermer(); articles(); };
  }

  // ---------- Prestations ----------
  async function prestations() {
    const d = await api('/prestations');
    $('#view').innerHTML = `<h1>Prestations du catalogue</h1>
<div class="help">Activez une prestation pour la publier : sa fiche, sa place dans les menus, le catalogue et les formulaires apparaissent aussitôt sur le site. Les prestations marquées « À valider » ont été préparées mais ne sont pas encore proposées : publiez-les seulement si la direction confirme que l'entreprise les assure. Le lien « Aperçu » permet de relire une fiche non publiée.</div>
${d.familles.map((f) => `<h2>${esc(f.titre)}</h2>${d.items.filter((s) => s.famille === f.slug).map((s) => `<div class="sw"><div class="t"><b>${esc(s.titre)}</b><small>${s.statutInitial === 'actif' ? 'Prestation assurée' : 'À valider par la direction'} · <a href="${esc(s.url)}" target="_blank" rel="noopener">Aperçu</a></small></div><label class="tog"><input type="checkbox" data-s="${esc(s.slug)}"${s.visible ? ' checked' : ''} aria-label="Publier ${esc(s.titre)}"><span></span></label></div>`).join('')}`).join('')}`;
    $$('input[data-s]').forEach((c) => c.onchange = async () => { try { await api('/prestations', { method: 'PUT', body: { slug: c.dataset.s, visible: c.checked } }); toast(c.checked ? 'Prestation publiée' : 'Prestation masquée'); } catch { c.checked = !c.checked; } });
  }


  // ---------- Réglages : coordonnées, grille tarifaire, assistant ----------
  async function reglages() {
    const d = await api('/reglages'), c = d.coordonnees, t = d.tarifs, a = d.assistant;
    const LIB = { tel1: 'Téléphone principal', tel2: 'Téléphone secondaire', whatsapp: 'Numéro WhatsApp (chiffres seuls, avec indicatif)', email: 'E-mail de contact', adresse: 'Adresse du siège', quartier: 'Quartier et ville', maps: 'Lien Google Maps (https://…)' };
    const ligne = (l = {}) => `<div class="tl"><input class="tm" placeholder="Métier ou prestation" value="${esc(l.metier)}" maxlength="80" aria-label="Métier"><input class="tt" type="number" min="0" step="500" placeholder="Montant en FCFA" value="${esc(l.tarif || '')}" aria-label="Tarif en FCFA"><button class="btn sm del" type="button" aria-label="Retirer la ligne">×</button></div>`;
    $('#view').innerHTML = `<h1>Réglages du site</h1>
<section class="card wide"><h2>Coordonnées affichées sur le site</h2>
<div class="help">Ces coordonnées remplacent automatiquement celles de toutes les pages (en-tête, pied de page, contact, boutons d'appel et WhatsApp), en moins d'une minute après l'enregistrement.</div>
<div class="grid2">${Object.keys(LIB).map((k) => `<label>${LIB[k]}<input id="c_${k}" value="${esc(c[k])}" maxlength="200"><small class="err" id="ce_${k}"></small><small class="muted">Valeur d'origine : ${esc(d.defaut[k])}</small></label>`).join('')}</div>
<div class="actions"><button class="btn b1" id="csv">Enregistrer les coordonnées</button><button class="btn" id="cdef">Revenir aux valeurs d'origine</button></div></section>
<section class="card wide"><h2>Grille tarifaire (facultative)</h2>
<div class="help">Tant que la grille n'est pas publiée, le simulateur de mise à disposition n'affiche aucun montant : il calcule seulement les jours, les effectifs et le planning. Publiez une grille uniquement avec des tarifs validés par la direction. Le site précise toujours qu'il s'agit d'une estimation indicative, hors taxes, à confirmer par devis.</div>
<div class="grid2"><label>Unité<select id="t_unite"><option value="jour"${t.unite !== 'heure' ? ' selected' : ''}>Par jour et par personne</option><option value="heure"${t.unite === 'heure' ? ' selected' : ''}>Par heure et par personne</option></select></label></div>
<div id="tls">${(t.lignes.length ? t.lignes : [{}]).map(ligne).join('')}</div>
<div class="actions"><button class="btn sm" id="tadd" type="button">Ajouter une ligne</button></div>
<label>Note affichée sous l'estimation<input id="t_note" value="${esc(t.note)}" maxlength="400"></label>
<div class="sw"><div class="t"><b>Publier la grille sur le site</b><small>${t.publie ? 'Publiée' : 'Non publiée'}${t.maj ? ' · mise à jour le ' + dt(t.maj) : ''}</small></div><label class="tog"><input type="checkbox" id="t_publie"${t.publie ? ' checked' : ''} aria-label="Publier la grille tarifaire"><span></span></label></div>
<div class="actions"><button class="btn b1" id="tsv">Enregistrer la grille</button></div></section>
<section class="card wide"><h2>Assistant intelligent</h2>
${a.branche ? `<div class="help">Un modèle d'IA est branché sur ce site. Une fois activé, l'assistant répond aux visiteurs à partir des pages publiées uniquement, et les renvoie vers un formulaire quand il ne sait pas.</div>
<div class="sw"><div class="t"><b>Activer l'assistant intelligent</b><small>${a.actif ? 'Actif' : 'Inactif'}</small></div><label class="tog"><input type="checkbox" id="ia"${a.actif ? ' checked' : ''} aria-label="Activer l'assistant intelligent"><span></span></label></div>`
    : `<div class="help">Aucun modèle d'IA n'est branché sur ce site. Les visiteurs disposent de l'assistant d'orientation (questions guidées et recherche dans les pages), qui ne prétend pas être une intelligence artificielle. Pour activer un assistant intelligent, il faut ajouter la liaison Workers AI au déploiement ; l'interrupteur apparaîtra alors ici.</div>`}</section>`;
    $('#tadd').onclick = () => $('#tls').insertAdjacentHTML('beforeend', ligne());
    $('#tls').onclick = (e) => { if (e.target.closest('.del')) e.target.closest('.tl').remove(); };
    const envoyerC = async (vals) => {
      $$('[id^=ce_]').forEach((x) => x.textContent = '');
      try { await api('/coordonnees', { method: 'PUT', body: vals }); toast('Coordonnées enregistrées'); reglages(); }
      catch (er) { const e = er.data?.erreurs || {}; Object.entries(e).forEach(([k, m]) => { const x = $('#ce_' + k); if (x) x.textContent = m; }); }
    };
    $('#csv').onclick = () => envoyerC(Object.fromEntries(Object.keys(LIB).map((k) => [k, $('#c_' + k).value.trim()])));
    $('#cdef').onclick = () => { if (confirm('Remettre les coordonnées d\'origine sur tout le site ?')) envoyerC(d.defaut); };
    $('#tsv').onclick = async () => {
      const lignes = $$('#tls .tl').map((l) => ({ metier: $('.tm', l).value.trim(), tarif: +$('.tt', l).value })).filter((l) => l.metier && l.tarif > 0);
      if ($('#t_publie').checked && !lignes.length) { toast('Ajoutez au moins une ligne avant de publier.'); return; }
      const r = await api('/tarifs', { method: 'PUT', body: { unite: $('#t_unite').value, note: $('#t_note').value, publie: $('#t_publie').checked, lignes } });
      toast(r.publie ? 'Grille publiée' : 'Grille enregistrée (non publiée)'); reglages();
    };
    if (a.branche) $('#ia').onchange = async (e) => { try { await api('/assistant', { method: 'PUT', body: { actif: e.target.checked } }); toast(e.target.checked ? 'Assistant activé' : 'Assistant désactivé'); } catch { e.target.checked = !e.target.checked; } };
  }

  // ---------- Compte ----------
  function compte() {
    $('#view').innerHTML = `<h1>Mon compte</h1><div class="card" style="width:min(480px,100%)"><p class="muted">Connecté en tant que ${esc(META.email)}</p><label>Mot de passe actuel<input id="p1" type="password" autocomplete="current-password"></label><label>Nouveau mot de passe (10 caractères au moins)<input id="p2" type="password" autocomplete="new-password"></label><label>Confirmer<input id="p3" type="password" autocomplete="new-password"></label><p class="err" id="perr"></p><button class="btn b1" id="psv">Changer le mot de passe</button></div>`;
    $('#psv').onclick = async () => {
      $('#perr').textContent = '';
      if ($('#p2').value !== $('#p3').value) { $('#perr').textContent = 'Les deux mots de passe ne correspondent pas.'; return; }
      try { await api('/motdepasse', { method: 'POST', body: { actuel: $('#p1').value, nouveau: $('#p2').value } }); toast('Mot de passe changé'); compte(); } catch (e) { $('#perr').textContent = e.message; }
    };
  }

  demarrer();
})();
