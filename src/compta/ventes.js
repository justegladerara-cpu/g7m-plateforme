// Ventes et achats : clients, fournisseurs, factures clients, paiements reçus, factures fournisseurs, règlements, dépenses.
import { err, q, str, entier, dateValide, lireCorps, json, nowIso, audit, a, params, exiger, exigerLecture, exigerSaisie, confirmer, evenement, evenements, dateReprise } from '../core.js';
import { aujourdhui } from '../lib.js';
import { synchroniser } from './ecritures.js';
import { avis, donnerAvis, sceller } from './approbations.js';
import { banque, insererOperation, insererCheque, annulerOperationsDe } from './tresorerie.js';
import { creerDocumentDepuis, insererMouvement } from '../caisse.js';

export const MODES = { especes: 'Espèces', cheque: 'Chèque', virement: 'Virement bancaire', mobile_money: 'Mobile Money', carte: 'Carte bancaire', autre: 'Autre' };
const plusJours = (d, n) => new Date(Date.parse(d) + n * 86400e3).toISOString().slice(0, 10);

// ---------- Tiers ----------
const normNom = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export { normNom };

async function listeTiers(c, type) {
  exigerLecture(c);
  const champ = type === 'client'
    ? `(SELECT COALESCE(SUM(total_ttc-montant_paye),0) FROM factures f WHERE f.client_id=t.id AND f.statut='emise') AS solde,
       (SELECT COUNT(*) FROM factures f WHERE f.client_id=t.id AND f.statut<>'brouillon') AS nb_factures,
       (SELECT COALESCE(SUM(total_ttc),0) FROM factures f WHERE f.client_id=t.id AND f.statut='emise') AS facture`
    : `(SELECT COALESCE(SUM(total_ttc-montant_regle),0) FROM factures_fournisseurs f WHERE f.fournisseur_id=t.id AND f.statut='validee') AS solde,
       (SELECT COUNT(*) FROM factures_fournisseurs f WHERE f.fournisseur_id=t.id) AS nb_factures,
       (SELECT COALESCE(SUM(total_ttc),0) FROM factures_fournisseurs f WHERE f.fournisseur_id=t.id AND f.statut='validee') AS facture`;
  const { results } = await q(c, `SELECT t.*, ${champ} FROM tiers t WHERE t.type=? ORDER BY t.actif DESC, t.nom COLLATE NOCASE`, type).all();
  return json(results);
}

// Contrôle et mise en forme d'une fiche client ou fournisseur (saisie, modification, import).
export function preparerTiers(b, type) {
  const nom = str(b.nom, 150);
  if (!nom) err(400, 'Indiquez le nom');
  const email = str(b.email, 150);
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) err(400, 'Adresse email invalide');
  return {
    nom, niu: str(b.niu, 40), rccm: str(b.rccm, 60), adresse: str(b.adresse, 250), ville: str(b.ville, 80), telephone: str(b.telephone, 60), email,
    contact: str(b.contact, 150), delai_paiement: entier(b.delai_paiement === '' || b.delai_paiement == null ? (type === 'client' ? 45 : 30) : b.delai_paiement, 'Délai de paiement', { max: 365 }),
    notes: str(b.notes, 500), actif: b.actif === undefined ? 1 : (b.actif ? 1 : 0),
  };
}
// Fiche déjà existante avec le même nom (sans accents ni ponctuation) ou le même NIU.
export async function doublonTiers(c, type, v, saufId = 0) {
  const { results } = await q(c, 'SELECT id, code, nom, niu FROM tiers WHERE type=? AND id<>?', type, saufId).all();
  const n = normNom(v.nom);
  return results.find((t) => normNom(t.nom) === n || (v.niu && t.niu && t.niu.replace(/\s/g, '').toUpperCase() === v.niu.replace(/\s/g, '').toUpperCase())) || null;
}
export async function insererTiers(c, type, v, { import_id = null } = {}) {
  const pref = type === 'client' ? 'CLI' : 'FRS';
  for (let i = 0; i < 5; i++) {
    try {
      const r = await q(c, `INSERT INTO tiers (type,code,compte,nom,niu,rccm,adresse,ville,telephone,email,contact,delai_paiement,notes,actif,import_id,created_by,created_at)
        SELECT ?, printf('${pref}-%04d', COALESCE((SELECT MAX(CAST(substr(code,5) AS INTEGER)) FROM tiers WHERE type=?),0)+1), ?, ?,?,?,?,?,?,?,?,?,?,?,?,?,? RETURNING id, code`,
      type, type, type === 'client' ? '411' : '401', v.nom, v.niu, v.rccm, v.adresse, v.ville, v.telephone, v.email, v.contact, v.delai_paiement, v.notes, v.actif, import_id, c.user.id, nowIso()).first();
      await evenement(c, 'tiers', r.id, import_id ? 'fiche_importee' : 'fiche_creee', v.nom);
      await audit(c, `${type}_cree`, r.code, v.nom);
      return r;
    } catch (e) { if (!String(e).includes('UNIQUE')) throw e; }
  }
  err(500, 'Impossible d’attribuer un code à la fiche');
}
async function enregistrerTiers(c, type, id) {
  exigerSaisie(c);
  const b = await lireCorps(c);
  const v = preparerTiers(b, type);
  const dbl = await doublonTiers(c, type, v, id || 0);
  if (dbl && !b.forcer) err(409, `Une fiche existe déjà : ${dbl.code} · ${dbl.nom}${dbl.niu ? ` (NIU ${dbl.niu})` : ''}. Ouvrez-la plutôt que d’en créer une seconde.`, { code: 'doublon', doublon: dbl });
  if (id) {
    const t = await q(c, 'SELECT * FROM tiers WHERE id=? AND type=?', id, type).first();
    if (!t) err(404, 'Fiche introuvable');
    const changes = Object.entries(v).filter(([k, x]) => String(t[k] ?? '') !== String(x)).map(([k, x]) => `${k} : « ${t[k] ?? ''} » → « ${x} »`);
    await q(c, `UPDATE tiers SET ${Object.keys(v).map((k) => `${k}=?`).join(',')} WHERE id=?`, ...Object.values(v), id).run();
    if (changes.length) await evenement(c, 'tiers', id, 'fiche_modifiee', changes.join(' ; '));
    await audit(c, `${type}_modifie`, t.code, v.nom);
    return json({ ok: true, id, code: t.code });
  }
  return json(await insererTiers(c, type, v), 201);
}

// Fiche complète : coordonnées, factures, paiements, totaux, historique et documents.
async function ficheTiers(c, type, id) {
  exigerLecture(c);
  const t = await q(c, 'SELECT * FROM tiers WHERE id=? AND type=?', id, type).first();
  if (!t) err(404, 'Fiche introuvable');
  const jour = aujourdhui();
  let factures, paiements;
  if (type === 'client') {
    factures = (await q(c, `SELECT f.id, f.numero, f.origine, f.date_emission AS date, f.date_echeance, f.objet, f.total_ttc, f.montant_paye AS paye, f.total_ttc-f.montant_paye AS reste,
      f.statut, ${SQL_ETAT} AS etat, f.created_at FROM factures f WHERE f.client_id=?2 ORDER BY f.date_emission DESC, f.id DESC`, jour, id).all()).results;
    paiements = (await q(c, `SELECT p.id, p.numero, p.origine, p.date, p.montant, p.mode, p.reference, p.annule, p.facture_id, f.numero AS facture, p.created_at
      FROM paiements p JOIN factures f ON f.id=p.facture_id WHERE p.client_id=? ORDER BY p.date DESC, p.id DESC`, id).all()).results;
  } else {
    factures = (await q(c, `SELECT f.id, f.numero, f.reference, f.origine, f.date_facture AS date, f.date_echeance, f.nature AS objet, f.total_ttc, f.montant_regle AS paye,
      f.total_ttc-f.montant_regle AS reste, f.statut, ${SQL_ETAT_FF} AS etat, f.created_at FROM factures_fournisseurs f WHERE f.fournisseur_id=?2 ORDER BY f.date_facture DESC, f.id DESC`, jour, id).all()).results;
    paiements = (await q(c, `SELECT r.id, r.numero, r.origine, r.date, r.montant, r.mode, r.reference, r.annule, r.facture_ff_id AS facture_id, f.reference AS facture, r.created_at
      FROM reglements r JOIN factures_fournisseurs f ON f.id=r.facture_ff_id WHERE r.fournisseur_id=? ORDER BY r.date DESC, r.id DESC`, id).all()).results;
  }
  const actives = factures.filter((f) => (type === 'client' ? f.statut === 'emise' : f.statut === 'validee'));
  const totaux = {
    facture: actives.reduce((s, f) => s + f.total_ttc, 0),
    encaisse: paiements.filter((p) => !p.annule).reduce((s, p) => s + p.montant, 0),
    reste: actives.reduce((s, f) => s + f.reste, 0),
    impayees: actives.filter((f) => f.reste > 0).length,
    en_retard: actives.filter((f) => f.reste > 0 && f.date_echeance < jour).length,
    historique: actives.filter((f) => f.origine === 'historique').reduce((s, f) => s + f.total_ttc, 0),
  };
  const cible = type === 'client' ? 'facture' : 'ff';
  const ids = factures.map((f) => f.id);
  const { results: fichiers } = await q(c, `SELECT id, nom, mime, taille, categorie, cible_type, cible_id, cible_libelle, created_at FROM fichiers WHERE retire=0
    AND (tiers=? ${ids.length ? `OR (cible_type='${cible}' AND cible_id IN (${ids.join(',')}))` : ''}) ORDER BY id DESC LIMIT 500`, t.nom).all();
  const histo = [
    ...(await evenements(c, 'tiers', id)).map((e) => ({ ...e, objet: 'Fiche' })),
    ...(await evenements(c, type === 'client' ? 'facture' : 'ff', ids)).map((e) => ({ ...e, objet: factures.find((f) => f.id === e.cible_id)?.numero || 'Facture' })),
  ];
  // Créations et paiements antérieurs au suivi détaillé : ajoutés seulement s'ils n'ont pas déjà leur propre trace.
  const deja = (txt) => histo.some((e) => String(e.detail || '').includes(txt));
  for (const f of factures) if (!(f.origine === 'historique' && histo.some((e) => e.cible_id === f.id && /^historique_(saisie|importee)$/.test(e.action))) && !histo.some((e) => e.cible_id === f.id && e.action === 'brouillon_cree'))
    histo.push({ at: f.created_at, action: f.origine === 'historique' ? 'facture_historique' : 'facture', detail: `${f.numero || 'Brouillon'} du ${f.date} · ${f.total_ttc} FCFA`, objet: f.numero || 'Brouillon' });
  for (const p of paiements) if (!deja(p.numero) && !(p.origine === 'historique' && deja(`Paiement du ${p.date}`)))
    histo.push({ at: p.created_at, action: p.annule ? 'paiement_annule' : p.origine === 'historique' ? 'paiement_historique' : 'paiement', detail: `${p.numero} du ${p.date} · ${p.montant} FCFA · facture ${p.facture || ''}`, objet: p.numero });
  histo.sort((x, y) => (x.at < y.at ? 1 : -1));
  return json({ tiers: t, factures, paiements, totaux, fichiers, historique: histo });
}

export async function tiers(c, id, type) {
  const t = await q(c, 'SELECT * FROM tiers WHERE id=? AND type=?', id, type).first();
  if (!t) err(400, type === 'client' ? 'Choisissez un client' : 'Choisissez un fournisseur');
  if (!t.actif) err(400, 'Cette fiche est désactivée');
  return t;
}
export async function taxe(c, code) {
  const x = await q(c, 'SELECT * FROM taxes WHERE code=?', str(code, 10) || 'EXO').first();
  if (!x || !x.actif) err(400, 'Taxe inconnue ou désactivée');
  return x;
}

// ---------- Factures clients ----------
const SQL_ETAT = `CASE WHEN f.statut='emise' AND f.montant_paye>=f.total_ttc THEN 'payee'
  WHEN f.statut='emise' AND f.date_echeance<?1 THEN 'en_retard'
  WHEN f.statut='emise' AND f.montant_paye>0 THEN 'partiellement_payee' ELSE f.statut END`;

async function listeFactures(c) {
  exigerLecture(c);
  const { results } = await q(c, `SELECT f.id, f.numero, f.origine, f.client_id, t.nom AS client, f.date_emission, f.date_echeance, f.objet, f.reference_client, f.total_ht, f.total_ttc, f.montant_paye,
    f.total_ttc - f.montant_paye AS reste, f.statut, ${SQL_ETAT} AS etat, f.requis, f.tour, f.created_by, f.created_at, f.etabli_par,
    (SELECT COUNT(*) FROM approbations ap WHERE ap.cible_type='FAC' AND ap.cible_id=f.id AND ap.tour=f.tour AND ap.decision='valide') AS nb_valid,
    (SELECT COUNT(*) FROM approbations ap WHERE ap.cible_type='FAC' AND ap.cible_id=f.id AND ap.tour=f.tour AND ap.user_id=?2) AS deja_vote
    FROM factures f JOIN tiers t ON t.id=f.client_id ORDER BY f.date_emission DESC, f.id DESC LIMIT 5000`, aujourdhui(), c.user.id).all();
  return json(results);
}

export async function chargerFacture(c, id) {
  const f = await q(c, `SELECT f.*, ${SQL_ETAT} AS etat, t.nom AS client, t.code AS client_code, t.niu AS client_niu, t.rccm AS client_rccm, t.adresse AS client_adresse,
    t.telephone AS client_telephone, t.email AS client_email FROM factures f JOIN tiers t ON t.id=f.client_id WHERE f.id=?2`, aujourdhui(), id).first();
  if (!f) err(404, 'Facture introuvable');
  f.reste = f.total_ttc - f.montant_paye;
  f.lignes = (await q(c, 'SELECT * FROM facture_lignes WHERE facture_id=? ORDER BY ordre', id).all()).results;
  f.paiements = (await q(c, `SELECT p.*, d.numero AS recu_numero, d.code AS recu_code, b.nom AS banque_nom, ch.numero AS cheque_numero, ch.statut AS cheque_statut
    FROM paiements p LEFT JOIN documents d ON d.id=p.recu_id LEFT JOIN banques b ON b.id=p.banque_id LEFT JOIN cheques ch ON ch.id=p.cheque_id
    WHERE p.facture_id=? ORDER BY p.date, p.id`, id).all()).results;
  f.validations = await avis(c, 'FAC', id, f.tour);
  f.evenements = await evenements(c, 'facture', id);
  return f;
}
// Contenu scellé (empreinte) : les remises n'y figurent que si elles existent, pour que les factures déjà émises restent vérifiables.
export const contenuFacture = (f) => ({
  numero: f.numero, client: f.client, client_niu: f.client_niu, date_emission: f.date_emission, date_echeance: f.date_echeance, objet: f.objet,
  lignes: f.lignes.map((l) => (l.remise_pct ? [l.designation, l.quantite, l.unite, l.prix_unitaire, l.remise_pct, l.montant_ht] : [l.designation, l.quantite, l.unite, l.prix_unitaire, l.montant_ht])),
  ...(f.remise ? { remise: f.remise } : {}), taxe: f.taxe, taux: f.taux,
  total_ht: f.total_ht, total_taxes: f.total_taxes, total_ttc: f.total_ttc, etabli_par: f.etabli_par,
  validations: f.validations.filter((v) => v.decision === 'valide').map((v) => ({ nom: v.nom, fonction: v.fonction, at: v.at })),
});

// Lignes, remises et totaux : HT ligne = quantité × prix × (1 − remise %), puis remise globale en FCFA, puis taxe sur le net.
export function calculerFacture(b, tauxTaxe) {
  const brut = Array.isArray(b.lignes) ? b.lignes : [];
  if (!brut.length) err(400, 'Ajoutez au moins une ligne');
  if (brut.length > 60) err(400, 'Soixante lignes au maximum');
  const lignes = brut.map((l, i) => {
    const designation = str(l.designation, 300);
    if (!designation) err(400, `Ligne ${i + 1} : désignation manquante`);
    const quantite = Number(String(l.quantite ?? 1).replace(',', '.').replace(/\s/g, '') || 1);
    if (!(quantite > 0 && quantite < 1e7)) err(400, `Ligne ${i + 1} : quantité invalide`);
    const pu = entier(l.prix_unitaire, `Ligne ${i + 1} : prix`, { min: 0 });
    const r = Number(String(l.remise_pct ?? 0).replace(',', '.').replace('%', '').trim() || 0);
    if (!(r >= 0 && r <= 100)) err(400, `Ligne ${i + 1} : remise invalide (entre 0 et 100 %)`);
    return { designation, quantite, unite: str(l.unite, 20), pu, remise_pct: r, ht: Math.round(quantite * pu * (1 - r / 100)) };
  });
  const sousTotal = lignes.reduce((s, l) => s + l.ht, 0);
  const remise = entier(b.remise || 0, 'Remise globale', { min: 0 });
  if (remise > sousTotal) err(400, 'La remise globale dépasse le total des lignes');
  const ht = sousTotal - remise;
  if (ht <= 0) err(400, 'Le montant de la facture doit être positif');
  const tva = Math.round((ht * tauxTaxe) / 100);
  return { lignes, sousTotal, remise, ht, tva, ttc: ht + tva };
}

// Contrôle commun aux nouvelles factures et aux factures historiques (saisie et import).
export async function preparerFacture(c, b, { historique = false, sauf = 0 } = {}) {
  const client = await tiers(c, entier(b.client_id, 'Client', { min: 1 }), 'client');
  const p = await params(c);
  const reprise = await dateReprise(c);
  const date = b.date_emission ? dateValide(b.date_emission, "Date de la facture") : aujourdhui();
  let numero = null;
  if (historique) {
    numero = str(b.numero, 40);
    if (!numero) err(400, 'Indiquez le numéro d’origine de la facture (celui imprimé sur la facture papier)');
    if (date > aujourdhui()) err(400, 'Une facture historique ne peut pas être datée dans le futur');
    const dbl = await q(c, 'SELECT id, numero FROM factures WHERE lower(trim(numero))=lower(?) AND id<>?', numero, sauf).first();
    if (dbl) err(409, `La facture n° ${dbl.numero} est déjà enregistrée`, { code: 'doublon', doublon: dbl });
  } else if (date < reprise) {
    err(400, `Une facture datée d’avant le ${reprise.split('-').reverse().join('/')} a déjà été établie hors du logiciel : enregistrez-la comme « facture historique », avec son numéro d’origine.`);
  }
  const delai = client.delai_paiement || Number(p.facture_delai || 45);
  const echeance = b.date_echeance ? dateValide(b.date_echeance, "Date d'échéance") : plusJours(date, delai);
  if (echeance < date) err(400, "L'échéance ne peut pas précéder la date de la facture");
  const x = await taxe(c, b.taxe);
  const t = calculerFacture(b, x.taux);
  const compteProduit = str(b.compte_produit, 10) || '706';
  if (!/^7\d{2,7}$/.test(compteProduit) || !(await q(c, 'SELECT 1 FROM comptes WHERE numero=?', compteProduit).first())) err(400, 'Choisissez un compte de produit (classe 7)');
  return { client, numero, date, echeance, x, t, compteProduit, objet: str(b.objet, 300), reference_client: str(b.reference_client, 100), conditions: str(b.conditions, 500) || p.facture_conditions || '' };
}

async function ecrireLignes(c, fid, lignes) {
  await c.env.DB.batch(lignes.map((l, i) => q(c, 'INSERT INTO facture_lignes (facture_id,ordre,designation,quantite,unite,prix_unitaire,montant_ht,remise_pct) VALUES (?,?,?,?,?,?,?,?)', fid, i + 1, l.designation, l.quantite, l.unite, l.pu, l.ht, l.remise_pct)));
}

// Facture historique : déjà établie (sur papier) avant ou hors du logiciel. Elle garde son numéro et sa date, n'entre pas
// dans le circuit d'émission et ne reçoit pas de code de vérification. Elle est enregistrée telle quelle, à la date du jour de saisie.
export async function insererFactureHistorique(c, v, { import_id = null } = {}) {
  const fid = await q(c, `INSERT INTO factures (numero,origine,client_id,date_emission,date_echeance,objet,reference_client,conditions,compte_produit,taxe,taux,remise,total_ht,total_taxes,total_ttc,statut,requis,import_id,created_by,etabli_par,created_at)
    VALUES (?,'historique',?,?,?,?,?,?,?,?,?,?,?,?,?,'emise',0,?,?,?,?) RETURNING id`, v.numero, v.client.id, v.date, v.echeance, v.objet, v.reference_client, v.conditions, v.compteProduit,
  v.x.code, v.x.taux, v.t.remise, v.t.ht, v.t.tva, v.t.ttc, import_id, c.user.id, c.user.nom, nowIso()).first('id');
  await ecrireLignes(c, fid, v.t.lignes);
  await evenement(c, 'facture', fid, import_id ? 'historique_importee' : 'historique_saisie', `Facture n° ${v.numero} du ${v.date} (${v.t.ttc} FCFA), saisie a posteriori${import_id ? ` par l’import n° ${import_id}` : ''}`);
  await audit(c, 'facture_historique', v.numero, { client: v.client.nom, ttc: v.t.ttc, date: v.date, import_id });
  return fid;
}

async function enregistrerFacture(c, id) {
  exigerSaisie(c);
  const b = await lireCorps(c);
  const actuelle = id ? await q(c, 'SELECT statut, origine, numero, total_ttc, date_emission, client_id FROM factures WHERE id=?', id).first() : null;
  if (id && !actuelle) err(404, 'Facture introuvable');
  const historique = actuelle ? actuelle.origine === 'historique' : !!b.historique;
  const v = await preparerFacture(c, b, { historique, sauf: id || 0 });
  if (!id && historique) {
    const fid = await insererFactureHistorique(c, v);
    // « Déjà payée » : paiement historique saisi avec la facture.
    if (b.paiement && entier(b.paiement.montant || 0, 'Montant payé') > 0) await insererPaiementHistorique(c, await preparerPaiementHistorique(c, await chargerFacture(c, fid), b.paiement));
    await synchroniser(c);
    return json(await chargerFacture(c, fid), 201);
  }
  const vals = [v.client.id, v.date, v.echeance, v.objet, v.reference_client, v.conditions, v.compteProduit, v.x.code, v.x.taux, v.t.remise, v.t.ht, v.t.tva, v.t.ttc];
  if (id) {
    if (historique) {
      if (actuelle.statut !== 'emise') err(409, 'Cette facture historique est annulée : elle ne se modifie plus');
      const pay = await q(c, 'SELECT COALESCE(SUM(montant),0) s FROM paiements WHERE facture_id=? AND annule=0', id).first('s');
      if (pay > v.t.ttc) err(409, `Des paiements de ${pay} FCFA sont déjà enregistrés : le total ne peut pas leur être inférieur`);
      await c.env.DB.batch([
        q(c, `UPDATE factures SET numero=?, client_id=?, date_emission=?, date_echeance=?, objet=?, reference_client=?, conditions=?, compte_produit=?, taxe=?, taux=?, remise=?, total_ht=?, total_taxes=?, total_ttc=? WHERE id=? AND origine='historique'`, v.numero, ...vals, id),
        q(c, 'DELETE FROM facture_lignes WHERE facture_id=?', id),
      ]);
      await ecrireLignes(c, id, v.t.lignes);
      // Nouvelle version : l'écriture de reprise de l'ancienne version est extournée, la nouvelle est passée (voir synchroniser).
      await q(c, 'UPDATE factures SET tour=tour+1 WHERE id=?', id).run();
      await evenement(c, 'facture', id, 'historique_modifiee', `Avant : n° ${actuelle.numero}, ${actuelle.date_emission}, ${actuelle.total_ttc} FCFA → après : n° ${v.numero}, ${v.date}, ${v.t.ttc} FCFA`);
      await audit(c, 'facture_historique_modifiee', v.numero, { avant: actuelle.total_ttc, apres: v.t.ttc });
      await synchroniser(c);
      return json(await chargerFacture(c, id));
    }
    if (actuelle.statut !== 'brouillon') err(409, 'Seul un brouillon peut être modifié');
    await c.env.DB.batch([
      q(c, `UPDATE factures SET client_id=?, date_emission=?, date_echeance=?, objet=?, reference_client=?, conditions=?, compte_produit=?, taxe=?, taux=?, remise=?, total_ht=?, total_taxes=?, total_ttc=? WHERE id=? AND statut='brouillon'`, ...vals, id),
      q(c, 'DELETE FROM facture_lignes WHERE facture_id=?', id),
    ]);
    await ecrireLignes(c, id, v.t.lignes);
    await evenement(c, 'facture', id, 'brouillon_modifie', `Total ${actuelle.total_ttc} → ${v.t.ttc} FCFA`);
    await audit(c, 'facture_modifiee', `brouillon ${id}`, { client: v.client.nom, ttc: v.t.ttc });
    return json(await chargerFacture(c, id));
  }
  const fid = await q(c, `INSERT INTO factures (client_id,date_emission,date_echeance,objet,reference_client,conditions,compte_produit,taxe,taux,remise,total_ht,total_taxes,total_ttc,statut,origine,created_by,etabli_par,created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,'brouillon','nouvelle',?,?,?) RETURNING id`, ...vals, c.user.id, c.user.nom, nowIso()).first('id');
  await ecrireLignes(c, fid, v.t.lignes);
  await evenement(c, 'facture', fid, 'brouillon_cree', `${v.client.nom} · ${v.t.ttc} FCFA`);
  await audit(c, 'facture_creee', `brouillon ${fid}`, { client: v.client.nom, ttc: v.t.ttc });
  return json(await chargerFacture(c, fid), 201);
}

// Émission : numéro définitif (séquence annuelle, format du paramètre), code de vérification et écriture de vente.
// Un numéro déjà pris (par exemple par une facture historique) est sauté : jamais de doublon.
// Retrouve le numéro d'ordre dans un numéro écrit selon le format (« 045/11/2026 » avec « {seq}/{mm}/{aaaa} » → 45), sinon 0.
export function sequenceDe(format, numero) {
  const re = new RegExp('^' + format.replace(/[.*+?^${}()|[\]\\/-]/g, (x) => '\\' + x)
    .replace('\\{seq\\}', '(\\d+)').replace('\\{mm\\}', '\\d{1,2}').replace('\\{aaaa\\}', '\\d{4}').replace('\\{aa\\}', '\\d{2}') + '$', 'i');
  const m = String(numero || '').trim().match(re);
  return m ? Number(m[1]) : 0;
}
export const formatNumero = (format, seq, date) => format.replace('{seq}', String(seq).padStart(3, '0')).replace('{mm}', date.slice(5, 7)).replace('{aaaa}', date.slice(0, 4)).replace('{aa}', date.slice(2, 4));
async function emettre(c, id) {
  const f = await chargerFacture(c, id);
  const p = await params(c);
  const annee = Number(f.date_emission.slice(0, 4));
  const depart = Number(p.facture_sequence_depart || 1);
  const format = p.facture_format || '{seq}/{mm}/{aaaa}';
  const max = await q(c, 'SELECT MAX(sequence) m FROM factures WHERE annee=?', annee).first('m');
  // Les factures papier de l'année (saisies comme historiques) comptent aussi : la numérotation continue après la plus haute.
  const { results: papier } = await q(c, "SELECT numero FROM factures WHERE origine='historique' AND statut<>'annulee' AND substr(date_emission,1,4)=?", String(annee)).all();
  const maxPapier = Math.max(0, ...papier.map((x) => sequenceDe(format, x.numero)));
  let seq = Math.max(depart, (max || 0) + 1, maxPapier + 1);
  for (let i = 0; i < 200; i++, seq++) {
    const numero = formatNumero(format, seq, f.date_emission);
    if (await q(c, 'SELECT 1 FROM factures WHERE lower(trim(numero))=lower(?)', numero).first()) continue;
    try {
      const r = await q(c, "UPDATE factures SET numero=?, sequence=?, annee=?, statut='emise', emise_at=? WHERE id=? AND statut='en_attente'", numero, seq, annee, nowIso(), id).run();
      if (!r.meta.changes) return;
      const g = await chargerFacture(c, id);
      await sceller(c, 'factures', id, contenuFacture(g), { sql: 'sfec_statut=sfec_statut', args: [] });
      await evenement(c, 'facture', id, 'emise', `Numéro ${numero}`);
      await audit(c, 'facture_emise', numero, { ttc: g.total_ttc });
      await synchroniser(c);
      return;
    } catch (e) { if (!String(e).includes('UNIQUE')) throw e; }
  }
  err(500, 'Impossible d’attribuer un numéro de facture');
}

async function actionFacture(c, id, action) {
  const b = await lireCorps(c);
  const f = await chargerFacture(c, id);
  if (action === 'soumettre') {
    exigerSaisie(c);
    if (f.statut !== 'brouillon') err(409, 'Seul un brouillon peut être soumis');
    const requis = 1;
    await q(c, "UPDATE factures SET statut='en_attente', requis=?, motif=NULL WHERE id=? AND statut='brouillon'", requis, id).run();
    await evenement(c, 'facture', id, 'soumise', 'Soumise à la validation de la Direction');
    await audit(c, 'facture_soumise', `brouillon ${id}`, { ttc: f.total_ttc });
  } else if (action === 'valider') {
    if (f.statut !== 'en_attente') err(409, "Cette facture n'attend pas de validation");
    const r = await donnerAvis(c, { type: 'FAC', id, tour: f.tour, createur: f.created_by, numero: `facture ${f.client} ${f.total_ttc}`, body: b });
    await evenement(c, 'facture', id, r.decision === 'rejete' ? 'rejetee' : 'validee', r.commentaire || '');
    if (r.decision === 'rejete') await q(c, "UPDATE factures SET statut='brouillon', tour=tour+1, motif=? WHERE id=? AND statut='en_attente'", `Rejetée : ${r.commentaire}`, id).run();
    else if (r.valides >= f.requis) await emettre(c, id);
  } else if (action === 'annuler') {
    if (f.statut === 'annulee') err(409, 'Facture déjà annulée');
    const motif = str(b.motif, 500);
    if (!motif) err(400, "Indiquez le motif de l'annulation");
    if (f.statut === 'brouillon' && f.created_by === c.user.id) { /* l'auteur peut abandonner son brouillon */ } else exiger(c, 'valider', 'admin');
    await confirmer(c, b.password);
    if (f.paiements.some((x) => !x.annule)) err(409, 'Des paiements sont enregistrés sur cette facture : annulez-les d’abord');
    await q(c, "UPDATE factures SET statut='annulee', motif=? WHERE id=?", motif, id).run();
    await evenement(c, 'facture', id, 'annulee', motif);
    await audit(c, 'facture_annulee', f.numero || `brouillon ${id}`, motif);
    await synchroniser(c);
  } else err(404, 'Action inconnue');
  return json(await chargerFacture(c, id));
}

// ---------- Paiements reçus ----------
// Paiement historique : reçu avant la date de reprise. Il solde la facture mais ne crée ni reçu, ni bon de caisse, ni opération
// bancaire : ces fonds sont déjà dans les soldes d'ouverture de la caisse et des banques (pas de double comptage).
// En comptabilité : 471 (reprise) au débit, 411 au crédit, journal RH.
export async function preparerPaiementHistorique(c, f, b) {
  if (f.statut !== 'emise') err(409, 'Seule une facture émise (ou historique) peut recevoir un paiement');
  const reprise = await dateReprise(c);
  const montant = entier(b.montant, 'Montant', { min: 1 });
  const date = dateValide(b.date, 'Date du paiement');
  if (date >= reprise) err(400, `Un paiement reçu à partir du ${reprise.split('-').reverse().join('/')} passe par la caisse ou la banque : enregistrez-le comme paiement normal.`);
  if (date < f.date_emission) err(400, "Le paiement ne peut pas précéder la date de la facture");
  const reste = f.total_ttc - (f.paiements || []).filter((x) => !x.annule).reduce((s, x) => s + x.montant, 0);
  if (montant > reste) err(400, `Le paiement dépasse le reste à payer (${reste.toLocaleString('fr-FR')} FCFA)`);
  const mode = MODES[b.mode] ? b.mode : MODES_INV[String(b.mode || '').toLowerCase()] || 'virement';
  return { f, montant, date, mode, reference: str(b.reference, 80), notes: str(b.notes, 300) };
}
const MODES_INV = Object.fromEntries(Object.entries(MODES).map(([k, v]) => [v.toLowerCase(), k]));
export async function insererPaiementHistorique(c, v, { import_id = null } = {}) {
  const { f } = v;
  const numero = await q(c, "SELECT printf('PAI-%s-%04d', substr(?1,1,4), (SELECT COUNT(*)+1 FROM paiements WHERE substr(numero,5,4)=substr(?1,1,4))) n", v.date).first('n');
  const pid = await q(c, `INSERT INTO paiements (numero,facture_id,client_id,date,montant,mode,reference,notes,origine,import_id,created_by,created_at)
    VALUES (?,?,?,?,?,?,?,?,'historique',?,?,?) RETURNING id`, numero, f.id, f.client_id, v.date, v.montant, v.mode, v.reference, v.notes, import_id, c.user.id, nowIso()).first('id');
  await q(c, 'UPDATE factures SET montant_paye=(SELECT COALESCE(SUM(montant),0) FROM paiements WHERE facture_id=? AND annule=0) WHERE id=?', f.id, f.id).run();
  await evenement(c, 'facture', f.id, 'paiement_historique', `${numero} du ${v.date} · ${v.montant} FCFA · ${MODES[v.mode]}${v.reference ? ` · réf. ${v.reference}` : ''} (saisi a posteriori)`);
  await audit(c, 'paiement_historique', numero, { facture: f.numero, montant: v.montant, date: v.date, import_id });
  return pid;
}

async function enregistrerPaiement(c, factureId) {
  exigerSaisie(c);
  const b = await lireCorps(c);
  const f = await chargerFacture(c, factureId);
  if (b.historique) {
    await insererPaiementHistorique(c, await preparerPaiementHistorique(c, f, b));
    await synchroniser(c);
    return json(await chargerFacture(c, f.id), 201);
  }
  if (f.statut !== 'emise') err(409, 'Seule une facture émise peut recevoir un paiement');
  const montant = entier(b.montant, 'Montant', { min: 1 });
  if (montant > f.reste) err(400, `Le paiement dépasse le reste à payer (${f.reste.toLocaleString('fr-FR')} FCFA)`);
  const mode = MODES[b.mode] ? b.mode : 'virement';
  const date = b.date ? dateValide(b.date) : aujourdhui();
  if (date > aujourdhui()) err(400, 'La date ne peut pas être dans le futur');
  if (date < f.date_emission) err(400, "Le paiement ne peut pas précéder l'émission de la facture");
  const reference = str(b.reference, 80);
  let banqueId = null;
  if (['virement', 'mobile_money', 'carte', 'autre'].includes(mode)) {
    banqueId = entier(b.banque_id, 'Compte bancaire', { min: 1 });
    await banque(c, banqueId);
  }
  if (mode === 'cheque' && !reference) err(400, 'Indiquez le numéro du chèque');
  const numero = await q(c, "SELECT printf('PAI-%s-%04d', substr(?1,1,4), (SELECT COUNT(*)+1 FROM paiements WHERE substr(numero,5,4)=substr(?1,1,4))) n", date).first('n');
  const pid = await q(c, `INSERT INTO paiements (numero,facture_id,client_id,date,montant,mode,reference,banque_id,notes,created_by,created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?) RETURNING id`, numero, f.id, f.client_id, date, montant, mode, reference, banqueId, str(b.notes, 300), c.user.id, nowIso()).first('id');
  try {
    // Reçu numéroté et vérifiable (les espèces entrent en caisse par ce reçu).
    const recu = await creerDocumentDepuis(c, { type: 'RCL', date, objet: `Règlement facture ${f.numero}`, data: { client: f.client, montant, mode, reference, facture: f.numero, remis_par: str(b.remis_par, 150) } });
    const maj = { recu_id: recu.id };
    if (mode === 'cheque') {
      maj.cheque_id = await insererCheque(c, { sens: 'recu', numero: reference, banque_tiree: str(b.banque_tiree, 80), nom_tiers: f.client, montant, date_reception: date, date_encaissement_prevue: b.date_encaissement_prevue ? dateValide(b.date_encaissement_prevue) : null, motif: `Facture ${f.numero}`, origine_type: 'paiement', origine_id: pid, origine_libelle: `Facture ${f.numero}`, compte_contrepartie: '411' });
    } else if (banqueId) {
      maj.operation_id = (await insererOperation(c, { banque_id: banqueId, date, sens: 'E', type: mode === 'mobile_money' ? 'mobile_money' : mode === 'carte' ? 'carte' : 'virement_recu', libelle: `${numero} – Facture ${f.numero} ${f.client}`, montant, reference, compte_contrepartie: '411', tiers: f.client, origine_type: 'paiement', origine_id: pid })).id;
    }
    await q(c, `UPDATE paiements SET ${Object.keys(maj).map((k) => `${k}=?`).join(',')} WHERE id=?`, ...Object.values(maj), pid).run();
  } catch (e) {
    await q(c, "UPDATE paiements SET annule=1, motif_annulation='Enregistrement interrompu' WHERE id=?", pid).run();
    throw e;
  }
  await q(c, 'UPDATE factures SET montant_paye=(SELECT COALESCE(SUM(montant),0) FROM paiements WHERE facture_id=? AND annule=0) WHERE id=?', f.id, f.id).run();
  await evenement(c, 'facture', f.id, 'paiement', `${numero} du ${date} · ${montant} FCFA · ${MODES[mode]}`);
  await audit(c, 'paiement_recu', numero, { facture: f.numero, montant, mode });
  await synchroniser(c);
  return json(await chargerFacture(c, f.id), 201);
}

async function annulerPaiement(c, id) {
  exiger(c, 'valider', 'admin');
  const b = await lireCorps(c);
  const motif = str(b.motif, 500);
  if (!motif) err(400, "Indiquez le motif de l'annulation");
  await confirmer(c, b.password);
  const p = await q(c, 'SELECT * FROM paiements WHERE id=?', id).first();
  if (!p) err(404, 'Paiement introuvable');
  if (p.annule) err(409, 'Paiement déjà annulé');
  const m2 = `Annulation du paiement ${p.numero} : ${motif}`;
  if (p.cheque_id) {
    const h = await q(c, 'SELECT statut FROM cheques WHERE id=?', p.cheque_id).first();
    if (h && !['recu', 'depose'].includes(h.statut)) err(409, 'Le chèque de ce paiement est déjà encaissé ou traité : passez par le registre des chèques (rejet)');
  }
  if (p.recu_id) {
    const mv = await q(c, "SELECT COALESCE(SUM(montant),0) s FROM mouvements WHERE doc_id=? AND annule=0 AND sens='E'", p.recu_id).first('s');
    const soldeCaisse = (await params(c)).solde_ouverture + (await q(c, "SELECT COALESCE(SUM(CASE sens WHEN 'E' THEN montant ELSE -montant END),0) s FROM mouvements WHERE annule=0").first('s'));
    if (mv > 0 && soldeCaisse - mv < 0) err(409, 'Annulation impossible : la caisse passerait en négatif. Les fonds ont déjà été utilisés ou versés en banque.');
  }
  await c.env.DB.batch([
    q(c, 'UPDATE paiements SET annule=1, motif_annulation=? WHERE id=?', motif, id),
    q(c, "UPDATE documents SET statut='annule', motif=? WHERE id=? AND statut<>'annule'", m2, p.recu_id),
    q(c, 'UPDATE mouvements SET annule=1, motif_annulation=? WHERE doc_id=? AND annule=0', m2, p.recu_id),
    q(c, "UPDATE cheques SET statut='annule', motif_rejet=? WHERE id=? AND statut IN ('recu','depose')", m2, p.cheque_id),
    q(c, 'UPDATE factures SET montant_paye=(SELECT COALESCE(SUM(montant),0) FROM paiements WHERE facture_id=? AND annule=0) WHERE id=?', p.facture_id, p.facture_id),
  ]);
  await annulerOperationsDe(c, 'paiement', id, m2);
  await evenement(c, 'facture', p.facture_id, 'paiement_annule', `${p.numero} : ${motif}`);
  await audit(c, 'paiement_annule', p.numero, motif);
  await synchroniser(c);
  return json({ ok: true });
}

async function listePaiements(c) {
  exigerLecture(c);
  const { results } = await q(c, `SELECT p.*, t.nom AS client, f.numero AS facture, f.origine AS facture_origine, d.numero AS recu_numero, b.nom AS banque_nom FROM paiements p
    JOIN tiers t ON t.id=p.client_id JOIN factures f ON f.id=p.facture_id LEFT JOIN documents d ON d.id=p.recu_id LEFT JOIN banques b ON b.id=p.banque_id
    ORDER BY p.date DESC, p.id DESC LIMIT 5000`).all();
  return json(results);
}

// ---------- Factures fournisseurs ----------
const SQL_ETAT_FF = `CASE WHEN f.statut='validee' AND f.montant_regle>=f.total_ttc THEN 'reglee'
  WHEN f.statut='validee' AND f.date_echeance<?1 THEN 'en_retard'
  WHEN f.statut='validee' AND f.montant_regle>0 THEN 'partiellement_reglee' ELSE f.statut END`;

async function listeFF(c) {
  exigerLecture(c);
  const { results } = await q(c, `SELECT f.*, ${SQL_ETAT_FF} AS etat, f.total_ttc-f.montant_regle AS reste, t.nom AS fournisseur,
    (SELECT COUNT(*) FROM approbations ap WHERE ap.cible_type='FF' AND ap.cible_id=f.id AND ap.tour=f.tour AND ap.decision='valide') AS nb_valid,
    (SELECT COUNT(*) FROM approbations ap WHERE ap.cible_type='FF' AND ap.cible_id=f.id AND ap.tour=f.tour AND ap.user_id=?2) AS deja_vote,
    (SELECT COUNT(*) FROM fichiers x WHERE x.cible_type='ff' AND x.cible_id=f.id AND x.retire=0) AS nb_fichiers
    FROM factures_fournisseurs f JOIN tiers t ON t.id=f.fournisseur_id ORDER BY f.date_facture DESC, f.id DESC LIMIT 5000`, aujourdhui(), c.user.id).all();
  return json(results);
}
export async function chargerFF(c, id) {
  const f = await q(c, `SELECT f.*, ${SQL_ETAT_FF} AS etat, t.nom AS fournisseur, t.code AS fournisseur_code, t.niu AS fournisseur_niu FROM factures_fournisseurs f
    JOIN tiers t ON t.id=f.fournisseur_id WHERE f.id=?2`, aujourdhui(), id).first();
  if (!f) err(404, 'Facture fournisseur introuvable');
  f.reste = f.total_ttc - f.montant_regle;
  f.reglements = (await q(c, `SELECT r.*, b.nom AS banque_nom, ch.numero AS cheque_numero, ch.statut AS cheque_statut, m.numero AS bon FROM reglements r
    LEFT JOIN banques b ON b.id=r.banque_id LEFT JOIN cheques ch ON ch.id=r.cheque_id LEFT JOIN mouvements m ON m.id=r.mouvement_id WHERE r.facture_ff_id=? ORDER BY r.id`, id).all()).results;
  f.validations = await avis(c, 'FF', id, f.tour);
  f.evenements = await evenements(c, 'ff', id);
  return f;
}

// Facture fournisseur : nouvelle (circuit de validation) ou historique (déjà reçue et traitée avant la reprise : validée d'office,
// marquée « historique », sans validation de la Direction a posteriori).
export async function preparerFF(c, b, { historique = false } = {}) {
  const frs = await tiers(c, entier(b.fournisseur_id, 'Fournisseur', { min: 1 }), 'fournisseur');
  const reference = str(b.reference, 80);
  if (!reference) err(400, 'Indiquez le numéro de la facture du fournisseur');
  const dateF = dateValide(b.date_facture, 'Date de la facture');
  if (dateF > aujourdhui()) err(400, 'La date de la facture ne peut pas être dans le futur');
  const echeance = b.date_echeance ? dateValide(b.date_echeance, "Date d'échéance") : plusJours(dateF, frs.delai_paiement || 30);
  const nature = str(b.nature, 300);
  if (!nature) err(400, "Indiquez la nature de l'achat ou de la prestation");
  const compte = str(b.compte_charge, 10) || (historique ? '6388' : '');
  if (!/^[26]\d{2,7}$/.test(compte) || !(await q(c, 'SELECT 1 FROM comptes WHERE numero=?', compte).first())) err(400, 'Choisissez un compte de charge (classe 6) ou d’immobilisation (classe 2)');
  const x = await taxe(c, b.taxe);
  const ht = entier(b.total_ht, 'Montant HT', { min: 1 });
  const tva = b.total_taxes !== undefined && b.total_taxes !== '' && b.total_taxes !== null ? entier(b.total_taxes, 'Montant de la taxe') : Math.round((ht * x.taux) / 100);
  const dbl = await q(c, 'SELECT id, numero FROM factures_fournisseurs WHERE fournisseur_id=? AND lower(trim(reference))=lower(?)', frs.id, reference).first();
  if (dbl) err(409, `La facture ${reference} de ${frs.nom} est déjà enregistrée (${dbl.numero})`, { code: 'doublon', doublon: dbl });
  return { frs, reference, dateF, echeance, nature, compte, x, ht, tva, ttc: ht + tva, historique, departement: str(b.departement, 100), demandeur: str(b.demandeur, 150) };
}
export async function insererFF(c, v, { import_id = null } = {}) {
  const p = await params(c);
  const requis = v.historique ? 0 : v.ttc >= p.seuil_double_signature ? 2 : 1;
  try {
    const r = await q(c, `INSERT INTO factures_fournisseurs (numero,fournisseur_id,reference,date_facture,date_echeance,nature,compte_charge,departement,demandeur,taxe,taux,total_ht,total_taxes,total_ttc,statut,requis,origine,import_id,created_by,etabli_par,created_at)
      SELECT printf('FF-%s-%04d', substr(?17,1,4), (SELECT COUNT(*)+1 FROM factures_fournisseurs WHERE substr(created_at,1,4)=substr(?17,1,4))), ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?18, ?14, ?19, ?20, ?15, ?16, ?17
      RETURNING id, numero`, v.frs.id, v.reference, v.dateF, v.echeance, v.nature, v.compte, v.departement, v.demandeur, v.x.code, v.x.taux, v.ht, v.tva, v.ttc, requis, c.user.id, c.user.nom, nowIso(),
    v.historique ? 'validee' : 'en_attente', v.historique ? 'historique' : 'nouvelle', import_id).first();
    await evenement(c, 'ff', r.id, v.historique ? (import_id ? 'historique_importee' : 'historique_saisie') : 'enregistree', `${v.frs.nom} · réf. ${v.reference} du ${v.dateF} · ${v.ttc} FCFA${v.historique ? ' (saisie a posteriori)' : ''}`);
    await audit(c, v.historique ? 'facture_fournisseur_historique' : 'facture_fournisseur_enregistree', r.numero, { fournisseur: v.frs.nom, reference: v.reference, ttc: v.ttc, import_id });
    return r;
  } catch (e) {
    if (String(e).includes('UNIQUE')) err(409, `La facture ${v.reference} de ${v.frs.nom} est déjà enregistrée`);
    throw e;
  }
}
async function creerFF(c) {
  exigerSaisie(c);
  const b = await lireCorps(c);
  const v = await preparerFF(c, b, { historique: !!b.historique });
  const r = await insererFF(c, v);
  if (v.historique && b.reglement && entier(b.reglement.montant || 0, 'Montant réglé') > 0) {
    await insererReglementHistorique(c, await preparerReglementHistorique(c, await chargerFF(c, r.id), b.reglement));
  }
  if (v.historique) await synchroniser(c);
  return json(await chargerFF(c, r.id), 201);
}

// Règlement historique : payé avant la date de reprise, sans mouvement de caisse ni opération bancaire (401 au débit, 471 au crédit).
export async function preparerReglementHistorique(c, f, b) {
  if (f.statut !== 'validee') err(409, 'La facture doit être validée (ou historique) pour recevoir un règlement');
  const reprise = await dateReprise(c);
  const montant = entier(b.montant, 'Montant', { min: 1 });
  const date = dateValide(b.date, 'Date du règlement');
  if (date >= reprise) err(400, `Un règlement fait à partir du ${reprise.split('-').reverse().join('/')} passe par la caisse ou la banque : enregistrez-le comme règlement normal.`);
  const reste = f.total_ttc - (f.reglements || []).filter((x) => !x.annule).reduce((s, x) => s + x.montant, 0);
  if (montant > reste) err(400, `Le règlement dépasse le reste à payer (${reste.toLocaleString('fr-FR')} FCFA)`);
  const mode = MODES[b.mode] ? b.mode : MODES_INV[String(b.mode || '').toLowerCase()] || 'virement';
  return { f, montant, date, mode, reference: str(b.reference, 80) };
}
export async function insererReglementHistorique(c, v, { import_id = null } = {}) {
  const { f } = v;
  const numero = await q(c, "SELECT printf('REG-%s-%04d', substr(?1,1,4), (SELECT COUNT(*)+1 FROM reglements WHERE substr(numero,5,4)=substr(?1,1,4))) n", v.date).first('n');
  const rid = await q(c, `INSERT INTO reglements (numero,facture_ff_id,fournisseur_id,date,montant,mode,reference,origine,import_id,created_by,created_at) VALUES (?,?,?,?,?,?,?,'historique',?,?,?) RETURNING id`,
    numero, f.id, f.fournisseur_id, v.date, v.montant, v.mode, v.reference, import_id, c.user.id, nowIso()).first('id');
  await q(c, 'UPDATE factures_fournisseurs SET montant_regle=(SELECT COALESCE(SUM(montant),0) FROM reglements WHERE facture_ff_id=? AND annule=0) WHERE id=?', f.id, f.id).run();
  await evenement(c, 'ff', f.id, 'reglement_historique', `${numero} du ${v.date} · ${v.montant} FCFA · ${MODES[v.mode]} (saisi a posteriori)`);
  await audit(c, 'reglement_historique', numero, { facture: f.numero, montant: v.montant, date: v.date, import_id });
  return rid;
}

async function actionFF(c, id, action) {
  const b = await lireCorps(c);
  const f = await chargerFF(c, id);
  if (action === 'valider') {
    if (f.statut !== 'en_attente') err(409, "Cette facture n'attend pas de validation");
    const r = await donnerAvis(c, { type: 'FF', id, tour: f.tour, createur: f.created_by, numero: f.numero, body: b });
    await evenement(c, 'ff', id, r.decision === 'rejete' ? 'rejetee' : 'validee', r.commentaire || '');
    if (r.decision === 'rejete') await q(c, "UPDATE factures_fournisseurs SET statut='rejetee', motif=? WHERE id=? AND statut='en_attente'", r.commentaire, id).run();
    else if (r.valides >= f.requis) {
      const g = await chargerFF(c, id);
      const ok = await q(c, "UPDATE factures_fournisseurs SET statut='validee', valide_at=? WHERE id=? AND statut='en_attente'", nowIso(), id).run();
      if (ok.meta.changes) {
        await sceller(c, 'factures_fournisseurs', id, { numero: g.numero, fournisseur: g.fournisseur, reference: g.reference, date: g.date_facture, nature: g.nature, ttc: g.total_ttc, validations: g.validations.filter((v) => v.decision === 'valide').map((v) => ({ nom: v.nom, at: v.at })) }, { sql: 'tour=tour', args: [] });
        await synchroniser(c);
      }
    }
  } else if (action === 'annuler') {
    exiger(c, 'valider', 'admin');
    const motif = str(b.motif, 500);
    if (!motif) err(400, "Indiquez le motif de l'annulation");
    await confirmer(c, b.password);
    if (['annulee', 'rejetee'].includes(f.statut)) err(409, 'Facture déjà close');
    if (f.reglements.some((r) => !r.annule)) err(409, 'Des règlements sont enregistrés : annulez-les d’abord');
    await q(c, "UPDATE factures_fournisseurs SET statut='annulee', motif=? WHERE id=?", motif, id).run();
    await evenement(c, 'ff', id, 'annulee', motif);
    await audit(c, 'facture_fournisseur_annulee', f.numero, motif);
    await synchroniser(c);
  } else err(404, 'Action inconnue');
  return json(await chargerFF(c, id));
}

async function enregistrerReglement(c, ffId) {
  exigerSaisie(c);
  const b = await lireCorps(c);
  const f = await chargerFF(c, ffId);
  if (b.historique) {
    await insererReglementHistorique(c, await preparerReglementHistorique(c, f, b));
    await synchroniser(c);
    return json(await chargerFF(c, f.id), 201);
  }
  if (f.statut !== 'validee') err(409, 'La facture doit être validée par la Direction avant tout règlement');
  const montant = entier(b.montant, 'Montant', { min: 1 });
  if (montant > f.reste) err(400, `Le règlement dépasse le reste à payer (${f.reste.toLocaleString('fr-FR')} FCFA)`);
  const mode = MODES[b.mode] ? b.mode : 'virement';
  const date = b.date ? dateValide(b.date) : aujourdhui();
  if (date > aujourdhui()) err(400, 'La date ne peut pas être dans le futur');
  const reference = str(b.reference, 80);
  const p = await params(c);
  let banqueId = null;
  if (mode === 'especes' && montant > p.plafond_depense_especes) err(400, `Au-delà de ${p.plafond_depense_especes.toLocaleString('fr-FR')} FCFA, pas de règlement en espèces : chèque ou virement`);
  if (mode !== 'especes') { banqueId = entier(b.banque_id, 'Compte bancaire', { min: 1 }); await banque(c, banqueId); }
  if (mode === 'cheque' && !reference) err(400, 'Indiquez le numéro du chèque');
  const numero = await q(c, "SELECT printf('REG-%s-%04d', substr(?1,1,4), (SELECT COUNT(*)+1 FROM reglements WHERE substr(numero,5,4)=substr(?1,1,4))) n", date).first('n');
  const rid = await q(c, `INSERT INTO reglements (numero,facture_ff_id,fournisseur_id,date,montant,mode,reference,banque_id,created_by,created_at) VALUES (?,?,?,?,?,?,?,?,?,?) RETURNING id`,
    numero, f.id, f.fournisseur_id, date, montant, mode, reference, banqueId, c.user.id, nowIso()).first('id');
  try {
    const libelle = `${numero} – ${f.fournisseur} facture ${f.reference}`;
    const maj = {};
    if (mode === 'especes') {
      maj.mouvement_id = (await insererMouvement(c, { sens: 'S', date, libelle, compte: '401', tiers: f.fournisseur, montant })).id;
    } else {
      if (mode === 'cheque') maj.cheque_id = await insererCheque(c, { sens: 'emis', numero: reference, banque_id: banqueId, nom_tiers: f.fournisseur, montant, date_emission: date, motif: `Facture ${f.reference}`, origine_type: 'reglement', origine_id: rid, origine_libelle: f.numero, compte_contrepartie: '401' });
      maj.operation_id = (await insererOperation(c, { banque_id: banqueId, date, sens: 'S', type: mode === 'cheque' ? 'cheque_emis' : mode === 'mobile_money' ? 'mobile_money' : mode === 'carte' ? 'carte' : 'virement_emis', libelle, montant, reference, compte_contrepartie: '401', tiers: f.fournisseur, origine_type: mode === 'cheque' ? 'cheque' : 'reglement', origine_id: maj.cheque_id || rid })).id;
      if (maj.cheque_id) await q(c, 'UPDATE cheques SET operation_id=? WHERE id=?', maj.operation_id, maj.cheque_id).run();
    }
    await q(c, `UPDATE reglements SET ${Object.keys(maj).map((k) => `${k}=?`).join(',')} WHERE id=?`, ...Object.values(maj), rid).run();
  } catch (e) {
    await q(c, "UPDATE reglements SET annule=1, motif_annulation='Enregistrement interrompu' WHERE id=?", rid).run();
    throw e;
  }
  await q(c, 'UPDATE factures_fournisseurs SET montant_regle=(SELECT COALESCE(SUM(montant),0) FROM reglements WHERE facture_ff_id=? AND annule=0) WHERE id=?', f.id, f.id).run();
  await evenement(c, 'ff', f.id, 'reglement', `${numero} du ${date} · ${montant} FCFA · ${MODES[mode]}`);
  await audit(c, 'reglement_fournisseur', numero, { facture: f.numero, montant, mode });
  await synchroniser(c);
  return json(await chargerFF(c, f.id), 201);
}

async function annulerReglement(c, id) {
  exiger(c, 'valider', 'admin');
  const b = await lireCorps(c);
  const motif = str(b.motif, 500);
  if (!motif) err(400, "Indiquez le motif de l'annulation");
  await confirmer(c, b.password);
  const r = await q(c, 'SELECT * FROM reglements WHERE id=?', id).first();
  if (!r) err(404, 'Règlement introuvable');
  if (r.annule) err(409, 'Règlement déjà annulé');
  if (r.cheque_id) {
    const h = await q(c, 'SELECT statut FROM cheques WHERE id=?', r.cheque_id).first();
    if (h && h.statut === 'encaisse') err(409, 'Le chèque est déjà encaissé par le fournisseur : le règlement ne peut plus être annulé');
  }
  const m2 = `Annulation du règlement ${r.numero} : ${motif}`;
  await c.env.DB.batch([
    q(c, 'UPDATE reglements SET annule=1, motif_annulation=? WHERE id=?', motif, id),
    q(c, 'UPDATE mouvements SET annule=1, motif_annulation=? WHERE id=? AND annule=0', m2, r.mouvement_id),
    q(c, "UPDATE cheques SET statut='annule', motif_rejet=? WHERE id=? AND statut IN ('emis','en_attente')", m2, r.cheque_id),
    q(c, 'UPDATE factures_fournisseurs SET montant_regle=(SELECT COALESCE(SUM(montant),0) FROM reglements WHERE facture_ff_id=? AND annule=0) WHERE id=?', r.facture_ff_id, r.facture_ff_id),
  ]);
  await annulerOperationsDe(c, 'reglement', id, m2);
  if (r.cheque_id) await annulerOperationsDe(c, 'cheque', r.cheque_id, m2);
  await evenement(c, 'ff', r.facture_ff_id, 'reglement_annule', `${r.numero} : ${motif}`);
  await audit(c, 'reglement_annule', r.numero, motif);
  await synchroniser(c);
  return json({ ok: true });
}

// ---------- Registre des dépenses : demandes de décaissement, pièces sans reçu et factures fournisseurs ----------
async function depenses(c) {
  exigerLecture(c);
  const { results: dd } = await q(c, `SELECT d.id, d.type, d.numero, d.date, d.objet, d.tiers, d.montant, d.statut, d.data, d.etabli_par,
    (SELECT COUNT(*) FROM fichiers f WHERE f.cible_type='document' AND f.cible_id=d.id AND f.retire=0) AS nb_fichiers FROM documents d
    WHERE d.type IN ('DD','PJM') ORDER BY d.id DESC LIMIT 5000`).all();
  const { results: ff } = await q(c, `SELECT f.id, f.numero, f.origine, f.date_facture AS date, f.nature AS objet, t.nom AS tiers, f.total_ttc AS montant, f.statut, f.montant_regle,
    f.compte_charge, f.departement, f.demandeur, f.etabli_par, (SELECT COUNT(*) FROM fichiers x WHERE x.cible_type='ff' AND x.cible_id=f.id AND x.retire=0) AS nb_fichiers
    FROM factures_fournisseurs f JOIN tiers t ON t.id=f.fournisseur_id ORDER BY f.id DESC LIMIT 5000`).all();
  const lignes = [
    ...dd.map((d) => {
      const x = JSON.parse(d.data || '{}');
      const paye = d.type === 'DD' ? d.statut === 'execute' : d.statut === 'valide';
      return { origine: d.type === 'DD' ? 'Demande de décaissement' : 'Pièce sans reçu', lien: `/compta/pieces/${d.id}`, numero: d.numero, date: d.date, designation: d.objet,
        categorie: x.compte || '', departement: x.service || '', demandeur: x.demandeur || d.etabli_par, beneficiaire: d.tiers, montant: d.montant,
        mode: x.mode || 'especes', justificatifs: d.nb_fichiers + (x.justificatif ? 1 : 0), validation: d.statut, historique: false, paiement: paye ? 'paye' : ['annule', 'rejete'].includes(d.statut) ? 'sans_objet' : 'a_payer' };
    }),
    ...ff.map((f) => ({ origine: f.origine === 'historique' ? 'Facture fournisseur (historique)' : 'Facture fournisseur', historique: f.origine === 'historique', lien: `/compta/fournisseurs-factures/${f.id}`, numero: f.numero, date: f.date, designation: f.objet, categorie: f.compte_charge,
      departement: f.departement, demandeur: f.demandeur || f.etabli_par, beneficiaire: f.tiers, montant: f.montant, mode: '', justificatifs: f.nb_fichiers, validation: f.statut,
      paiement: f.montant_regle >= f.montant ? 'paye' : ['annulee', 'rejetee'].includes(f.statut) ? 'sans_objet' : f.montant_regle > 0 ? 'partiel' : 'a_payer' })),
  ].sort((x, y) => (x.date < y.date ? 1 : -1));
  return json(lignes);
}

export async function routesVentes(c, p, m) {
  let r;
  if ((r = p.match(/^\/api\/(clients|fournisseurs)$/))) {
    const type = r[1] === 'clients' ? 'client' : 'fournisseur';
    if (m === 'GET') return listeTiers(c, type);
    if (m === 'POST') return enregistrerTiers(c, type);
  }
  if ((r = p.match(/^\/api\/(clients|fournisseurs)\/(\d+)$/)) && m === 'PUT') return enregistrerTiers(c, r[1] === 'clients' ? 'client' : 'fournisseur', +r[2]);
  if ((r = p.match(/^\/api\/(clients|fournisseurs)\/(\d+)$/)) && m === 'GET') return ficheTiers(c, r[1] === 'clients' ? 'client' : 'fournisseur', +r[2]);
  if (p === '/api/taxes' && m === 'GET') { exigerLecture(c); return json((await q(c, 'SELECT * FROM taxes ORDER BY taux, code').all()).results); }
  if (p === '/api/factures' && m === 'GET') return listeFactures(c);
  if (p === '/api/factures' && m === 'POST') return enregistrerFacture(c);
  if ((r = p.match(/^\/api\/factures\/(\d+)$/)) && m === 'GET') { exigerLecture(c); return json(await chargerFacture(c, +r[1])); }
  if ((r = p.match(/^\/api\/factures\/(\d+)$/)) && m === 'PUT') return enregistrerFacture(c, +r[1]);
  if ((r = p.match(/^\/api\/factures\/(\d+)\/(soumettre|valider|annuler)$/)) && m === 'POST') return actionFacture(c, +r[1], r[2]);
  if ((r = p.match(/^\/api\/factures\/(\d+)\/paiements$/)) && m === 'POST') return enregistrerPaiement(c, +r[1]);
  if (p === '/api/paiements' && m === 'GET') return listePaiements(c);
  if ((r = p.match(/^\/api\/paiements\/(\d+)\/annuler$/)) && m === 'POST') return annulerPaiement(c, +r[1]);
  if (p === '/api/fournisseurs-factures' && m === 'GET') return listeFF(c);
  if (p === '/api/fournisseurs-factures' && m === 'POST') return creerFF(c);
  if ((r = p.match(/^\/api\/fournisseurs-factures\/(\d+)$/)) && m === 'GET') { exigerLecture(c); return json(await chargerFF(c, +r[1])); }
  if ((r = p.match(/^\/api\/fournisseurs-factures\/(\d+)\/(valider|annuler)$/)) && m === 'POST') return actionFF(c, +r[1], r[2]);
  if ((r = p.match(/^\/api\/fournisseurs-factures\/(\d+)\/reglements$/)) && m === 'POST') return enregistrerReglement(c, +r[1]);
  if ((r = p.match(/^\/api\/reglements\/(\d+)\/annuler$/)) && m === 'POST') return annulerReglement(c, +r[1]);
  if (p === '/api/depenses' && m === 'GET') return depenses(c);
  return null;
}
