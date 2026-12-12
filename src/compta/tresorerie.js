// Trésorerie : comptes bancaires et Mobile Money, opérations, relevés, rapprochement, registre des chèques.
import { err, q, str, entier, dateValide, lireCorps, json, nowIso, audit, a, exiger, exigerLecture, exigerSaisie, confirmer } from '../core.js';
import { aujourdhui, sha256 } from '../lib.js';
import { synchroniser } from './ecritures.js';

export const TYPES_OP = {
  depot: 'Dépôt / versement', retrait: 'Retrait', virement_recu: 'Virement reçu', virement_emis: 'Virement émis', frais: 'Frais bancaires',
  agios: 'Agios et intérêts', remise_cheque: 'Remise de chèques', cheque_emis: 'Chèque émis', mobile_money: 'Mobile Money', carte: 'Carte bancaire', autre: 'Autre',
};
const SENS_DEFAUT = { depot: 'E', virement_recu: 'E', remise_cheque: 'E', retrait: 'S', virement_emis: 'S', frais: 'S', agios: 'S', cheque_emis: 'S' };
export const STATUTS_CHEQUE = { recu: 'Reçu', emis: 'Émis', en_attente: "En attente d'encaissement", depose: 'Déposé en banque', encaisse: 'Encaissé', rejete: 'Rejeté', annule: 'Annulé' };
// Transitions permises : [statut de départ] → statuts possibles.
const TRANSITIONS = { recu: ['depose', 'encaisse', 'rejete', 'annule'], depose: ['encaisse', 'rejete'], encaisse: ['rejete'], emis: ['en_attente', 'encaisse', 'annule'], en_attente: ['encaisse', 'annule'] };

const SQL_SOLDE_BQ = "(SELECT COALESCE(SUM(CASE sens WHEN 'E' THEN montant ELSE -montant END),0) FROM operations_bancaires WHERE annule=0 AND banque_id=b.id)";

export async function banque(c, id) {
  const b = await q(c, `SELECT b.*, b.solde_initial + ${SQL_SOLDE_BQ} AS solde FROM banques b WHERE b.id=?`, id).first();
  if (!b) err(404, 'Compte bancaire introuvable');
  return b;
}
export async function banqueParDefaut(c) {
  return q(c, 'SELECT * FROM banques WHERE actif=1 ORDER BY id LIMIT 1').first();
}
export async function listeBanques(c) {
  const { results } = await q(c, `SELECT b.*, b.solde_initial + ${SQL_SOLDE_BQ} AS solde,
    (SELECT COUNT(*) FROM operations_bancaires o WHERE o.banque_id=b.id AND o.annule=0 AND o.releve_ligne_id IS NULL) AS non_rapprochees
    FROM banques b ORDER BY b.actif DESC, b.id`).all();
  return results;
}

// Enregistre une opération bancaire ; l'écriture du journal de la banque suit automatiquement.
export async function insererOperation(c, o) {
  const b = await banque(c, o.banque_id);
  if (!b.actif) err(400, 'Ce compte bancaire est désactivé');
  const r = await q(c, `INSERT INTO operations_bancaires (numero,banque_id,date,sens,type,libelle,montant,reference,compte_contrepartie,tiers,origine_type,origine_id,created_by,created_at)
    SELECT printf('OPB-%s-%05d', substr(?2,1,4), (SELECT COUNT(*)+1 FROM operations_bancaires WHERE substr(date,1,4)=substr(?2,1,4))), ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13
    RETURNING id, numero`, o.banque_id, o.date, o.sens, o.type, str(o.libelle, 200), o.montant, str(o.reference, 80), o.compte_contrepartie, str(o.tiers, 150),
  o.origine_type ?? null, o.origine_id ?? null, c.user.id, nowIso()).first();
  await audit(c, 'operation_bancaire', r.numero, { banque: b.nom, sens: o.sens, montant: o.montant, libelle: o.libelle });
  await synchroniser(c);
  return r;
}
export async function annulerOperationsDe(c, origine_type, origine_id, motif) {
  await q(c, 'UPDATE operations_bancaires SET annule=1, motif_annulation=? WHERE origine_type=? AND origine_id=? AND annule=0', motif, origine_type, origine_id).run();
}

// ---------- Chèques ----------
export async function insererCheque(c, h) {
  try {
    const r = await q(c, `INSERT INTO cheques (sens,numero,banque_tiree,banque_id,nom_tiers,montant,date_emission,date_reception,date_encaissement_prevue,motif,
      origine_type,origine_id,origine_libelle,compte_contrepartie,statut,created_by,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id`,
    h.sens, str(h.numero, 40), str(h.banque_tiree, 80), h.banque_id ?? null, str(h.nom_tiers, 150), h.montant, h.date_emission ?? null, h.date_reception ?? null,
    h.date_encaissement_prevue ?? null, str(h.motif, 300), h.origine_type ?? null, h.origine_id ?? null, str(h.origine_libelle, 150), h.compte_contrepartie || '411',
    h.sens === 'emis' ? 'emis' : 'recu', c.user.id, nowIso()).first();
    await audit(c, h.sens === 'emis' ? 'cheque_emis' : 'cheque_recu', h.numero, { montant: h.montant, tiers: h.nom_tiers });
    return r.id;
  } catch (e) {
    if (String(e).includes('UNIQUE')) err(409, `Le chèque n° ${h.numero} est déjà enregistré`);
    throw e;
  }
}

async function chargerCheque(c, id) {
  const h = await q(c, 'SELECT ch.*, b.nom AS banque_nom FROM cheques ch LEFT JOIN banques b ON b.id=ch.banque_id WHERE ch.id=?', id).first();
  if (!h) err(404, 'Chèque introuvable');
  return h;
}

// Changement de statut d'un chèque, avec ses effets en banque et en comptabilité.
async function statutCheque(c, id) {
  exigerSaisie(c);
  const b = await lireCorps(c);
  const h = await chargerCheque(c, id);
  const vers = str(b.statut, 20);
  if (!(TRANSITIONS[h.statut] || []).includes(vers)) err(409, `Un chèque « ${STATUTS_CHEQUE[h.statut]} » ne peut pas passer à « ${STATUTS_CHEQUE[vers] || vers} »`);
  const date = b.date ? dateValide(b.date) : aujourdhui();
  if (date > aujourdhui()) err(400, 'La date ne peut pas être dans le futur');
  const motif = str(b.motif, 300);
  if (['rejete', 'annule'].includes(vers)) {
    if (!motif) err(400, 'Indiquez le motif');
    if (!a(c, 'valider') && !a(c, 'admin') && vers === 'annule') err(403, 'Seule la Direction peut annuler un chèque');
    await confirmer(c, b.password);
  }
  const maj = { statut: vers };
  if (vers === 'depose') { maj.date_depot = date; maj.banque_id = b.banque_id ? entier(b.banque_id, 'Banque', { min: 1 }) : h.banque_id; if (!maj.banque_id) err(400, 'Choisissez la banque de dépôt'); }
  if (vers === 'encaisse') {
    maj.date_encaissement = date;
    if (h.sens === 'recu') {
      const bid = b.banque_id ? entier(b.banque_id, 'Banque', { min: 1 }) : h.banque_id;
      if (!bid) err(400, 'Choisissez la banque où le chèque est encaissé');
      maj.banque_id = bid;
      const op = await insererOperation(c, { banque_id: bid, date, sens: 'E', type: 'remise_cheque', libelle: `Encaissement chèque n° ${h.numero} ${h.nom_tiers}`, montant: h.montant, reference: h.numero, compte_contrepartie: '513', tiers: h.nom_tiers, origine_type: 'cheque', origine_id: h.id });
      maj.operation_id = op.id;
    }
  }
  if (vers === 'rejete' || vers === 'annule') {
    maj.motif_rejet = motif;
    if (h.sens === 'recu' && h.statut === 'encaisse') {
      await insererOperation(c, { banque_id: h.banque_id, date, sens: 'S', type: 'autre', libelle: `Rejet chèque n° ${h.numero} ${h.nom_tiers}`, montant: h.montant, reference: h.numero, compte_contrepartie: '513', tiers: h.nom_tiers, origine_type: 'cheque-rejet', origine_id: h.id });
    }
    if (h.sens === 'emis') await annulerOperationsDe(c, 'cheque', h.id, `Chèque n° ${h.numero} ${vers === 'rejete' ? 'rejeté' : 'annulé'} : ${motif}`);
    // Le paiement ou règlement lié est annulé aussi : la facture redevient due.
    const m2 = `Chèque n° ${h.numero} ${vers === 'rejete' ? 'rejeté' : 'annulé'} : ${motif}`;
    if (h.origine_type === 'paiement') {
      await c.env.DB.batch([
        q(c, 'UPDATE paiements SET annule=1, motif_annulation=? WHERE id=? AND annule=0', m2, h.origine_id),
        q(c, "UPDATE documents SET statut='annule', motif=? WHERE id=(SELECT recu_id FROM paiements WHERE id=?) AND statut<>'annule'", m2, h.origine_id),
        q(c, 'UPDATE factures SET montant_paye=(SELECT COALESCE(SUM(montant),0) FROM paiements WHERE facture_id=factures.id AND annule=0) WHERE id=(SELECT facture_id FROM paiements WHERE id=?)', h.origine_id),
      ]);
    }
    if (h.origine_type === 'reglement') {
      await c.env.DB.batch([
        q(c, 'UPDATE reglements SET annule=1, motif_annulation=? WHERE id=? AND annule=0', m2, h.origine_id),
        q(c, 'UPDATE factures_fournisseurs SET montant_regle=(SELECT COALESCE(SUM(montant),0) FROM reglements WHERE facture_ff_id=factures_fournisseurs.id AND annule=0) WHERE id=(SELECT facture_ff_id FROM reglements WHERE id=?)', h.origine_id),
      ]);
    }
  }
  const cles = Object.keys(maj);
  const r = await q(c, `UPDATE cheques SET ${cles.map((k) => `${k}=?`).join(',')} WHERE id=? AND statut=?`, ...cles.map((k) => maj[k]), id, h.statut).run();
  if (!r.meta.changes) err(409, 'Le chèque a changé entre-temps : rechargez la page');
  await audit(c, 'cheque_statut', h.numero, { de: h.statut, vers, motif });
  await synchroniser(c);
  return chargerCheque(c, id);
}

async function creerChequeLibre(c) {
  exigerSaisie(c);
  const b = await lireCorps(c);
  const sens = b.sens === 'emis' ? 'emis' : 'recu';
  const numero = str(b.numero, 40);
  if (!numero) err(400, 'Indiquez le numéro du chèque');
  const nom = str(b.nom_tiers, 150);
  if (!nom) err(400, sens === 'emis' ? 'Indiquez le bénéficiaire' : "Indiquez l'émetteur");
  const montant = entier(b.montant, 'Montant', { min: 1 });
  const compte = str(b.compte_contrepartie, 10);
  if (!/^\d{3,8}$/.test(compte) || !(await q(c, 'SELECT 1 FROM comptes WHERE numero=?', compte).first())) err(400, 'Choisissez le compte de contrepartie');
  const date = b.date ? dateValide(b.date) : aujourdhui();
  if (date > aujourdhui()) err(400, 'La date ne peut pas être dans le futur');
  let banque_id = null;
  if (sens === 'emis') {
    // Un chèque émis hors facture fournisseur ou demande de décaissement engage l'entreprise : Direction uniquement.
    if (!a(c, 'valider') && !a(c, 'admin')) err(403, 'Un chèque émis passe par une demande de décaissement ou une facture fournisseur validée. Seule la Direction peut en enregistrer un directement.');
    await confirmer(c, b.password);
    banque_id = entier(b.banque_id, 'Banque', { min: 1 });
  }
  const id = await insererCheque(c, { sens, numero, banque_tiree: str(b.banque_tiree, 80), banque_id, nom_tiers: nom, montant, date_emission: sens === 'emis' ? date : null, date_reception: sens === 'recu' ? date : null, date_encaissement_prevue: b.date_encaissement_prevue ? dateValide(b.date_encaissement_prevue) : null, motif: b.motif, origine_libelle: str(b.origine_libelle, 150), compte_contrepartie: compte });
  if (sens === 'emis') {
    const op = await insererOperation(c, { banque_id, date, sens: 'S', type: 'cheque_emis', libelle: `Chèque n° ${numero} à ${nom}${b.motif ? ' – ' + str(b.motif, 100) : ''}`, montant, reference: numero, compte_contrepartie: compte, tiers: nom, origine_type: 'cheque', origine_id: id });
    await q(c, 'UPDATE cheques SET operation_id=? WHERE id=?', op.id, id).run();
  }
  await synchroniser(c);
  return json(await chargerCheque(c, id), 201);
}

// ---------- Relevés et rapprochement ----------
const normEntete = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z]/g, '');
function nombre(s) {
  const t = String(s ?? '').replace(/[\s  ]/g, '').replace(/[^\d,.-]/g, '');
  if (!t) return 0;
  const v = Number(t.includes(',') && !t.includes('.') ? t.replace(',', '.') : t.replace(/,/g, ''));
  return Number.isFinite(v) ? Math.round(v) : NaN;
}
function dateRel(s) {
  const t = String(s || '').trim();
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (m) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return null;
}
function lireCsv(texte) {
  const lignes = texte.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  if (lignes.length < 2) err(400, 'Le fichier ne contient pas de lignes');
  const sep = [';', '\t', ','].sort((x, y) => lignes[0].split(y).length - lignes[0].split(x).length)[0];
  const decoupe = (l) => { const r = []; let cur = '', g = false; for (const ch of l) { if (ch === '"') g = !g; else if (ch === sep && !g) { r.push(cur); cur = ''; } else cur += ch; } r.push(cur); return r.map((x) => x.trim()); };
  const ent = decoupe(lignes[0]).map(normEntete);
  const col = (...noms) => ent.findIndex((h) => noms.some((n) => h.startsWith(n)));
  const iDate = col('dateoperation', 'date'), iLib = col('libelle', 'description', 'designation', 'operation', 'motif');
  const iDeb = col('debit', 'retrait', 'sortie'), iCre = col('credit', 'versement', 'entree'), iMt = col('montant'), iRef = col('reference', 'ref', 'piece');
  if (iDate < 0 || iLib < 0 || (iMt < 0 && (iDeb < 0 || iCre < 0))) err(400, 'Colonnes non reconnues : il faut au moins Date, Libellé et Débit/Crédit (ou Montant).');
  return lignes.slice(1).map((l, n) => {
    const v = decoupe(l);
    const date = dateRel(v[iDate]);
    if (!date) err(400, `Ligne ${n + 2} : date illisible (« ${v[iDate] || ''} »)`);
    let debit = iDeb >= 0 ? Math.abs(nombre(v[iDeb])) : 0, credit = iCre >= 0 ? Math.abs(nombre(v[iCre])) : 0;
    if (iMt >= 0 && !debit && !credit) { const m = nombre(v[iMt]); if (m < 0) debit = -m; else credit = m; }
    if (Number.isNaN(debit) || Number.isNaN(credit)) err(400, `Ligne ${n + 2} : montant illisible`);
    return { date, libelle: str(v[iLib], 200) || 'Sans libellé', reference: iRef >= 0 ? str(v[iRef], 80) : '', sens: credit > 0 ? 'E' : 'S', montant: credit || debit };
  }).filter((x) => x.montant > 0);
}

async function importerReleve(c, banqueId) {
  exigerSaisie(c);
  const b = await lireCorps(c);
  await banque(c, banqueId);
  const lignes = lireCsv(String(b.contenu || ''));
  if (lignes.length > 3000) err(400, '3 000 lignes au maximum par import');
  const dates = lignes.map((l) => l.date).sort();
  const rel = await q(c, 'INSERT INTO releves (banque_id,nom_fichier,du,au,nb_lignes,created_by,created_at) VALUES (?,?,?,?,?,?,?) RETURNING id', banqueId, str(b.nom_fichier, 150) || 'relevé.csv', dates[0], dates[dates.length - 1], lignes.length, c.user.id, nowIso()).first('id');
  const vus = {};
  let nouvelles = 0;
  const stmts = [];
  for (const l of lignes) {
    const base = `${banqueId}|${l.date}|${l.sens}|${l.montant}|${l.libelle}|${l.reference}`;
    vus[base] = (vus[base] || 0) + 1;
    const emp = await sha256(`${base}|${vus[base]}`);
    stmts.push(q(c, 'INSERT OR IGNORE INTO releve_lignes (releve_id,banque_id,date,libelle,sens,montant,reference,empreinte) VALUES (?,?,?,?,?,?,?,?)', rel, banqueId, l.date, l.libelle, l.sens, l.montant, l.reference, emp));
  }
  for (let i = 0; i < stmts.length; i += 100) {
    const res = await c.env.DB.batch(stmts.slice(i, i + 100));
    nouvelles += res.reduce((s, r) => s + (r.meta?.changes || 0), 0);
  }
  await q(c, 'UPDATE releves SET nb_lignes=? WHERE id=?', nouvelles, rel).run();
  await audit(c, 'releve_importe', String(banqueId), { lignes: lignes.length, nouvelles });
  return json({ lignes: lignes.length, nouvelles, doublons: lignes.length - nouvelles }, 201);
}

async function rapprochement(c, banqueId) {
  exigerLecture(c);
  const b = await banque(c, banqueId);
  const { results: rel } = await q(c, `SELECT l.*, o.numero AS op_numero, o.libelle AS op_libelle, o.date AS op_date FROM releve_lignes l
    LEFT JOIN operations_bancaires o ON o.id=l.operation_id WHERE l.banque_id=? ORDER BY l.date DESC, l.id DESC LIMIT 1000`, banqueId).all();
  const { results: ops } = await q(c, 'SELECT * FROM operations_bancaires WHERE banque_id=? AND annule=0 AND releve_ligne_id IS NULL ORDER BY date, id', banqueId).all();
  // Suggestions : même sens, même montant, dates à 7 jours au plus.
  for (const l of rel) {
    if (l.operation_id) continue;
    l.suggestions = ops.filter((o) => o.sens === l.sens && o.montant === l.montant && Math.abs(Date.parse(o.date) - Date.parse(l.date)) <= 7 * 86400e3)
      .map((o) => ({ id: o.id, numero: o.numero, date: o.date, libelle: o.libelle }));
  }
  const nonRappReleve = rel.filter((l) => !l.operation_id);
  const somme = (l, s) => l.filter((x) => x.sens === s).reduce((t, x) => t + x.montant, 0);
  return json({
    banque: b, a_releve: rel.length > 0, lignes: rel, operations_non_rapprochees: ops,
    totaux: {
      releve_non_rapproche_entrees: somme(nonRappReleve, 'E'), releve_non_rapproche_sorties: somme(nonRappReleve, 'S'),
      ops_non_rapprochees_entrees: somme(ops, 'E'), ops_non_rapprochees_sorties: somme(ops, 'S'),
      rapprochees: rel.length - nonRappReleve.length, a_traiter: nonRappReleve.length,
    },
  });
}

async function associer(c) {
  exigerSaisie(c);
  const b = await lireCorps(c);
  const l = await q(c, 'SELECT * FROM releve_lignes WHERE id=?', entier(b.ligne_id, 'Ligne', { min: 1 })).first();
  if (!l) err(404, 'Ligne de relevé introuvable');
  if (b.dissocier) {
    if (!l.operation_id) err(409, "Cette ligne n'est pas rapprochée");
    await c.env.DB.batch([q(c, 'UPDATE operations_bancaires SET releve_ligne_id=NULL WHERE id=?', l.operation_id), q(c, 'UPDATE releve_lignes SET operation_id=NULL WHERE id=?', l.id)]);
    await audit(c, 'rapprochement_annule', String(l.id));
    return json({ ok: true });
  }
  if (l.operation_id) err(409, 'Cette ligne est déjà rapprochée');
  const o = await q(c, 'SELECT * FROM operations_bancaires WHERE id=?', entier(b.operation_id, 'Opération', { min: 1 })).first();
  if (!o || o.annule || o.banque_id !== l.banque_id) err(400, 'Opération invalide pour ce compte');
  if (o.releve_ligne_id) err(409, 'Cette opération est déjà rapprochée');
  if (o.sens !== l.sens || o.montant !== l.montant) err(400, `Montants ou sens différents : relevé ${l.montant} (${l.sens}), opération ${o.montant} (${o.sens})`);
  await c.env.DB.batch([q(c, 'UPDATE operations_bancaires SET releve_ligne_id=? WHERE id=? AND releve_ligne_id IS NULL', l.id, o.id), q(c, 'UPDATE releve_lignes SET operation_id=? WHERE id=?', o.id, l.id)]);
  await audit(c, 'rapprochement', o.numero, { ligne: l.id });
  return json({ ok: true });
}

// Ligne du relevé sans opération (frais, agios, virement non saisi) : créer l'opération et la rapprocher.
async function creerDepuisReleve(c, ligneId) {
  exigerSaisie(c);
  const b = await lireCorps(c);
  const l = await q(c, 'SELECT * FROM releve_lignes WHERE id=?', ligneId).first();
  if (!l) err(404, 'Ligne de relevé introuvable');
  if (l.operation_id) err(409, 'Cette ligne est déjà rapprochée');
  const compte = str(b.compte_contrepartie, 10);
  if (!(await q(c, 'SELECT 1 FROM comptes WHERE numero=?', compte).first())) err(400, 'Choisissez le compte de contrepartie');
  const type = TYPES_OP[b.type] ? b.type : 'autre';
  const op = await insererOperation(c, { banque_id: l.banque_id, date: l.date, sens: l.sens, type, libelle: str(b.libelle, 200) || l.libelle, montant: l.montant, reference: l.reference, compte_contrepartie: compte, tiers: str(b.tiers, 150), origine_type: 'releve', origine_id: l.id });
  await c.env.DB.batch([q(c, 'UPDATE operations_bancaires SET releve_ligne_id=? WHERE id=?', l.id, op.id), q(c, 'UPDATE releve_lignes SET operation_id=? WHERE id=?', op.id, l.id)]);
  return json(op, 201);
}

// ---------- Comptes bancaires ----------
async function creerBanque(c) {
  exiger(c, 'admin');
  const b = await lireCorps(c);
  const nom = str(b.nom, 120);
  if (!nom) err(400, 'Indiquez le nom de la banque ou de l’opérateur');
  const type = b.type === 'mobile_money' ? 'mobile_money' : 'banque';
  const compte = str(b.compte_comptable, 10);
  if (!/^5\d{2,7}$/.test(compte)) err(400, 'Le compte comptable doit être un compte de trésorerie (classe 5), par exemple 5212');
  if (await q(c, 'SELECT 1 FROM banques WHERE compte_comptable=?', compte).first()) err(409, 'Ce compte comptable est déjà utilisé par un autre compte bancaire');
  const n = await q(c, 'SELECT COUNT(*) n FROM banques').first('n');
  const journal = `BQ${n + 1}`;
  const date = b.date_solde_initial ? dateValide(b.date_solde_initial) : aujourdhui();
  await c.env.DB.batch([
    q(c, 'INSERT OR IGNORE INTO comptes (numero,intitule,classe,actif,created_at) VALUES (?,?,5,1,?)', compte, nom, nowIso()),
    q(c, 'INSERT OR IGNORE INTO journaux (code,intitule,type,compte) VALUES (?,?,?,?)', journal, nom, 'banque', compte),
    q(c, `INSERT INTO banques (type,nom,agence,numero_compte,iban,swift,compte_comptable,journal,solde_initial,date_solde_initial,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      type, nom, str(b.agence, 120), str(b.numero_compte, 60), str(b.iban, 60), str(b.swift, 20), compte, journal, entier(b.solde_initial ?? 0, 'Solde initial', { min: -1e12 }), date, nowIso()),
  ]);
  await audit(c, 'banque_creee', nom, { compte, journal });
  return json({ ok: true }, 201);
}

async function operationsBanque(c, id) {
  exigerLecture(c);
  const b = await banque(c, id);
  const sp = c.url.searchParams;
  const au = sp.get('au') ? dateValide(sp.get('au')) : aujourdhui();
  const du = sp.get('du') ? dateValide(sp.get('du')) : `${au.slice(0, 7)}-01`;
  const avant = await q(c, "SELECT COALESCE(SUM(CASE sens WHEN 'E' THEN montant ELSE -montant END),0) s FROM operations_bancaires WHERE annule=0 AND banque_id=? AND date<?", id, du).first('s');
  const { results } = await q(c, `SELECT o.*, u.nom AS saisi_par FROM operations_bancaires o LEFT JOIN users u ON u.id=o.created_by
    WHERE o.banque_id=? AND o.date BETWEEN ? AND ? ORDER BY o.date, o.id`, id, du, au).all();
  let s = b.solde_initial + avant, e = 0, so = 0;
  for (const r of results) { if (!r.annule) { if (r.sens === 'E') { s += r.montant; e += r.montant; } else { s -= r.montant; so += r.montant; } } r.solde = s; }
  return json({ banque: b, du, au, ouverture: b.solde_initial + avant, entrees: e, sorties: so, cloture: s, lignes: results });
}

async function creerOperationManuelle(c, id) {
  exigerSaisie(c);
  const b = await lireCorps(c);
  const type = TYPES_OP[b.type] ? b.type : 'autre';
  const sens = SENS_DEFAUT[type] || (b.sens === 'S' ? 'S' : 'E');
  const date = b.date ? dateValide(b.date) : aujourdhui();
  if (date > aujourdhui()) err(400, 'La date ne peut pas être dans le futur');
  const libelle = str(b.libelle, 200);
  if (!libelle) err(400, 'Indiquez le libellé');
  const compte = str(b.compte_contrepartie, 10);
  if (!(await q(c, 'SELECT 1 FROM comptes WHERE numero=?', compte).first())) err(400, 'Choisissez le compte de contrepartie');
  const bq = await banque(c, id);
  if (compte === bq.compte_comptable) err(400, 'La contrepartie ne peut pas être le compte de la banque lui-même');
  const op = await insererOperation(c, { banque_id: id, date, sens, type, libelle, montant: entier(b.montant, 'Montant', { min: 1 }), reference: b.reference, compte_contrepartie: compte, tiers: b.tiers, origine_type: 'manuelle' });
  return json(op, 201);
}

async function annulerOperation(c, id) {
  exiger(c, 'valider', 'admin');
  const b = await lireCorps(c);
  const motif = str(b.motif, 300);
  if (!motif) err(400, "Indiquez le motif de l'annulation");
  await confirmer(c, b.password);
  const o = await q(c, 'SELECT * FROM operations_bancaires WHERE id=?', id).first();
  if (!o) err(404, 'Opération introuvable');
  if (o.annule) err(409, 'Opération déjà annulée');
  if (!['manuelle', 'releve'].includes(o.origine_type)) err(409, "Cette opération vient d'un paiement, d'un règlement, d'un chèque ou d'une pièce de caisse : annulez-la depuis son origine");
  await c.env.DB.batch([
    q(c, 'UPDATE operations_bancaires SET annule=1, motif_annulation=?, releve_ligne_id=NULL WHERE id=?', motif, id),
    q(c, 'UPDATE releve_lignes SET operation_id=NULL WHERE operation_id=?', id),
  ]);
  await audit(c, 'operation_annulee', o.numero, motif);
  await synchroniser(c);
  return json({ ok: true });
}

export async function routesTresorerie(c, p, m) {
  let r;
  if (p === '/api/banques' && m === 'GET') { exigerLecture(c); return json({ banques: await listeBanques(c), types: TYPES_OP }); }
  if (p === '/api/banques' && m === 'POST') return creerBanque(c);
  if ((r = p.match(/^\/api\/banques\/(\d+)\/operations$/)) && m === 'GET') return operationsBanque(c, +r[1]);
  if ((r = p.match(/^\/api\/banques\/(\d+)\/operations$/)) && m === 'POST') return creerOperationManuelle(c, +r[1]);
  if ((r = p.match(/^\/api\/operations\/(\d+)\/annuler$/)) && m === 'POST') return annulerOperation(c, +r[1]);
  if ((r = p.match(/^\/api\/banques\/(\d+)\/releves$/)) && m === 'POST') return importerReleve(c, +r[1]);
  if ((r = p.match(/^\/api\/banques\/(\d+)\/rapprochement$/)) && m === 'GET') return rapprochement(c, +r[1]);
  if (p === '/api/rapprochement' && m === 'POST') return associer(c);
  if ((r = p.match(/^\/api\/releve-lignes\/(\d+)\/operation$/)) && m === 'POST') return creerDepuisReleve(c, +r[1]);
  if (p === '/api/cheques' && m === 'GET') {
    exigerLecture(c);
    const { results } = await q(c, 'SELECT ch.*, b.nom AS banque_nom, (SELECT COUNT(*) FROM fichiers f WHERE f.cible_type=\'cheque\' AND f.cible_id=ch.id AND f.retire=0) AS nb_fichiers FROM cheques ch LEFT JOIN banques b ON b.id=ch.banque_id ORDER BY ch.id DESC LIMIT 1000').all();
    return json({ cheques: results, statuts: STATUTS_CHEQUE, transitions: TRANSITIONS });
  }
  if (p === '/api/cheques' && m === 'POST') return creerChequeLibre(c);
  if ((r = p.match(/^\/api\/cheques\/(\d+)$/)) && m === 'GET') { exigerLecture(c); return json(await chargerCheque(c, +r[1])); }
  if ((r = p.match(/^\/api\/cheques\/(\d+)\/statut$/)) && m === 'POST') return json(await statutCheque(c, +r[1]));
  return null;
}
