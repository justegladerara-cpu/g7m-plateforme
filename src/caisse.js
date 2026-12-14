// Caisse de la Direction : pièces (documents), bons de caisse, brouillard, avances.
import { sha256, codeVerif, canon, aujourdhui } from './lib.js';
import {
  err, nowIso, json, str, entier, dateValide, lireCorps, q, params, solde, audit, a, exiger, exigerLecture, exigerSaisie, confirmer,
} from './core.js';
import { TYPES, COMPTES_SORTIE, COMPTES_ENTREE } from './config.js';
import { synchroniser } from './compta/ecritures.js';
import { banqueParDefaut, insererOperation, insererCheque, annulerOperationsDe } from './compta/tresorerie.js';

const MODES_RECU = ['especes', 'cheque', 'virement', 'mobile_money', 'carte', 'autre'];

// ---------- Documents ----------
export async function chargerDoc(c, id) {
  const d = await q(c, 'SELECT * FROM documents WHERE id=?', id).first();
  if (!d) err(404, 'Document introuvable');
  d.data = JSON.parse(d.data || '{}');
  const { results } = await q(c, 'SELECT id,user_id,nom,fonction,decision,commentaire,at FROM validations WHERE doc_id=? ORDER BY id', id).all();
  d.validations = results;
  const { results: mv } = await q(c, 'SELECT id,numero,sens,date,montant,annule FROM mouvements WHERE doc_id=? ORDER BY id', id).all();
  d.mouvements = mv;
  return d;
}

export function contenuSigne(d) {
  return {
    type: d.type, numero: d.numero, date: d.date, objet: d.objet, tiers: d.tiers, montant: d.montant, data: d.data,
    etabli_par: d.etabli_par,
    validations: d.validations.filter((v) => v.decision === 'valide').map((v) => ({ nom: v.nom, fonction: v.fonction, at: v.at })),
  };
}

export async function finaliser(c, id) {
  const d = await chargerDoc(c, id);
  const empreinte = await sha256(canon(contenuSigne(d)));
  for (let i = 0; i < 5; i++) {
    const code = codeVerif();
    try {
      const r = await q(c, "UPDATE documents SET statut='valide', code=?, empreinte=?, valide_at=? WHERE id=? AND statut='en_attente'", code, empreinte, nowIso(), id).run();
      return r.meta.changes > 0;
    } catch (e) {
      if (!String(e).includes('UNIQUE')) throw e;
    }
  }
  err(500, 'Impossible de générer un code unique');
}

export const SQL_SOLDE = "(SELECT COALESCE(SUM(CASE sens WHEN 'E' THEN montant ELSE -montant END),0) FROM mouvements WHERE annule=0)";

export async function insererMouvement(c, { sens, date, libelle, compte, tiers, montant, doc_id }) {
  const p = await params(c);
  const pref = sens === 'E' ? 'BE' : 'BS';
  const base = `INSERT INTO mouvements (numero,sens,date,libelle,compte,tiers,montant,doc_id,created_by,created_at)
    SELECT printf('${pref}-%04d', (SELECT COUNT(*)+1 FROM mouvements WHERE sens='${sens}')), '${sens}', ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8`;
  const sql = sens === 'S' ? `${base} WHERE ?9 + ${SQL_SOLDE} >= ?5 RETURNING id, numero` : `${base} RETURNING id, numero`;
  const args = [date, libelle, compte, tiers || '', montant, doc_id ?? null, c.user.id, nowIso()];
  if (sens === 'S') args.push(p.solde_ouverture);
  const r = await q(c, sql, ...args).first();
  if (!r) err(409, 'Solde de caisse insuffisant pour cette sortie');
  await audit(c, 'mouvement', r.numero, { sens, montant, compte, libelle });
  await synchroniser(c);
  return r;
}

export function lignesDD(lignes) {
  if (!Array.isArray(lignes) || !lignes.length) err(400, 'Ajoutez au moins une ligne à la demande');
  if (lignes.length > 30) err(400, 'Trente lignes au maximum');
  return lignes.map((l, i) => {
    const designation = str(l.designation, 200);
    if (!designation) err(400, `Ligne ${i + 1} : désignation manquante`);
    const quantite = Number(String(l.quantite ?? 1).replace(',', '.'));
    if (!(quantite > 0 && quantite < 1e6)) err(400, `Ligne ${i + 1} : quantité invalide`);
    const pu = entier(l.pu, `Ligne ${i + 1}`, { min: 1 });
    return { designation, quantite, pu, total: Math.round(quantite * pu) };
  });
}

export async function creerDocument(c) {
  exigerSaisie(c);
  return json(await creerDocumentDepuis(c, await lireCorps(c)), 201);
}

// Création d'une pièce à partir d'un objet (aussi utilisée par les paiements de factures).
export async function creerDocumentDepuis(c, b) {
  exigerSaisie(c);
  const type = str(b.type, 5);
  const T = TYPES[type];
  if (!T) err(400, 'Type de document inconnu');
  const p = await params(c);
  const date = b.date ? dateValide(b.date) : aujourdhui();
  if (date > aujourdhui()) err(400, 'La date ne peut pas être dans le futur');
  const d = b.data || {};
  let objet = str(b.objet, 300), tiers = '', montant = 0, data = {};

  if (type === 'DD') {
    const nature = d.nature === 'avance' ? 'avance' : 'depense';
    const mode = ['especes', 'cheque', 'virement'].includes(d.mode) ? d.mode : 'especes';
    const compte = nature === 'avance' ? '421' : str(d.compte, 10);
    if (!COMPTES_SORTIE.some(([k]) => k === compte)) err(400, 'Choisissez la nature comptable de la dépense');
    const lignes = lignesDD(d.lignes);
    montant = lignes.reduce((s, l) => s + l.total, 0);
    tiers = str(d.beneficiaire, 150);
    if (!tiers) err(400, 'Indiquez le bénéficiaire');
    if (!objet) err(400, "Indiquez l'objet de la demande");
    if (mode === 'especes' && montant > p.plafond_depense_especes)
      err(400, `Une dépense de plus de ${p.plafond_depense_especes.toLocaleString('fr-FR')} FCFA ne se paie pas en espèces : choisissez chèque ou virement`);
    data = { demandeur: str(d.demandeur, 150), service: str(d.service, 100), beneficiaire: tiers, nature, compte, mode, lignes, justificatif: str(d.justificatif, 200) };
  } else if (type === 'PJM') {
    montant = entier(d.montant, 'Montant', { min: 1 });
    tiers = str(d.beneficiaire, 150);
    if (!objet) err(400, 'Indiquez la nature de la dépense');
    if (!str(d.raison, 300)) err(400, "Expliquez pourquoi le reçu est absent");
    data = { beneficiaire: tiers, raison: str(d.raison, 300), lieu: str(d.lieu, 150), reference: str(d.reference, 60) };
  } else if (type === 'ARR') {
    const billets = {}, pieces = {};
    let total = 0;
    for (const v of [10000, 5000, 2000, 1000, 500]) { const n = entier(d.billets?.[v] ?? 0, `Billets de ${v}`, { max: 1e6 }); if (n) billets[v] = n; total += n * v; }
    for (const v of [500, 100, 50, 25, 10, 5, 2, 1]) { const n = entier(d.pieces?.[v] ?? 0, `Pièces de ${v}`, { max: 1e6 }); if (n) pieces[v] = n; total += n * v; }
    const theorique = await solde(c, date);
    montant = total;
    objet = objet || `Arrêté de caisse du ${date.split('-').reverse().join('/')}`;
    data = { periode: d.periode === 'semaine' ? 'semaine' : 'jour', billets, pieces, total, theorique, ecart: total - theorique, observations: str(d.observations, 500), controleur: str(d.controleur, 150) };
  } else if (type === 'RBQ') {
    const especes = entier(d.especes ?? 0, 'Espèces');
    const cheques = (Array.isArray(d.cheques) ? d.cheques : []).slice(0, 30).map((x, i) => ({
      numero: str(x.numero, 40), banque: str(x.banque, 80), tireur: str(x.tireur, 120), montant: entier(x.montant, `Chèque ${i + 1}`, { min: 1 }),
    }));
    montant = especes + cheques.reduce((s, x) => s + x.montant, 0);
    if (!montant) err(400, 'Le bordereau est vide');
    if (especes > (await solde(c))) err(400, 'Les espèces à remettre dépassent le solde de la caisse');
    objet = objet || 'Remise en banque Ecobank';
    tiers = 'Ecobank Congo';
    data = { especes, cheques, compte_bancaire: str(d.compte_bancaire, 80) || 'Ecobank 37220020337', deposant: str(d.deposant, 150) };
  } else if (type === 'RCL') {
    montant = entier(d.montant, 'Montant', { min: 1 });
    tiers = str(d.client, 150);
    if (!tiers) err(400, 'Indiquez le client');
    const mode = MODES_RECU.includes(d.mode) ? d.mode : 'especes';
    objet = objet || 'Règlement client';
    data = { client: tiers, mode, reference: str(d.reference, 80), facture: str(d.facture, 80), remis_par: str(d.remis_par, 150) };
  } else if (type === 'BTC') {
    const du = dateValide(d.du, 'Date de début'), au = dateValide(d.au, 'Date de fin');
    if (du > au) err(400, 'La période est inversée');
    const { results: mv } = await q(c, 'SELECT numero,date,libelle,sens,montant,annule FROM mouvements WHERE date BETWEEN ? AND ? ORDER BY date,id', du, au).all();
    const { results: docs } = await q(c, "SELECT numero,date,objet,montant,statut FROM documents WHERE date BETWEEN ? AND ? AND type<>'BTC' ORDER BY date,id", du, au).all();
    if (!mv.length && !docs.length) err(400, 'Aucune pièce sur cette période');
    objet = objet || `Pièces de caisse du ${du.split('-').reverse().join('/')} au ${au.split('-').reverse().join('/')}`;
    tiers = str(d.destinataire, 150) || 'Comptable externe';
    montant = 0;
    data = { du, au, destinataire: tiers, mouvements: mv, documents: docs, observations: str(d.observations, 500) };
  }

  const requis = T.requis(montant, p);
  const r = await q(c, `INSERT INTO documents (type,numero,date,objet,tiers,montant,data,statut,requis,created_by,etabli_par,created_at)
    VALUES (?1, printf('%s-%s-%04d', ?1, substr(?2,1,4), (SELECT COUNT(*)+1 FROM documents WHERE type=?1 AND numero LIKE ?1 || '-' || substr(?2,1,4) || '-%')), ?2, ?3, ?4, ?5, ?6, 'en_attente', ?7, ?8, ?9, ?10)
    RETURNING id, numero`, type, date, objet, tiers, montant, JSON.stringify(data), requis, c.user.id, c.user.nom, nowIso()).first();
  await audit(c, 'document_cree', r.numero, { montant, objet });
  if (type === 'RCL' && data.mode === 'especes') {
    await insererMouvement(c, { sens: 'E', date, libelle: `Reçu ${r.numero} – ${objet}`, compte: '411', tiers, montant, doc_id: r.id });
  }
  if (requis === 0) await finaliser(c, r.id);
  return chargerDoc(c, r.id);
}

export async function validerDocument(c, id) {
  exiger(c, 'valider');
  const b = await lireCorps(c);
  await confirmer(c, b.password);
  const decision = b.decision === 'rejete' ? 'rejete' : 'valide';
  const d = await chargerDoc(c, id);
  if (d.statut !== 'en_attente') err(409, "Ce document n'attend plus de validation");
  if (d.created_by === c.user.id) err(403, 'Vous ne pouvez pas valider un document que vous avez établi');
  if (decision === 'valide' && !c.user.signature) err(400, "Votre signature scannée n'est pas encore enregistrée. Demandez à l'administrateur de l'ajouter.");
  const commentaire = str(b.commentaire, 500);
  if (decision === 'rejete' && !commentaire) err(400, 'Indiquez le motif du rejet');
  try {
    await q(c, 'INSERT INTO validations (doc_id,user_id,nom,fonction,decision,commentaire,at,ip) VALUES (?,?,?,?,?,?,?,?)',
      id, c.user.id, c.user.nom, c.user.fonction, decision, commentaire, nowIso(), c.ip).run();
  } catch (e) {
    if (String(e).includes('UNIQUE')) err(409, 'Vous avez déjà donné votre avis sur ce document');
    throw e;
  }
  await audit(c, decision === 'valide' ? 'document_valide' : 'document_rejete', d.numero, commentaire);
  if (decision === 'rejete') {
    await q(c, "UPDATE documents SET statut='rejete', motif=? WHERE id=? AND statut='en_attente'", commentaire, id).run();
  } else {
    const n = await q(c, "SELECT COUNT(*) n FROM validations WHERE doc_id=? AND decision='valide'", id).first('n');
    if (n >= d.requis) await finaliser(c, id);
  }
  return json(await chargerDoc(c, id));
}

export async function executerDocument(c, id) {
  exigerSaisie(c);
  const b = await lireCorps(c);
  const d = await chargerDoc(c, id);
  if (!TYPES[d.type].execution) err(400, "Ce document ne s'exécute pas");
  if (d.statut !== 'valide') err(409, "Le document doit d'abord être validé par la Direction");
  const reference = str(b.reference, 80);
  const pris = await q(c, "UPDATE documents SET statut='execute', execute_at=? WHERE id=? AND statut='valide'", nowIso(), id).run();
  if (!pris.meta.changes) err(409, 'Document déjà exécuté');
  try {
    if (d.type === 'DD') {
      if (d.data.mode === 'especes') {
        await insererMouvement(c, { sens: 'S', date: aujourdhui(), libelle: `${d.numero} – ${d.objet}`, compte: d.data.compte, tiers: d.tiers, montant: d.montant, doc_id: id });
      } else {
        if (!reference) err(400, `Indiquez le numéro du ${d.data.mode === 'cheque' ? 'chèque' : 'virement'}`);
        // Paiement par la banque : opération bancaire (et chèque émis au registre).
        const bq = b.banque_id ? { id: entier(b.banque_id, 'Banque', { min: 1 }) } : await banqueParDefaut(c);
        if (!bq) err(400, 'Aucun compte bancaire actif : créez-le dans Trésorerie');
        let chequeId = null;
        if (d.data.mode === 'cheque') chequeId = await insererCheque(c, { sens: 'emis', numero: reference, banque_id: bq.id, nom_tiers: d.tiers, montant: d.montant, date_emission: aujourdhui(), motif: d.objet, origine_type: 'document', origine_id: id, origine_libelle: d.numero, compte_contrepartie: d.data.compte });
        const op = await insererOperation(c, { banque_id: bq.id, date: aujourdhui(), sens: 'S', type: d.data.mode === 'cheque' ? 'cheque_emis' : 'virement_emis', libelle: `${d.numero} – ${d.objet}`, montant: d.montant, reference, compte_contrepartie: d.data.compte, tiers: d.tiers, origine_type: chequeId ? 'cheque' : 'document', origine_id: chequeId || id });
        if (chequeId) await q(c, 'UPDATE cheques SET operation_id=? WHERE id=?', op.id, chequeId).run();
      }
    } else if (d.type === 'RBQ' && d.data.especes > 0) {
      await insererMouvement(c, { sens: 'S', date: aujourdhui(), libelle: `${d.numero} – Remise d'espèces en banque`, compte: '585', tiers: 'Ecobank Congo', montant: d.data.especes, doc_id: id });
      const bq = await banqueParDefaut(c);
      if (bq) await insererOperation(c, { banque_id: bq.id, date: aujourdhui(), sens: 'E', type: 'depot', libelle: `${d.numero} – Versement d'espèces de la caisse`, montant: d.data.especes, reference: d.numero, compte_contrepartie: '585', tiers: 'Caisse', origine_type: 'document', origine_id: id });
    }
  } catch (e) {
    await q(c, "UPDATE documents SET statut='valide', execute_at=NULL WHERE id=?", id).run();
    throw e;
  }
  if (reference) await q(c, 'UPDATE documents SET motif=? WHERE id=?', `Référence : ${reference}`, id).run();
  await audit(c, 'document_execute', d.numero, reference);
  return json(await chargerDoc(c, id));
}

export async function annulerDocument(c, id) {
  if (!c.user) err(401, 'Connexion requise');
  const b = await lireCorps(c);
  const d = await chargerDoc(c, id);
  const createurEnAttente = d.created_by === c.user.id && d.statut === 'en_attente';
  if (!createurEnAttente && !a(c, 'valider') && !a(c, 'admin')) err(403, 'Seule la Direction peut annuler ce document');
  if (d.statut === 'annule') err(409, 'Document déjà annulé');
  const motif = str(b.motif, 500);
  if (!motif) err(400, "Indiquez le motif de l'annulation");
  await confirmer(c, b.password);
  const effet = d.mouvements.filter((m) => !m.annule).reduce((s, m) => s + (m.sens === 'E' ? m.montant : -m.montant), 0);
  if (effet > 0 && (await solde(c)) - effet < 0) err(409, "Annulation impossible : la caisse passerait en négatif. Les fonds de cette entrée ont déjà été utilisés ou versés en banque.");
  await c.env.DB.batch([
    q(c, "UPDATE documents SET statut='annule', motif=? WHERE id=?", motif, id),
    q(c, 'UPDATE mouvements SET annule=1, motif_annulation=? WHERE doc_id=? AND annule=0', `Annulation de ${d.numero} : ${motif}`, id),
  ]);
  await annulerOperationsDe(c, 'document', id, `Annulation de ${d.numero} : ${motif}`);
  const { results: chs } = await q(c, "SELECT id FROM cheques WHERE origine_type='document' AND origine_id=? AND statut IN ('emis','en_attente')", id).all();
  for (const h of chs) {
    await annulerOperationsDe(c, 'cheque', h.id, `Annulation de ${d.numero} : ${motif}`);
    await q(c, "UPDATE cheques SET statut='annule', motif_rejet=? WHERE id=?", `Annulation de ${d.numero} : ${motif}`, h.id).run();
  }
  await audit(c, 'document_annule', d.numero, motif);
  await synchroniser(c);
  return json(await chargerDoc(c, id));
}


// ---------- Caisse ----------
export async function brouillard(c) {
  const p = await params(c);
  const du = c.url.searchParams.get('du') ? dateValide(c.url.searchParams.get('du')) : aujourdhui().slice(0, 8) + '01';
  const au = c.url.searchParams.get('au') ? dateValide(c.url.searchParams.get('au')) : aujourdhui();
  const avant = await q(c, "SELECT COALESCE(SUM(CASE sens WHEN 'E' THEN montant ELSE -montant END),0) s FROM mouvements WHERE annule=0 AND date<?", du).first('s');
  const ouverture = p.solde_ouverture + avant;
  const { results } = await q(c, `SELECT m.*, u.nom AS saisi_par, d.numero AS doc_numero,
    (SELECT COUNT(*) FROM fichiers f WHERE f.retire=0 AND ((f.cible_type='mouvement' AND f.cible_id=m.id) OR (m.doc_id IS NOT NULL AND f.cible_type='document' AND f.cible_id=m.doc_id))) AS nb_fichiers FROM mouvements m
    LEFT JOIN users u ON u.id=m.created_by LEFT JOIN documents d ON d.id=m.doc_id
    WHERE m.date BETWEEN ? AND ? ORDER BY m.date, m.id`, du, au).all();
  let s = ouverture, entrees = 0, sorties = 0;
  for (const r of results) {
    if (!r.annule) {
      if (r.sens === 'E') { s += r.montant; entrees += r.montant; } else { s -= r.montant; sorties += r.montant; }
    }
    r.solde = s;
  }
  return { du, au, ouverture, entrees, sorties, cloture: s, lignes: results, plafond_encaisse: p.plafond_encaisse };
}

export async function creerEntree(c) {
  exigerSaisie(c);
  const b = await lireCorps(c);
  const compte = str(b.compte, 10);
  if (!COMPTES_ENTREE.some(([k]) => k === compte)) err(400, "Choisissez l'origine de l'entrée");
  const date = b.date ? dateValide(b.date) : aujourdhui();
  if (date > aujourdhui()) err(400, 'La date ne peut pas être dans le futur');
  const libelle = str(b.libelle, 200);
  if (!libelle) err(400, 'Indiquez le libellé');
  const tiers = str(b.tiers, 150);
  if (compte === '421' && !tiers) err(400, "Indiquez le nom de l'employé qui rembourse");
  const montant = entier(b.montant, 'Montant', { min: 1 });
  const r = await insererMouvement(c, { sens: 'E', date, libelle, compte, tiers, montant });
  if (compte === '585') {
    // Approvisionnement de la caisse depuis la banque : le retrait apparaît aussi sur le compte bancaire.
    const bq = await banqueParDefaut(c);
    if (bq) await insererOperation(c, { banque_id: bq.id, date, sens: 'S', type: 'retrait', libelle: `${r.numero} – Retrait pour approvisionner la caisse`, montant, reference: r.numero, compte_contrepartie: '585', tiers: 'Caisse', origine_type: 'mouvement', origine_id: r.id });
  }
  return json(r, 201);
}

export async function annulerMouvement(c, id) {
  exiger(c, 'valider', 'admin');
  const b = await lireCorps(c);
  const motif = str(b.motif, 500);
  if (!motif) err(400, "Indiquez le motif de l'annulation");
  await confirmer(c, b.password);
  const mv = await q(c, 'SELECT * FROM mouvements WHERE id=?', id).first();
  if (!mv) err(404, 'Mouvement introuvable');
  if (mv.doc_id) err(409, 'Ce mouvement vient d’un document : annulez le document lui-même');
  if (!mv.annule && mv.sens === 'E' && (await solde(c)) - mv.montant < 0) err(409, 'Annulation impossible : la caisse passerait en négatif');
  const r = await q(c, 'UPDATE mouvements SET annule=1, motif_annulation=? WHERE id=? AND annule=0', motif, id).run();
  if (!r.meta.changes) err(409, 'Mouvement déjà annulé');
  await annulerOperationsDe(c, 'mouvement', id, `Annulation de ${mv.numero} : ${motif}`);
  await audit(c, 'mouvement_annule', mv.numero, motif);
  await synchroniser(c);
  return json({ ok: true });
}

export async function avances(c) {
  const { results } = await q(c, `SELECT m.id, m.numero, m.date, m.sens, m.libelle, m.tiers, m.montant FROM mouvements m
    WHERE m.compte='421' AND m.annule=0 ORDER BY m.tiers COLLATE NOCASE, m.date, m.id`).all();
  const parPersonne = {};
  for (const r of results) {
    const k = r.tiers || 'Sans nom';
    const x = (parPersonne[k] ||= { nom: k, avances: 0, remboursements: 0, lignes: [] });
    if (r.sens === 'S') x.avances += r.montant; else x.remboursements += r.montant;
    x.lignes.push(r);
  }
  return Object.values(parPersonne).map((x) => ({ ...x, reste: x.avances - x.remboursements }));
}

export async function listeDocuments(c) {
  exigerLecture(c);
  const type = c.url.searchParams.get('type');
  const statut = c.url.searchParams.get('statut');
  let sql = 'SELECT id,type,numero,date,objet,tiers,montant,statut,requis,code,created_by,etabli_par,created_at,(SELECT COUNT(*) FROM validations v WHERE v.doc_id=documents.id AND v.decision=\'valide\') AS nb_valid, (SELECT COUNT(*) FROM validations v WHERE v.doc_id=documents.id AND v.user_id=?) AS deja_vote FROM documents WHERE 1=1';
  const args = [c.user.id];
  if (type && TYPES[type]) { sql += ' AND type=?'; args.push(type); }
  if (statut) { sql += ' AND statut=?'; args.push(str(statut, 20)); }
  sql += ' ORDER BY id DESC LIMIT 300';
  const { results } = await q(c, sql, ...args).all();
  return json(results);
}

