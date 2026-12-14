// Import des données depuis Excel ou CSV : clients, fournisseurs, factures historiques, paiements historiques, dépenses.
// Le navigateur lit le fichier et envoie ses lignes ; le serveur vérifie chaque ligne (erreurs, doublons, fiches à créer)
// sans rien enregistrer, puis, à la confirmation, enregistre par lots les seules lignes valides. Rien n'est jamais écrasé :
// une ligne qui existe déjà est signalée comme doublon et ignorée. Chaque import garde son résultat, ligne par ligne.
import { err, q, str, json, nowIso, audit, exigerLecture, exigerSaisie, lireCorps, params, dateReprise, HttpErr } from '../core.js';
import { aujourdhui } from '../lib.js';
import { classeur } from '../xlsx.js';
import { preparerTiers, normNom, calculerFacture, MODES } from './ventes.js';
import { synchroniser } from './ecritures.js';

// ---------- Colonnes de chaque modèle : [clé, libellé, obligatoire, explication] ----------
const C_TIERS = [
  ['nom', 'Nom ou raison sociale', true, 'Nom complet, tel qu’il figure sur les factures.'],
  ['niu', 'NIU', false, 'Numéro d’identification unique (impôts).'],
  ['rccm', 'RCCM', false, ''],
  ['adresse', 'Adresse', false, ''],
  ['ville', 'Ville', false, 'Ex. : Pointe-Noire'],
  ['telephone', 'Téléphone', false, ''],
  ['email', 'Email', false, ''],
  ['contact', 'Personne à contacter', false, ''],
  ['delai_paiement', 'Délai de paiement (jours)', false, 'Vide : 45 jours pour un client, 30 pour un fournisseur.'],
  ['notes', 'Notes', false, ''],
];
const PAIE = [
  ['paye_montant', 'Montant déjà payé', false, 'Si la facture a déjà été payée (en tout ou partie) avant la date de reprise.'],
  ['paye_date', 'Date du paiement', false, 'Obligatoire si un montant payé est indiqué. JJ/MM/AAAA.'],
  ['paye_mode', 'Mode de paiement', false, 'Espèces, Chèque, Virement bancaire, Mobile Money, Carte bancaire ou Autre.'],
  ['paye_reference', 'Référence du paiement', false, 'N° de chèque, de virement…'],
];
export const MODELES = {
  clients: { titre: 'Clients', colonnes: C_TIERS },
  fournisseurs: { titre: 'Fournisseurs', colonnes: C_TIERS },
  factures: {
    titre: 'Factures historiques',
    colonnes: [
      ['numero', 'N° de facture', true, 'Numéro d’origine, exactement comme sur la facture papier. Il est conservé tel quel.'],
      ['date', 'Date de la facture', true, 'Date réelle de la facture (JJ/MM/AAAA).'],
      ['client', 'Client', true, 'Nom du client ou son code (CLI-0001). Un client inconnu est créé : la vérification l’annonce avant tout enregistrement.'],
      ['objet', 'Objet / désignation', false, 'Ce qui a été facturé. Une ligne par facture : indiquez le total.'],
      ['reference_client', 'Référence client', false, 'Bon de commande, contrat…'],
      ['echeance', "Date d'échéance", false, 'Vide : date de la facture + délai de paiement du client.'],
      ['montant_ht', 'Montant HT', false, 'Montant hors taxe en FCFA. Indiquez le HT ou le TTC (ou les deux, ils sont alors contrôlés).'],
      ['taxe', 'Taxe', false, 'EXO (sans TVA), TVA18, TVA5, ou le taux (18). Vide : sans TVA.'],
      ['montant_ttc', 'Montant TTC', false, 'Montant total à payer en FCFA.'],
      ['compte_produit', 'Compte de produit', false, 'Vide : 706 (services vendus).'],
      ...PAIE,
    ],
  },
  paiements: {
    titre: 'Paiements historiques',
    colonnes: [
      ['facture', 'N° de facture', true, 'Numéro de la facture déjà enregistrée dans GroupSystem.'],
      ['date', 'Date du paiement', true, 'Antérieure à la date de reprise (JJ/MM/AAAA).'],
      ['montant', 'Montant', true, 'En FCFA.'],
      ['mode', 'Mode de paiement', false, 'Espèces, Chèque, Virement bancaire, Mobile Money, Carte bancaire ou Autre. Vide : virement.'],
      ['reference', 'Référence', false, 'N° de chèque, de virement…'],
      ['notes', 'Notes', false, ''],
    ],
  },
  depenses: {
    titre: 'Dépenses historiques',
    colonnes: [
      ['date', 'Date', true, 'Date de la facture ou de la pièce (JJ/MM/AAAA).'],
      ['fournisseur', 'Fournisseur ou bénéficiaire', true, 'Nom ou code (FRS-0001). Un fournisseur inconnu est créé : la vérification l’annonce.'],
      ['reference', 'N° de facture ou de pièce', true, 'Référence de la facture du fournisseur ou de la pièce de dépense.'],
      ['nature', 'Nature de la dépense', true, 'Ex. : carburant, loyer, fournitures…'],
      ['compte_charge', 'Compte de charge', false, 'Compte SYSCOHADA de classe 6 (ex. 6042 carburant). Vide : 6388 autres frais divers.'],
      ['montant_ht', 'Montant HT', false, 'Indiquez le HT ou le TTC.'],
      ['taxe', 'Taxe', false, 'EXO, TVA18, TVA5 ou le taux. Vide : sans TVA.'],
      ['montant_ttc', 'Montant TTC', false, ''],
      ['regle_montant', 'Montant réglé', false, 'Montant déjà payé au fournisseur avant la date de reprise.'],
      ['regle_date', 'Date du règlement', false, 'Obligatoire si un montant réglé est indiqué.'],
      ['regle_mode', 'Mode de règlement', false, 'Espèces, Chèque, Virement bancaire…'],
      ['regle_reference', 'Référence du règlement', false, ''],
      ['departement', 'Département', false, ''],
      ['demandeur', 'Demandeur', false, ''],
    ],
  },
};

// ---------- Lecture des valeurs ----------
const sansAccent = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
function montant(v, nom) {
  if (v === '' || v == null) return null;
  if (typeof v === 'number') return Math.round(v);
  const s = String(v).replace(/[\s  ]|fcfa|xaf|f$/gi, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0) throw new HttpErr(400, `${nom} : montant illisible (« ${v} »)`);
  return Math.round(n);
}
export function dateLue(v, nom) {
  if (v === '' || v == null) return null;
  let d;
  if (typeof v === 'number' || /^\d{5}(\.\d+)?$/.test(String(v).trim())) {
    const n = Number(v);
    if (n > 20000 && n < 80000) d = new Date(Date.UTC(1899, 11, 30) + Math.floor(n) * 86400e3).toISOString().slice(0, 10);
  } else {
    const s = String(v).trim();
    let m;
    if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) d = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
    else if ((m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/))) d = `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  if (!d || isNaN(Date.parse(d)) || new Date(d).toISOString().slice(0, 10) !== d) throw new HttpErr(400, `${nom} : date illisible (« ${v} »), attendu JJ/MM/AAAA`);
  return d;
}
const fr = (d) => d.split('-').reverse().join('/');
const nbfr = (n) => Math.round(n).toLocaleString('fr-FR').replace(/[  ]/g, ' ');

// Ligne brute (en-têtes du fichier) → clés du modèle. Les en-têtes sont reconnus sans tenir compte des accents ni de la casse.
function normaliser(type, brute) {
  const cols = MODELES[type].colonnes;
  const index = {};
  for (const [cle, lib] of cols) { index[sansAccent(lib)] = cle; index[sansAccent(cle)] = cle; }
  const alias = { raisonsociale: 'nom', client: type === 'paiements' ? 'facture' : 'client', numerodefacture: type === 'paiements' ? 'facture' : 'numero', nfacture: type === 'paiements' ? 'facture' : 'numero', montant: type === 'paiements' ? 'montant' : 'montant_ttc', beneficiaire: 'fournisseur', fournisseur: 'fournisseur', tva: 'taxe', telephone: 'telephone', tel: 'telephone' };
  const o = {};
  for (const [k, v] of Object.entries(brute || {})) {
    const cle = index[sansAccent(k)] || alias[sansAccent(k)];
    if (cle && (o[cle] === undefined || o[cle] === '')) o[cle] = typeof v === 'string' ? v.trim() : v;
  }
  return o;
}

// ---------- Données de référence (chargées une fois par requête) ----------
async function reference(c) {
  const tous = async (sql) => (await q(c, sql).all()).results;
  const [tiers, factures, paiements, ff, taxes, comptes, p, reprise] = await Promise.all([
    tous('SELECT id, type, code, nom, niu, actif, delai_paiement FROM tiers'),
    tous("SELECT id, numero, client_id, total_ttc, montant_paye, statut, date_emission FROM factures WHERE numero IS NOT NULL"),
    tous('SELECT facture_id, date, montant, reference FROM paiements WHERE annule=0'),
    tous('SELECT f.id, f.fournisseur_id, f.reference, t.nom FROM factures_fournisseurs f JOIN tiers t ON t.id=f.fournisseur_id'),
    tous('SELECT * FROM taxes'),
    tous('SELECT numero FROM comptes WHERE actif=1'),
    params(c), dateReprise(c),
  ]);
  return {
    tiers, taxes, comptes: new Set(comptes.map((x) => x.numero)), p, reprise, jour: aujourdhui(),
    factures: new Map(factures.map((f) => [f.numero.trim().toLowerCase(), { ...f, paye: f.montant_paye }])),
    paiements, ff: new Set(ff.map((f) => `${f.fournisseur_id}|${f.reference.trim().toLowerCase()}`)),
    nouveaux: { client: new Map(), fournisseur: new Map() }, // fiches à créer par cet import (nom normalisé → nom)
  };
}
function trouverTiers(ref, type, v) {
  const s = String(v || '').trim();
  const code = s.toUpperCase();
  const n = normNom(s);
  return ref.tiers.find((t) => t.type === type && (t.code === code || normNom(t.nom) === n || (t.niu && t.niu.replace(/\s/g, '').toUpperCase() === code.replace(/\s/g, ''))));
}
function taxeLue(ref, v) {
  const s = String(v ?? '').trim();
  if (!s) return ref.taxes.find((x) => x.code === 'EXO');
  const parCode = ref.taxes.find((x) => x.code.toLowerCase() === s.toLowerCase().replace(/\s/g, ''));
  if (parCode) { if (!parCode.actif) throw new HttpErr(400, `Taxe ${parCode.code} désactivée dans les paramètres`); return parCode; }
  const t = Number(s.replace('%', '').replace(',', '.').trim());
  if (Number.isFinite(t)) {
    const x = ref.taxes.find((y) => y.actif && Number(y.taux) === t);
    if (x) return x;
  }
  throw new HttpErr(400, `Taxe inconnue « ${s} » (EXO, TVA18, TVA5 ou un taux actif)`);
}
function modeLu(v) {
  const s = sansAccent(v);
  if (!s) return 'virement';
  for (const [k, lib] of Object.entries(MODES)) if (s === sansAccent(k) || s === sansAccent(lib) || sansAccent(lib).startsWith(s)) return k;
  if (s.startsWith('vir')) return 'virement';
  if (s.startsWith('esp') || s === 'cash') return 'especes';
  if (s.startsWith('ch')) return 'cheque';
  if (s.includes('mobile') || s.includes('momo') || s.includes('airtel') || s.includes('mtn')) return 'mobile_money';
  throw new HttpErr(400, `Mode de paiement inconnu « ${v} »`);
}
// HT / TTC : l'un ou l'autre ; les deux sont contrôlés entre eux (1 FCFA d'écart toléré).
function montants(o, x) {
  const ht0 = montant(o.montant_ht, 'Montant HT'), ttc0 = montant(o.montant_ttc, 'Montant TTC');
  if (ht0 == null && ttc0 == null) throw new HttpErr(400, 'Indiquez le montant HT ou le montant TTC');
  const ht = ht0 ?? Math.round((ttc0 * 100) / (100 + Number(x.taux)));
  const tva = Math.round((ht * x.taux) / 100);
  if (ttc0 != null && Math.abs(ht + tva - ttc0) > 1) throw new HttpErr(400, `Le TTC (${nbfr(ttc0)}) ne correspond pas au HT + ${x.code} (${nbfr(ht + tva)})`);
  if (ht <= 0) throw new HttpErr(400, 'Le montant doit être positif');
  return { ht, tva: ttc0 != null && ht0 == null ? ttc0 - ht : tva, ttc: ttc0 != null && ht0 == null ? ttc0 : ht + tva };
}

// ---------- Analyse d'une ligne : { statut: ok | doublon | erreur, messages, resume, actions, d (données prêtes) } ----------
function analyserLigne(ref, type, o) {
  const actions = [];
  if (type === 'clients' || type === 'fournisseurs') {
    const t = type === 'clients' ? 'client' : 'fournisseur';
    const v = preparerTiers(o, t);
    const ex = trouverTiers(ref, t, v.nom) || (v.niu && trouverTiers(ref, t, v.niu));
    if (ex) return { statut: 'doublon', messages: [`Existe déjà : ${ex.code} · ${ex.nom}`], resume: v.nom };
    if (ref.nouveaux[t].has(normNom(v.nom))) return { statut: 'doublon', messages: ['Déjà présent plus haut dans le fichier'], resume: v.nom };
    ref.nouveaux[t].set(normNom(v.nom), v.nom);
    return { statut: 'ok', messages: [], resume: v.nom, actions: [`Fiche ${t} créée`], d: { t, v } };
  }
  if (type === 'factures') {
    const numero = str(o.numero, 40);
    if (!numero) throw new HttpErr(400, 'N° de facture manquant');
    const date = dateLue(o.date, 'Date de la facture');
    if (!date) throw new HttpErr(400, 'Date de la facture manquante');
    if (date > ref.jour) throw new HttpErr(400, 'Date de la facture dans le futur');
    const nomClient = str(o.client, 150);
    if (!nomClient) throw new HttpErr(400, 'Client manquant');
    if (ref.factures.has(numero.toLowerCase())) return { statut: 'doublon', messages: [`La facture n° ${numero} est déjà enregistrée`], resume: numero };
    let client = trouverTiers(ref, 'client', nomClient);
    if (client && !client.actif) throw new HttpErr(400, `Le client ${client.nom} est désactivé`);
    if (!client) {
      if (/^CLI-\d+$/i.test(nomClient)) throw new HttpErr(400, `Code client ${nomClient} introuvable`);
      if (!ref.nouveaux.client.has(normNom(nomClient))) { ref.nouveaux.client.set(normNom(nomClient), nomClient); actions.push(`Fiche client « ${nomClient} » créée`); }
    }
    const x = taxeLue(ref, o.taxe);
    const m = montants(o, x);
    const compte = str(o.compte_produit, 10) || '706';
    if (!/^7\d{2,7}$/.test(compte) || !ref.comptes.has(compte)) throw new HttpErr(400, `Compte de produit ${compte} inconnu (classe 7)`);
    const delai = client?.delai_paiement || Number(ref.p.facture_delai || 45);
    const echeance = dateLue(o.echeance, "Date d'échéance") || new Date(Date.parse(date) + delai * 86400e3).toISOString().slice(0, 10);
    if (echeance < date) throw new HttpErr(400, "L'échéance précède la date de la facture");
    const t = calculerFacture({ lignes: [{ designation: str(o.objet, 300) || `Facture n° ${numero}`, quantite: 1, prix_unitaire: m.ht }] }, x.taux);
    const d = { numero, date, echeance, client_id: client?.id || null, client_nom: client?.nom || ref.nouveaux.client.get(normNom(nomClient)), objet: str(o.objet, 300), reference_client: str(o.reference_client, 100), x, ht: m.ht, tva: m.tva, ttc: m.ttc, compte, ligne: t.lignes[0] };
    const pm = montant(o.paye_montant, 'Montant déjà payé');
    if (pm) {
      const pd = dateLue(o.paye_date, 'Date du paiement');
      if (!pd) throw new HttpErr(400, 'Date du paiement manquante');
      if (pd >= ref.reprise) throw new HttpErr(400, `Paiement du ${fr(pd)} : à partir du ${fr(ref.reprise)}, enregistrez-le comme paiement normal (caisse ou banque)`);
      if (pd < date) throw new HttpErr(400, 'Le paiement précède la date de la facture');
      if (pm > m.ttc) throw new HttpErr(400, `Montant payé (${nbfr(pm)}) supérieur au TTC (${nbfr(m.ttc)})`);
      d.paiement = { montant: pm, date: pd, mode: modeLu(o.paye_mode), reference: str(o.paye_reference, 80) };
      actions.push(`Paiement historique de ${nbfr(pm)} FCFA`);
    }
    ref.factures.set(numero.toLowerCase(), { numero, total_ttc: m.ttc, paye: pm || 0, statut: 'emise', date_emission: date, prevue: true });
    return { statut: 'ok', messages: [], resume: `${numero} · ${d.client_nom} · ${nbfr(m.ttc)} FCFA`, actions: ['Facture historique enregistrée', ...actions], d };
  }
  if (type === 'paiements') {
    const num = str(o.facture, 40);
    if (!num) throw new HttpErr(400, 'N° de facture manquant');
    const f = ref.factures.get(num.toLowerCase());
    if (!f || f.prevue) throw new HttpErr(400, `Facture n° ${num} introuvable : importez ou saisissez d’abord la facture`);
    if (f.statut !== 'emise') throw new HttpErr(400, `La facture n° ${num} est ${f.statut === 'annulee' ? 'annulée' : 'non émise'}`);
    const date = dateLue(o.date, 'Date du paiement');
    if (!date) throw new HttpErr(400, 'Date du paiement manquante');
    if (date >= ref.reprise) throw new HttpErr(400, `Paiement du ${fr(date)} : à partir du ${fr(ref.reprise)}, enregistrez-le comme paiement normal (caisse ou banque)`);
    if (date < f.date_emission) throw new HttpErr(400, 'Le paiement précède la date de la facture');
    const mt = montant(o.montant, 'Montant');
    if (!mt) throw new HttpErr(400, 'Montant manquant');
    const reference = str(o.reference, 80);
    if (ref.paiements.some((p) => p.facture_id === f.id && p.date === date && p.montant === mt && (!reference || !p.reference || p.reference === reference))) return { statut: 'doublon', messages: ['Ce paiement est déjà enregistré'], resume: `${num} · ${nbfr(mt)} FCFA` };
    if (mt > f.total_ttc - f.paye) throw new HttpErr(400, `Le paiement (${nbfr(mt)}) dépasse le reste à payer (${nbfr(f.total_ttc - f.paye)})`);
    f.paye += mt;
    ref.paiements.push({ facture_id: f.id, date, montant: mt, reference });
    return { statut: 'ok', messages: [], resume: `${num} · ${fr(date)} · ${nbfr(mt)} FCFA`, actions: ['Paiement historique enregistré'], d: { facture_id: f.id, numero: f.numero, date, montant: mt, mode: modeLu(o.mode), reference, notes: str(o.notes, 300) } };
  }
  if (type === 'depenses') {
    const date = dateLue(o.date, 'Date');
    if (!date) throw new HttpErr(400, 'Date manquante');
    if (date > ref.jour) throw new HttpErr(400, 'Date dans le futur');
    const nomF = str(o.fournisseur, 150);
    if (!nomF) throw new HttpErr(400, 'Fournisseur ou bénéficiaire manquant');
    const reference = str(o.reference, 80);
    if (!reference) throw new HttpErr(400, 'N° de facture ou de pièce manquant');
    const nature = str(o.nature, 300);
    if (!nature) throw new HttpErr(400, 'Nature de la dépense manquante');
    let frs = trouverTiers(ref, 'fournisseur', nomF);
    if (frs && !frs.actif) throw new HttpErr(400, `Le fournisseur ${frs.nom} est désactivé`);
    if (frs && ref.ff.has(`${frs.id}|${reference.toLowerCase()}`)) return { statut: 'doublon', messages: [`La pièce ${reference} de ${frs.nom} est déjà enregistrée`], resume: `${reference} · ${frs.nom}` };
    const cleNouv = `n:${normNom(nomF)}|${reference.toLowerCase()}`;
    if (ref.ff.has(cleNouv)) return { statut: 'doublon', messages: ['Déjà présente plus haut dans le fichier'], resume: reference };
    if (!frs) {
      if (/^FRS-\d+$/i.test(nomF)) throw new HttpErr(400, `Code fournisseur ${nomF} introuvable`);
      if (!ref.nouveaux.fournisseur.has(normNom(nomF))) { ref.nouveaux.fournisseur.set(normNom(nomF), nomF); actions.push(`Fiche fournisseur « ${nomF} » créée`); }
    }
    const compte = str(o.compte_charge, 10) || '6388';
    if (!/^[26]\d{2,7}$/.test(compte) || !ref.comptes.has(compte)) throw new HttpErr(400, `Compte de charge ${compte} inconnu (classe 6 ou 2)`);
    const x = taxeLue(ref, o.taxe);
    const m = montants(o, x);
    const d = { date, frs_id: frs?.id || null, frs_nom: frs?.nom || ref.nouveaux.fournisseur.get(normNom(nomF)), reference, nature, compte, x, ...m, echeance: new Date(Date.parse(date) + (frs?.delai_paiement || 30) * 86400e3).toISOString().slice(0, 10), departement: str(o.departement, 100), demandeur: str(o.demandeur, 150) };
    const rm = montant(o.regle_montant, 'Montant réglé');
    if (rm) {
      const rd = dateLue(o.regle_date, 'Date du règlement');
      if (!rd) throw new HttpErr(400, 'Date du règlement manquante');
      if (rd >= ref.reprise) throw new HttpErr(400, `Règlement du ${fr(rd)} : à partir du ${fr(ref.reprise)}, enregistrez-le comme règlement normal (caisse ou banque)`);
      if (rm > m.ttc) throw new HttpErr(400, `Montant réglé (${nbfr(rm)}) supérieur au TTC (${nbfr(m.ttc)})`);
      d.reglement = { montant: rm, date: rd, mode: modeLu(o.regle_mode), reference: str(o.regle_reference, 80) };
      actions.push(`Règlement historique de ${nbfr(rm)} FCFA`);
    }
    ref.ff.add(frs ? `${frs.id}|${reference.toLowerCase()}` : cleNouv);
    return { statut: 'ok', messages: [], resume: `${reference} · ${d.frs_nom} · ${nbfr(m.ttc)} FCFA`, actions: ['Dépense historique enregistrée', ...actions], d };
  }
  throw new HttpErr(404, 'Type d’import inconnu');
}

function analyser(ref, type, lignes) {
  return lignes.map((l) => {
    const n = Number(l.n) || 0;
    const o = normaliser(type, l.valeurs);
    if (!Object.values(o).some((v) => v !== '' && v != null)) return { n, statut: 'vide', messages: [], resume: '' };
    try { return { n, ...analyserLigne(ref, type, o) }; } catch (e) {
      if (e instanceof HttpErr) return { n, statut: 'erreur', messages: [e.message], resume: '' };
      throw e;
    }
  });
}

// ---------- Enregistrement d'un lot (une seule transaction D1) ----------
function instructions(c, type, r, importId, at) {
  const u = c.user.id, nom = c.user.nom, s = [];
  const ev = (cible, idExpr, idArgs, action, detail) => s.push(q(c, `INSERT INTO evenements (cible_type,cible_id,at,user_id,nom,action,detail) SELECT ?, (${idExpr}), ?, ?, ?, ?, ?`, cible, ...idArgs, at, u, nom, action, detail));
  const creerTiers = (t, v) => {
    s.push(q(c, `INSERT INTO tiers (type,code,compte,nom,niu,rccm,adresse,ville,telephone,email,contact,delai_paiement,notes,actif,import_id,created_by,created_at)
      SELECT ?, printf('${t === 'client' ? 'CLI' : 'FRS'}-%04d', COALESCE((SELECT MAX(CAST(substr(code,5) AS INTEGER)) FROM tiers WHERE type=?),0)+1), ?, ?,?,?,?,?,?,?,?,?,?,1,?,?,?`,
    t, t, t === 'client' ? '411' : '401', v.nom, v.niu || '', v.rccm || '', v.adresse || '', v.ville || '', v.telephone || '', v.email || '', v.contact || '', v.delai_paiement ?? (t === 'client' ? 45 : 30), v.notes || '', importId, u, at));
    ev('tiers', 'SELECT id FROM tiers WHERE type=? AND import_id=? AND nom=?', [t, importId, v.nom], 'fiche_importee', `${v.nom} (import n° ${importId})`);
  };
  const idTiers = (t, id, nomT) => (id ? ['?', [id]] : ['(SELECT id FROM tiers WHERE type=? AND nom=? ORDER BY id DESC LIMIT 1)', [t, nomT]]);
  const d = r.d;
  if (type === 'clients' || type === 'fournisseurs') creerTiers(d.t, d.v);
  if (type === 'factures') {
    if (!d.client_id && r.actions.some((a) => a.startsWith('Fiche client'))) creerTiers('client', { nom: d.client_nom });
    const [ce, ca] = idTiers('client', d.client_id, d.client_nom);
    s.push(q(c, `INSERT INTO factures (numero,origine,client_id,date_emission,date_echeance,objet,reference_client,conditions,compte_produit,taxe,taux,remise,total_ht,total_taxes,total_ttc,statut,requis,import_id,created_by,etabli_par,created_at)
      SELECT ?, 'historique', ${ce}, ?,?,?,?,'',?,?,?,0,?,?,?,'emise',0,?,?,?,?`, d.numero, ...ca, d.date, d.echeance, d.objet, d.reference_client, d.compte, d.x.code, d.x.taux, d.ht, d.tva, d.ttc, importId, u, nom, at));
    s.push(q(c, `INSERT INTO facture_lignes (facture_id,ordre,designation,quantite,unite,prix_unitaire,montant_ht,remise_pct) SELECT id, 1, ?, 1, '', ?, ?, 0 FROM factures WHERE numero=?`, d.ligne.designation, d.ht, d.ht, d.numero));
    ev('facture', 'SELECT id FROM factures WHERE numero=?', [d.numero], 'historique_importee', `Facture n° ${d.numero} du ${d.date} (${d.ttc} FCFA), saisie a posteriori par l’import n° ${importId}`);
    if (d.paiement) paiement(d.numero, d.paiement);
  }
  function paiement(numero, p) {
    s.push(q(c, `INSERT INTO paiements (numero,facture_id,client_id,date,montant,mode,reference,notes,origine,import_id,created_by,created_at)
      SELECT printf('PAI-%s-%04d', substr(?1,1,4), (SELECT COUNT(*)+1 FROM paiements WHERE substr(numero,5,4)=substr(?1,1,4))), f.id, f.client_id, ?1, ?2, ?3, ?4, ?5, 'historique', ?6, ?7, ?8 FROM factures f WHERE f.numero=?9`,
    p.date, p.montant, p.mode, p.reference || '', p.notes || '', importId, u, at, numero));
    s.push(q(c, 'UPDATE factures SET montant_paye=(SELECT COALESCE(SUM(montant),0) FROM paiements WHERE facture_id=factures.id AND annule=0) WHERE numero=?', numero));
    ev('facture', 'SELECT id FROM factures WHERE numero=?', [numero], 'paiement_historique', `Paiement du ${p.date} · ${p.montant} FCFA · ${MODES[p.mode]}${p.reference ? ` · réf. ${p.reference}` : ''} (import n° ${importId})`);
  }
  if (type === 'paiements') paiement(d.numero, d);
  if (type === 'depenses') {
    if (!d.frs_id && r.actions.some((a) => a.startsWith('Fiche fournisseur'))) creerTiers('fournisseur', { nom: d.frs_nom });
    const [fe, fa] = idTiers('fournisseur', d.frs_id, d.frs_nom);
    s.push(q(c, `INSERT INTO factures_fournisseurs (numero,fournisseur_id,reference,date_facture,date_echeance,nature,compte_charge,departement,demandeur,taxe,taux,total_ht,total_taxes,total_ttc,statut,requis,origine,import_id,created_by,etabli_par,created_at)
      SELECT printf('FF-%s-%04d', substr(?,1,4), (SELECT COUNT(*)+1 FROM factures_fournisseurs WHERE substr(created_at,1,4)=substr(?,1,4))), ${fe}, ?,?,?,?,?,?,?,?,?,?,?,?,'validee',0,'historique',?,?,?,?`,
    at, at, ...fa, d.reference, d.date, d.echeance, d.nature, d.compte, d.departement, d.demandeur, d.x.code, d.x.taux, d.ht, d.tva, d.ttc, importId, u, nom, at));
    const idFF = `SELECT id FROM factures_fournisseurs WHERE fournisseur_id=(${fe}) AND reference=?`;
    ev('ff', idFF, [...fa, d.reference], 'historique_importee', `${d.frs_nom} · réf. ${d.reference} du ${d.date} · ${d.ttc} FCFA (import n° ${importId})`);
    if (d.reglement) {
      const g = d.reglement;
      s.push(q(c, `INSERT INTO reglements (numero,facture_ff_id,fournisseur_id,date,montant,mode,reference,origine,import_id,created_by,created_at)
        SELECT printf('REG-%s-%04d', substr(?,1,4), (SELECT COUNT(*)+1 FROM reglements WHERE substr(numero,5,4)=substr(?,1,4))), f.id, f.fournisseur_id, ?, ?, ?, ?, 'historique', ?, ?, ? FROM factures_fournisseurs f WHERE f.id=(${idFF})`,
      g.date, g.date, g.date, g.montant, g.mode, g.reference, importId, u, at, ...fa, d.reference));
      s.push(q(c, `UPDATE factures_fournisseurs SET montant_regle=(SELECT COALESCE(SUM(montant),0) FROM reglements WHERE facture_ff_id=factures_fournisseurs.id AND annule=0) WHERE id=(${idFF})`, ...fa, d.reference));
      ev('ff', idFF, [...fa, d.reference], 'reglement_historique', `Règlement du ${g.date} · ${g.montant} FCFA (import n° ${importId})`);
    }
  }
  return s;
}

const resumeImport = (r) => r.map((x) => ({ n: x.n, statut: x.statut, resume: x.resume, messages: x.messages, actions: x.actions || [] }));

async function verifier(c, type) {
  exigerSaisie(c);
  const b = await lireCorps(c, 4e6);
  const lignes = Array.isArray(b.lignes) ? b.lignes : [];
  if (!lignes.length) err(400, 'Le fichier ne contient aucune ligne de données');
  if (lignes.length > 3000) err(400, '3 000 lignes au maximum par import : découpez le fichier');
  const r = analyser(await reference(c), type, lignes).filter((x) => x.statut !== 'vide');
  return json({ type, lignes: resumeImport(r), totaux: compter(r) });
}
const compter = (r) => ({ ok: r.filter((x) => x.statut === 'ok').length, doublons: r.filter((x) => x.statut === 'doublon').length, erreurs: r.filter((x) => x.statut === 'erreur').length });

// Confirmation par lots : le navigateur envoie les lignes par paquets ; chaque paquet est revérifié puis enregistré d'un bloc.
async function confirmer(c, type) {
  exigerSaisie(c);
  const b = await lireCorps(c, 4e6);
  const lignes = Array.isArray(b.lignes) ? b.lignes : [];
  if (lignes.length > 100) err(400, 'Lot trop grand (100 lignes au maximum)');
  let importId = Number(b.import_id) || 0;
  const at = nowIso();
  if (!importId) {
    importId = await q(c, 'INSERT INTO imports (type,fichier,created_by,created_at) VALUES (?,?,?,?) RETURNING id', type, str(b.fichier, 200), c.user.id, at).first('id');
    await audit(c, 'import_commence', `import ${importId}`, { type, fichier: str(b.fichier, 200) });
  } else {
    const imp = await q(c, 'SELECT * FROM imports WHERE id=? AND type=? AND created_by=?', importId, type, c.user.id).first();
    if (!imp) err(404, 'Import introuvable');
  }
  const r = analyser(await reference(c), type, lignes).filter((x) => x.statut !== 'vide');
  const ok = r.filter((x) => x.statut === 'ok');
  const stmts = ok.flatMap((x) => instructions(c, type, x, importId, at));
  if (stmts.length) await c.env.DB.batch(stmts);
  const imp = await q(c, 'SELECT resultat FROM imports WHERE id=?', importId).first();
  const tout = [...JSON.parse(imp.resultat || '[]'), ...resumeImport(r)];
  const t = compter(tout);
  await q(c, 'UPDATE imports SET resultat=?, nb_lignes=?, nb_crees=?, nb_ignores=? WHERE id=?', JSON.stringify(tout), tout.length, t.ok, t.doublons + t.erreurs, importId).run();
  if (b.dernier) await audit(c, 'import_termine', `import ${importId}`, { type, ...t });
  return json({ import_id: importId, lot: compter(r), totaux: t });
}

// ---------- Modèles à télécharger ----------
async function modele(c, type, format) {
  exigerLecture(c);
  const M = MODELES[type];
  if (!M) err(404, 'Modèle inconnu');
  const entetes = M.colonnes.map((x) => x[1] + (x[2] ? ' *' : ''));
  if (format === 'csv') {
    return new Response('﻿' + entetes.map((h) => `"${h.replace(/"/g, '""')}"`).join(';') + '\r\n', { headers: {
      'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="modele-import-${type}.csv"`, 'cache-control': 'no-store' } });
  }
  const notice = [['Colonne', 'Obligatoire', 'Explication'], ...M.colonnes.map((x) => [x[1], x[2] ? 'Oui' : 'Non', x[3]]),
    [], ['Règles', '', ''],
    ['Une ligne par élément', '', 'Remplissez la feuille « Données » à partir de la ligne 2. Ne modifiez pas la ligne des titres.'],
    ['Dates', '', 'JJ/MM/AAAA (ex. 15/03/2026) ou date Excel.'],
    ['Montants', '', 'En FCFA, sans décimales. Les espaces sont acceptés (1 250 000).'],
    ['Doublons', '', 'Une ligne déjà présente dans GroupSystem est signalée et ignorée : rien n’est jamais écrasé.'],
    ['Vérification', '', 'Après le dépôt du fichier, GroupSystem montre ce qui sera créé, les doublons et les erreurs. Rien n’est enregistré avant votre confirmation.']];
  const feuilles = [
    { nom: 'Données', lignes: [entetes], largeurs: M.colonnes.map((x) => Math.max(14, Math.min(40, x[1].length + 6))), textes: M.colonnes.map((x, i) => (['numero', 'facture', 'niu', 'rccm', 'telephone', 'reference', 'paye_reference', 'regle_reference', 'reference_client', 'compte_produit', 'compte_charge'].includes(x[0]) ? i : -1)).filter((i) => i >= 0) },
    { nom: 'Notice', lignes: notice, largeurs: [30, 12, 90] },
  ];
  if (['factures', 'depenses'].includes(type)) {
    const { results: taxes } = await q(c, 'SELECT code, libelle, taux FROM taxes WHERE actif=1 ORDER BY taux').all();
    const { results: cpts } = await q(c, `SELECT numero, intitule FROM comptes WHERE actif=1 AND substr(numero,1,1)=? AND length(numero)>=3 ORDER BY numero`, type === 'factures' ? '7' : '6').all();
    feuilles.push({ nom: 'Référentiel', lignes: [['Taxe (code)', 'Libellé', 'Taux %', '', 'Compte', 'Intitulé', '', 'Mode de paiement'],
      ...Array.from({ length: Math.max(taxes.length, cpts.length, 6) }, (_, i) => [taxes[i]?.code ?? '', taxes[i]?.libelle ?? '', taxes[i]?.taux ?? '', '', cpts[i]?.numero ?? '', cpts[i]?.intitule ?? '', '', Object.values(MODES)[i] ?? ''])], largeurs: [14, 30, 8, 3, 10, 40, 3, 20] });
  }
  return new Response(classeur(feuilles), { headers: {
    'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'content-disposition': `attachment; filename="modele-import-${type}.xlsx"`, 'cache-control': 'no-store' } });
}

export async function routesImports(c, p, m) {
  let r;
  if ((r = p.match(/^\/api\/import\/modeles\/(clients|fournisseurs|factures|paiements|depenses)\.(xlsx|csv)$/)) && m === 'GET') return modele(c, r[1], r[2]);
  if ((r = p.match(/^\/api\/import\/(clients|fournisseurs|factures|paiements|depenses)\/verifier$/)) && m === 'POST') return verifier(c, r[1]);
  if ((r = p.match(/^\/api\/import\/(clients|fournisseurs|factures|paiements|depenses)\/confirmer$/)) && m === 'POST') return confirmer(c, r[1]);
  if (p === '/api/imports' && m === 'GET') {
    exigerLecture(c);
    return json((await q(c, 'SELECT i.id, i.type, i.fichier, i.nb_lignes, i.nb_crees, i.nb_ignores, i.created_at, u.nom AS par FROM imports i LEFT JOIN users u ON u.id=i.created_by ORDER BY i.id DESC LIMIT 200').all()).results);
  }
  if ((r = p.match(/^\/api\/imports\/(\d+)$/)) && m === 'GET') {
    exigerLecture(c);
    const i = await q(c, 'SELECT i.*, u.nom AS par FROM imports i LEFT JOIN users u ON u.id=i.created_by WHERE i.id=?', +r[1]).first();
    if (!i) err(404, 'Import introuvable');
    i.resultat = JSON.parse(i.resultat || '[]');
    return json(i);
  }
  if (p === '/api/compta/synchroniser' && m === 'POST') {
    exigerSaisie(c);
    return json({ ecritures: await synchroniser(c) });
  }
  return null;
}
