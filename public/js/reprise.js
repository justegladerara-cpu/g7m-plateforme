// Reprise des données 2026 et situation financière : import Excel/CSV (vérifier → confirmer → résultat) et tableau de bord filtrable.
import { $, $$, esc, ic, api, toast, fcfa, nb, dfr, hfr, qs, etat, ETATS } from './commun.js';
import { tableau, entete, moisCourt } from './ui.js';
import { saisie, aller } from './contexte.js';
import { lireTableur } from './tableur.js';
import { barresGroupees } from './graphiques.js';
import { ORIGINE } from './ventes.js';

// ---------- Import ----------
const TYPES = {
  clients: { titre: 'Clients', texte: 'Fiches clients : nom, NIU, RCCM, adresse, ville, téléphone, email, délai de paiement.', ordre: 1 },
  fournisseurs: { titre: 'Fournisseurs', texte: 'Fiches fournisseurs, mêmes colonnes que les clients.', ordre: 2 },
  factures: { titre: 'Factures historiques', texte: 'Factures déjà établies en 2026 : numéro d’origine, date réelle, client, montants et paiement déjà reçu.', ordre: 3 },
  paiements: { titre: 'Paiements historiques', texte: 'Paiements reçus avant la date de reprise sur des factures déjà enregistrées.', ordre: 4 },
  depenses: { titre: 'Dépenses historiques', texte: 'Factures fournisseurs et dépenses déjà traitées, avec leur règlement éventuel.', ordre: 5 },
};
const STATUT_L = { ok: ['valide', 'Prête'], doublon: ['en_attente', 'Doublon : ignorée'], erreur: ['rejete', 'Erreur : ignorée'] };
const badgeL = (s) => `<span class="badge b-${STATUT_L[s]?.[0] || s}">${esc(STATUT_L[s]?.[1] || s)}</span>`;
const LOT = 100;

export async function vueImport(z, { q }) {
  const type = TYPES[q.get('type')] ? q.get('type') : '';
  const historiqueImports = await api('/api/imports');
  z.innerHTML = `${entete('Importer des données', 'Reprenez les données de 2026 depuis Excel ou CSV. Rien n’est enregistré avant votre confirmation, et rien n’est jamais écrasé : une ligne déjà présente est signalée comme doublon et ignorée.')}
    ${saisie() ? '' : `<div class="bandeau">${ic('info')}<span>Consultation seule : l’import demande le droit « Comptabilité : saisie ». Vous pouvez consulter les imports déjà faits.</span></div>`}
    <div class="etapes"><span class="${type ? 'fait' : 'en-cours'}">1. Type de données</span><span class="${type ? 'en-cours' : ''}">2. Fichier et vérification</span><span>3. Confirmation et résultat</span></div>
    <div class="cartes-choix">${Object.entries(TYPES).map(([k, t]) => `<a class="choix-carte ${k === type ? 'actif' : ''}" href="#/compta/import?type=${k}"><b>${esc(t.titre)}</b><small>${esc(t.texte)}</small></a>`).join('')}</div>
    <div id="zimp"></div>
    <div class="carte"><div class="carte-tete"><h2>Imports déjà réalisés</h2></div><div id="thist"></div></div>`;
  tableau($('#thist', z), {
    lignes: historiqueImports, id: 'thi', clic: (i) => aller(`/compta/import/${i.id}`), vide: 'Aucun import pour le moment.', recherche: false,
    colonnes: [{ titre: 'N°', cle: 'id', rendu: (i) => `<b>${i.id}</b>` }, { titre: 'Date', cle: 'created_at', rendu: (i) => hfr(i.created_at) }, { titre: 'Type', cle: 'type', rendu: (i) => esc(TYPES[i.type]?.titre || i.type) },
      { titre: 'Fichier', cle: 'fichier' }, { titre: 'Par', cle: 'par' }, { titre: 'Lignes', cle: 'nb_lignes', num: true }, { titre: 'Enregistrées', cle: 'nb_crees', num: true }, { titre: 'Ignorées', cle: 'nb_ignores', num: true }],
  });
  if (!type) return;
  const zi = $('#zimp', z);
  zi.innerHTML = `<div class="carte pile"><h2>${esc(TYPES[type].titre)}</h2>
    <p>1. Téléchargez le modèle, remplissez la feuille « Données » (une ligne par élément, la notice explique chaque colonne).</p>
    <div class="page-actions"><a class="btn" href="/api/import/modeles/${type}.xlsx" download>${ic('export')}Modèle Excel (.xlsx)</a><a class="btn" href="/api/import/modeles/${type}.csv" download>${ic('export')}Modèle CSV</a></div>
    ${saisie() ? `<p>2. Déposez le fichier rempli : GroupSystem le vérifie ligne par ligne sans rien enregistrer.</p>
    <label class="depot"><input type="file" id="fimp" accept=".xlsx,.csv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"><span>${ic('export')} Choisir le fichier (.xlsx ou .csv)</span></label>
    <p class="err" role="alert" id="erimp"></p>` : ''}</div><div id="zverif"></div>`;
  if (!saisie()) return;
  $('#fimp', zi).onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    $('#erimp', zi).textContent = ''; $('.depot span', zi).textContent = `${f.name} · lecture…`;
    try {
      const { lignes } = await lireTableur(f);
      if (!lignes.length) throw new Error('Aucune ligne de données sous la ligne des titres');
      $('.depot span', zi).textContent = `${f.name} · vérification de ${lignes.length} ligne${lignes.length > 1 ? 's' : ''}…`;
      const v = await api(`/api/import/${type}/verifier`, { method: 'POST', body: { lignes } });
      $('.depot span', zi).textContent = f.name;
      verification($('#zverif', z), type, f.name, lignes, v);
    } catch (x) { $('#erimp', zi).textContent = x.message; $('.depot span', zi).textContent = 'Choisir un autre fichier (.xlsx ou .csv)'; e.target.value = ''; }
  };
}

function verification(z, type, fichier, lignes, v) {
  const t = v.totaux;
  z.innerHTML = `<div class="carte pile"><h2>Vérification</h2>
    <div class="resume"><div><small>Prêtes à enregistrer</small><b class="e">${t.ok}</b></div><div><small>Doublons (ignorés)</small><b>${t.doublons}</b></div><div><small>Erreurs (ignorées)</small><b class="s">${t.erreurs}</b></div><div class="fort"><small>Lignes lues</small><b>${v.lignes.length}</b></div></div>
    ${t.erreurs ? `<div class="bandeau rouge">${ic('alerte')}<span>${t.erreurs} ligne${t.erreurs > 1 ? 's' : ''} en erreur ne ser${t.erreurs > 1 ? 'ont' : 'a'} pas enregistrée${t.erreurs > 1 ? 's' : ''}. Vous pouvez corriger le fichier et le déposer à nouveau, ou enregistrer seulement les lignes prêtes.</span></div>` : ''}
    <div id="tver"></div>
    <p class="err" role="alert" id="erconf"></p>
    <div class="actions"><button class="btn primaire" id="bconf" ${t.ok ? '' : 'disabled'}>${t.ok ? `Enregistrer ${t.ok} ligne${t.ok > 1 ? 's' : ''}` : 'Aucune ligne à enregistrer'}</button></div>
    <div class="progres-barre" id="prog" hidden><i></i><span></span></div></div>`;
  tableau($('#tver', z), {
    lignes: v.lignes, id: 'tv', vide: 'Aucune ligne.',
    filtres: [{ cle: 'statut', titre: 'Statut', options: [['', 'Toutes'], ['ok', 'Prêtes'], ['doublon', 'Doublons'], ['erreur', 'Erreurs']], test: (x, s) => x.statut === s }],
    colonnes: [
      { titre: 'Ligne', cle: 'n', num: true }, { titre: 'Statut', cle: 'statut', rendu: (x) => badgeL(x.statut) },
      { titre: 'Contenu', cle: 'resume', rendu: (x) => esc(x.resume) },
      { titre: 'Remarques', texte: (x) => [...x.messages, ...x.actions].join(' '), rendu: (x) => [...x.messages.map((m) => `<small class="bloc ${x.statut === 'erreur' ? 's' : ''}">${esc(m)}</small>`), ...x.actions.map((a) => `<small class="bloc">${ic('plus')}${esc(a)}</small>`)].join('') },
    ],
  });
  $('#bconf', z).onclick = async () => {
    const b = $('#bconf', z); b.disabled = true; b.classList.add('occupe');
    const prog = $('#prog', z); prog.hidden = false;
    const avance = (k, texte) => { $('i', prog).style.width = `${Math.round(k * 100)}%`; $('span', prog).textContent = texte; };
    let importId = 0, res;
    try {
      for (let i = 0; i < lignes.length; i += LOT) {
        avance(i / lignes.length, `Enregistrement : lignes ${i + 1} à ${Math.min(i + LOT, lignes.length)} sur ${lignes.length}…`);
        res = await api(`/api/import/${type}/confirmer`, { method: 'POST', body: { lignes: lignes.slice(i, i + LOT), fichier, import_id: importId || undefined, dernier: i + LOT >= lignes.length } });
        importId = res.import_id;
      }
      // Écritures comptables de la reprise : passées par petits paquets.
      for (let k = 0; k < 200; k++) { avance(0.95, 'Passation des écritures comptables…'); const s = await api('/api/compta/synchroniser', { method: 'POST', body: {} }); if (!s.ecritures) break; }
      avance(1, 'Terminé');
      toast(`Import n° ${importId} : ${res.totaux.ok} ligne${res.totaux.ok > 1 ? 's' : ''} enregistrée${res.totaux.ok > 1 ? 's' : ''}`);
      aller(`/compta/import/${importId}`);
    } catch (x) {
      $('#erconf', z).textContent = `${x.message}${importId ? ` · Les lots déjà confirmés sont enregistrés (import n° ${importId}). Déposez à nouveau le fichier : les lignes déjà enregistrées seront reconnues comme doublons.` : ''}`;
      b.classList.remove('occupe');
    }
  };
}

export async function vueImportDetail(z, { args }) {
  const i = await api(`/api/imports/${+args[0]}`);
  const lien = { factures: '/compta/factures', paiements: '/compta/paiements', clients: '/compta/clients', fournisseurs: '/compta/fournisseurs', depenses: '/compta/fournisseurs-factures' }[i.type];
  z.innerHTML = `<a class="retour" href="#/compta/import">${ic('retour')}Importer des données</a>
    ${entete(`Import n° ${i.id} · ${TYPES[i.type]?.titre || i.type}`, `Fichier « ${esc(i.fichier)} », importé le ${esc(hfr(i.created_at))} par ${esc(i.par || '')}. Chaque élément créé porte la mention « historique » et le numéro de cet import.`, `<a class="btn primaire" href="#${lien}">Voir les données</a>`)}
    <div class="resume"><div><small>Enregistrées</small><b class="e">${i.nb_crees}</b></div><div><small>Doublons ignorés</small><b>${i.resultat.filter((x) => x.statut === 'doublon').length}</b></div><div><small>Erreurs ignorées</small><b class="s">${i.resultat.filter((x) => x.statut === 'erreur').length}</b></div><div class="fort"><small>Lignes</small><b>${i.nb_lignes}</b></div></div>
    <div class="carte" id="tres"></div>`;
  tableau($('#tres', z), {
    lignes: i.resultat, id: 'tr', vide: 'Aucune ligne.',
    filtres: [{ cle: 'statut', titre: 'Statut', options: [['', 'Toutes'], ['ok', 'Enregistrées'], ['doublon', 'Doublons'], ['erreur', 'Erreurs']], test: (x, s) => x.statut === s }],
    colonnes: [
      { titre: 'Ligne', cle: 'n', num: true }, { titre: 'Résultat', cle: 'statut', rendu: (x) => (x.statut === 'ok' ? '<span class="badge b-valide">Enregistrée</span>' : badgeL(x.statut)) },
      { titre: 'Contenu', cle: 'resume' },
      { titre: 'Remarques', texte: (x) => [...x.messages, ...(x.actions || [])].join(' '), rendu: (x) => [...x.messages, ...(x.actions || [])].map((m) => `<small class="bloc">${esc(m)}</small>`).join('') },
    ],
  });
}

// ---------- Situation financière ----------
const TYPES_OP = { facture: 'Facture client', paiement: 'Paiement reçu', facture_fournisseur: 'Facture fournisseur', reglement: 'Règlement fournisseur', depense: 'Dépense de caisse' };
const MOIS_L = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const lienOp = (o) => ({ facture: `/compta/factures/${o.id}`, paiement: `/compta/factures/${o.lien}`, facture_fournisseur: `/compta/fournisseurs-factures/${o.id}`, reglement: `/compta/fournisseurs-factures/${o.lien}`, depense: `/compta/pieces/${o.id}` }[o.type]);

export async function vueSituation(z, { q }) {
  const annee = q.get('annee') || String(new Date().getFullYear());
  const f = { annee, mois: q.get('mois') || '', client_id: q.get('client_id') || '', fournisseur_id: q.get('fournisseur_id') || '' };
  const [s, clients, frs] = await Promise.all([api(`/api/situation?${qs(f)}`), api('/api/clients'), api('/api/fournisseurs')]);
  const annees = Array.from({ length: new Date().getFullYear() - 2025 + 1 }, (_, i) => String(new Date().getFullYear() - i));
  const sel = (id, lib, opts, v) => `<label class="filtre"><span>${esc(lib)}</span><select id="${id}">${opts.map(([k, t]) => `<option value="${esc(k)}" ${String(k) === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  z.innerHTML = `${entete('Situation financière', `Du ${dfr(s.du)} au ${dfr(s.au)}. Factures historiques (antérieures au ${dfr(s.date_reprise)}) et opérations saisies dans GroupSystem, chacune comptée une seule fois.`, '<button class="btn" id="bimp">' + ic('imprimer') + 'Imprimer</button>')}
    <div class="carte tb-outils">${sel('fa', 'Année', annees.map((y) => [y, y]), annee)}${sel('fm', 'Mois', [['', "Toute l'année"], ...MOIS_L.map((m, i) => [String(i + 1), m])], f.mois)}
      ${sel('fc', 'Client', [['', 'Tous'], ...clients.map((c) => [c.id, c.nom])], f.client_id)}${sel('ff', 'Fournisseur', [['', 'Tous'], ...frs.map((c) => [c.id, c.nom])], f.fournisseur_id)}</div>
    <div class="kpis">
      <div class="kpi"><small>Total facturé</small><b>${fcfa(s.ventes.total)}</b><span>${s.ventes.nb_nouvelles + s.ventes.nb_historiques} factures</span></div>
      <div class="kpi"><small>Dont émis dans GroupSystem</small><b>${fcfa(s.ventes.nouvelles)}</b><span>${s.ventes.nb_nouvelles} factures</span></div>
      <div class="kpi"><small>Dont historique (reprise)</small><b>${fcfa(s.ventes.historiques)}</b><span>${s.ventes.nb_historiques} factures</span></div>
      <div class="kpi"><small>Encaissements</small><b class="e">${fcfa(s.encaissements.total)}</b><span>dont historiques ${fcfa(s.encaissements.historiques)}</span></div>
      <div class="kpi"><small>Impayés de la période</small><b class="s">${fcfa(s.impayes.total)}</b><span>${s.impayes.nb} factures · ${fcfa(s.impayes.en_retard)} en retard</span></div>
      <div class="kpi"><small>Dépenses</small><b>${fcfa(s.depenses.total)}</b><span>factures fournisseurs ${fcfa(s.depenses.factures_fournisseurs)} · caisse ${fcfa(s.depenses.caisse)}</span></div>
      <div class="kpi"><small>Trésorerie actuelle</small><b>${fcfa(s.tresorerie.total)}</b><span>caisse ${fcfa(s.tresorerie.caisse)} · banques ${fcfa(s.tresorerie.banques)}</span></div>
      <div class="kpi"><small>Créances clients</small><b>${fcfa(s.creances)}</b><span>tout ce qui reste dû, à ce jour</span></div>
      <div class="kpi"><small>Dettes fournisseurs</small><b>${fcfa(s.dettes)}</b><span>tout ce qui reste à régler, à ce jour</span></div>
    </div>
    <div class="carte"><div class="carte-tete"><h2>Facturé et dépensé, mois par mois (${esc(annee)})</h2><span class="legende"><i style="background:#3A6BC0"></i>Facturé <i style="background:#F36B12"></i>Dépenses</span></div><div id="gsit"></div></div>
    <div class="carte"><div class="carte-tete"><h2>Opérations de la période</h2></div><div id="tops"></div></div>`;
  const allerF = () => aller(`/compta/situation?${qs({ annee: $('#fa', z).value, mois: $('#fm', z).value, client_id: $('#fc', z).value, fournisseur_id: $('#ff', z).value })}`);
  $$('select', $('.tb-outils', z)).forEach((x) => (x.onchange = allerF));
  $('#bimp', z).onclick = () => window.print();
  barresGroupees($('#gsit', z), s.serie.map((m) => ({ etiquette: moisCourt(m.mois), e: m.nouv + m.hist, s: m.depenses })), { titreBulle: (p) => p.etiquette });
  const statuts = [...new Set(s.operations.map((o) => o.statut))];
  tableau($('#tops', z), {
    lignes: s.operations, id: 'to', clic: (o) => { const l = lienOp(o); if (l) aller(l); }, vide: 'Aucune opération sur cette période.',
    filtres: [
      { cle: 'type', titre: "Type d'opération", options: [['', 'Tous'], ...Object.entries(TYPES_OP)], test: (o, v) => o.type === v },
      { cle: 'origine', titre: 'Origine', options: [['', 'Toutes'], ['nouvelle', 'Saisies dans GroupSystem'], ['historique', 'Historiques']], test: (o, v) => o.origine === v },
      { cle: 'statut', titre: 'Statut de paiement', options: [['', 'Tous'], ...statuts.map((x) => [x, ETATS[x] || { impayee: 'Impayée', encaisse: 'Encaissé', regle: 'Réglé' }[x] || x])], test: (o, v) => o.statut === v },
    ],
    colonnes: [
      { titre: 'Date', cle: 'date', rendu: (o) => dfr(o.date) },
      { titre: 'Type', cle: 'type', texte: (o) => TYPES_OP[o.type], rendu: (o) => esc(TYPES_OP[o.type] || o.type) },
      { titre: 'N°', cle: 'numero', rendu: (o) => `<b>${esc(o.numero || '')}</b> ${ORIGINE(o.origine)}` },
      { titre: 'Tiers', cle: 'tiers' }, { titre: 'Libellé', cle: 'libelle' },
      { titre: 'Montant', cle: 'montant', num: true, rendu: (o) => nb(o.montant) },
      { titre: 'Reste', cle: 'reste', num: true, rendu: (o) => (o.reste ? `<b>${nb(o.reste)}</b>` : '') },
      { titre: 'Statut', cle: 'statut', rendu: (o) => etat(o.statut, ETATS[o.statut] || { impayee: 'Impayée', encaisse: 'Encaissé', regle: 'Réglé' }[o.statut]) },
      { titre: 'Saisi par', cle: 'par', rendu: (o) => `${esc(o.par || '')}<small class="bloc">${hfr(o.created_at)}</small>` },
    ],
  });
}
