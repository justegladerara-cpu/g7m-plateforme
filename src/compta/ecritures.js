// Comptabilité générale : écritures en partie double tirées automatiquement de la caisse, grand livre, balance.
// La trésorerie (brouillard) reste la source ; chaque bon de caisse produit une écriture du journal CA,
// et chaque annulation une écriture d'extourne. Rien n'est supprimé ni modifié après coup.
import { err, q, str, dateValide, nowIso, params } from '../core.js';
import { aujourdhui } from '../lib.js';

const CAISSE = '571';

function insertion(c, { journal, date, libelle, piece, origine_type, origine_id, cle, extourne_de, lignes }) {
  const ins = q(c, `INSERT INTO ecritures (numero,journal,date,libelle,piece,origine_type,origine_id,origine_cle,extourne_de,created_by,created_at)
    SELECT printf('%s-%s-%05d', ?1, substr(?2,1,4), (SELECT COUNT(*)+1 FROM ecritures WHERE journal=?1 AND substr(date,1,4)=substr(?2,1,4))),
      ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10
    WHERE NOT EXISTS (SELECT 1 FROM ecritures WHERE origine_cle=?7)`,
  journal, date, libelle, piece, origine_type, origine_id, cle, extourne_de ?? null, c.user?.id ?? null, nowIso());
  const lg = lignes.map((l) => q(c, `INSERT INTO lignes_ecriture (ecriture_id,compte,tiers,libelle,debit,credit)
    SELECT id, ?, ?, ?, ?, ? FROM ecritures e WHERE origine_cle=?
      AND (SELECT COUNT(*) FROM lignes_ecriture WHERE ecriture_id=e.id) < ?`, l.compte, l.tiers || '', libelle, l.debit, l.credit, cle, lignes.length));
  return [ins, ...lg];
}

// Écriture et, si la source est annulée, son extourne (mêmes lignes inversées).
async function passerAvecExtourne(c, { journal, date, libelle, piece, type, id, lignes, annule, motif }) {
  const stmts = insertion(c, { journal, date, libelle: libelle.slice(0, 300), piece, origine_type: type, origine_id: id, cle: `${type}:${id}`, lignes });
  if (annule) {
    stmts.push(...insertion(c, {
      journal, date: aujourdhui() > date ? aujourdhui() : date, libelle: `Extourne ${piece} : ${motif || 'annulation'}`.slice(0, 300), piece,
      origine_type: `${type}-annul`, origine_id: id, cle: `${type}-annul:${id}`,
      lignes: lignes.map((l) => ({ ...l, debit: l.credit, credit: l.debit })),
    }));
  }
  await c.env.DB.batch(stmts);
}
const manque = (type, alias, condAnnul) => `(NOT EXISTS (SELECT 1 FROM ecritures e WHERE e.origine_cle='${type}:' || ${alias}.id)
  OR (${condAnnul} AND NOT EXISTS (SELECT 1 FROM ecritures e WHERE e.origine_cle='${type}-annul:' || ${alias}.id)))`;
const existe = async (c, t) => !!(await q(c, "SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", t).first());

// Rattrape les écritures manquantes (caisse, banques, ventes, achats, chèques). Idempotent.
export async function synchroniser(c) {
  // Solde d'ouverture de la caisse : à-nouveau unique, passé dès qu'il est figé (premier mouvement enregistré).
  // La contrepartie va au compte d'attente 471, que le comptable ventile ensuite.
  const ouv = await q(c, "SELECT 1 FROM ecritures WHERE origine_cle='ouverture-caisse'").first();
  if (!ouv && (await q(c, 'SELECT COUNT(*) n FROM mouvements').first('n')) > 0) {
    const p = await params(c);
    if (p.solde_ouverture > 0) {
      await c.env.DB.batch(insertion(c, {
        journal: 'AN', date: p.date_ouverture || aujourdhui(), libelle: "Solde d'ouverture de la caisse (à ventiler par le comptable)", piece: 'Ouverture',
        origine_type: 'ouverture', origine_id: null, cle: 'ouverture-caisse',
        lignes: [{ compte: CAISSE, debit: p.solde_ouverture, credit: 0 }, { compte: '471', debit: 0, credit: p.solde_ouverture }],
      }));
    }
  }
  let n = 0;
  // Caisse.
  const { results: mvts } = await q(c, `SELECT m.* FROM mouvements m WHERE
    NOT EXISTS (SELECT 1 FROM ecritures e WHERE e.origine_cle='mvt:' || m.id)
    OR (m.annule=1 AND NOT EXISTS (SELECT 1 FROM ecritures e WHERE e.origine_cle='mvt-annul:' || m.id)) ORDER BY m.id LIMIT 200`).all();
  for (const m of mvts) {
    const deb = m.sens === 'E' ? CAISSE : m.compte, cre = m.sens === 'E' ? m.compte : CAISSE;
    const stmts = insertion(c, {
      journal: 'CA', date: m.date, libelle: m.libelle, piece: m.numero, origine_type: 'mouvement', origine_id: m.id, cle: `mvt:${m.id}`,
      lignes: [{ compte: deb, tiers: m.tiers, debit: m.montant, credit: 0 }, { compte: cre, tiers: m.tiers, debit: 0, credit: m.montant }],
    });
    if (m.annule) {
      stmts.push(...insertion(c, {
        journal: 'CA', date: aujourdhui() > m.date ? aujourdhui() : m.date, libelle: `Extourne ${m.numero} : ${m.motif_annulation || 'annulation'}`.slice(0, 300), piece: m.numero,
        origine_type: 'annulation', origine_id: m.id, cle: `mvt-annul:${m.id}`,
        lignes: [{ compte: cre, tiers: m.tiers, debit: m.montant, credit: 0 }, { compte: deb, tiers: m.tiers, debit: 0, credit: m.montant }],
      }));
    }
    await c.env.DB.batch(stmts); n++;
  }
  if (!(await existe(c, 'operations_bancaires'))) return n;

  // Banques : journal propre à chaque compte.
  const { results: ops } = await q(c, `SELECT o.*, b.journal, b.compte_comptable FROM operations_bancaires o JOIN banques b ON b.id=o.banque_id
    WHERE ${manque('opb', 'o', 'o.annule=1')} ORDER BY o.id LIMIT 200`).all();
  for (const o of ops) {
    const bq = o.compte_comptable, cp = o.compte_contrepartie;
    await passerAvecExtourne(c, {
      journal: o.journal, date: o.date, libelle: o.libelle, piece: o.numero, type: 'opb', id: o.id, annule: o.annule, motif: o.motif_annulation,
      lignes: o.sens === 'E' ? [{ compte: bq, tiers: o.tiers, debit: o.montant, credit: 0 }, { compte: cp, tiers: o.tiers, debit: 0, credit: o.montant }]
        : [{ compte: cp, tiers: o.tiers, debit: o.montant, credit: 0 }, { compte: bq, tiers: o.tiers, debit: 0, credit: o.montant }],
    }); n++;
  }
  // Ventes : facture émise (411 au débit, produit et taxe au crédit).
  const { results: facs } = await q(c, `SELECT f.*, t.nom AS client, t.compte AS compte_client, x.compte_collecte FROM factures f JOIN tiers t ON t.id=f.client_id
    LEFT JOIN taxes x ON x.code=f.taxe WHERE f.emise_at IS NOT NULL AND ${manque('fac', 'f', "f.statut='annulee'")} ORDER BY f.id LIMIT 200`).all();
  for (const f of facs) {
    const lignes = [{ compte: f.compte_client || '411', tiers: f.client, debit: f.total_ttc, credit: 0 }, { compte: f.compte_produit, tiers: f.client, debit: 0, credit: f.total_ht }];
    if (f.total_taxes) lignes.push({ compte: f.compte_collecte || '4431', tiers: f.client, debit: 0, credit: f.total_taxes });
    await passerAvecExtourne(c, { journal: 'VT', date: f.date_emission, libelle: `Facture ${f.numero} ${f.client} ${f.objet}`, piece: f.numero, type: 'fac', id: f.id, lignes, annule: f.statut === 'annulee', motif: f.motif });
    n++;
  }
  // Achats : facture fournisseur validée (charge et taxe au débit, 401 au crédit).
  const { results: ffs } = await q(c, `SELECT f.*, t.nom AS fournisseur, t.compte AS compte_frs, x.compte_deductible FROM factures_fournisseurs f JOIN tiers t ON t.id=f.fournisseur_id
    LEFT JOIN taxes x ON x.code=f.taxe WHERE f.valide_at IS NOT NULL AND ${manque('ff', 'f', "f.statut='annulee'")} ORDER BY f.id LIMIT 200`).all();
  for (const f of ffs) {
    const lignes = [{ compte: f.compte_charge, tiers: f.fournisseur, debit: f.total_ht, credit: 0 }];
    if (f.total_taxes) lignes.push({ compte: f.compte_deductible || '4452', tiers: f.fournisseur, debit: f.total_taxes, credit: 0 });
    lignes.push({ compte: f.compte_frs || '401', tiers: f.fournisseur, debit: 0, credit: f.total_ttc });
    await passerAvecExtourne(c, { journal: 'AC', date: f.date_facture, libelle: `Facture ${f.reference} ${f.fournisseur} ${f.nature}`, piece: f.numero, type: 'ff', id: f.id, lignes, annule: f.statut === 'annulee', motif: f.motif });
    n++;
  }
  // Chèques reçus : 513 Chèques à encaisser au débit, contrepartie (client) au crédit ; annulé ou rejeté : extourne.
  const { results: chq } = await q(c, `SELECT * FROM cheques ch WHERE sens='recu' AND ${manque('chq', 'ch', "ch.statut IN ('annule','rejete')")} ORDER BY id LIMIT 200`).all();
  for (const h of chq) {
    await passerAvecExtourne(c, {
      journal: 'OD', date: h.date_reception || h.created_at.slice(0, 10), libelle: `Chèque reçu n° ${h.numero} ${h.nom_tiers}`, piece: `Chèque ${h.numero}`, type: 'chq', id: h.id,
      annule: h.statut === 'annule' || h.statut === 'rejete', motif: h.motif_rejet,
      lignes: [{ compte: '513', tiers: h.nom_tiers, debit: h.montant, credit: 0 }, { compte: h.compte_contrepartie || '411', tiers: h.nom_tiers, debit: 0, credit: h.montant }],
    }); n++;
  }
  n += await synchroniserReprise(c);
  return n;
}

// Reprise de l'historique (journal RH) : factures et paiements saisis a posteriori. Les paiements historiques passent par le
// compte d'attente 471 (et non par la caisse ou la banque, déjà reprises dans leurs soldes d'ouverture) : aucun double comptage.
async function extourner(c, cle, date, motif) {
  const e = await q(c, 'SELECT * FROM ecritures WHERE origine_cle=?', cle).first();
  if (!e) return;
  const { results: l } = await q(c, 'SELECT * FROM lignes_ecriture WHERE ecriture_id=?', e.id).all();
  const annul = cle.replace(/^([a-z]+):/, '$1-annul:');
  await c.env.DB.batch(insertion(c, {
    journal: e.journal, date: aujourdhui() > date ? aujourdhui() : date, libelle: `Extourne ${e.piece} : ${motif || 'annulation'}`.slice(0, 300), piece: e.piece,
    origine_type: `${e.origine_type}-annul`, origine_id: e.origine_id, cle: annul, extourne_de: e.id,
    lignes: l.map((x) => ({ compte: x.compte, tiers: x.tiers, debit: x.credit, credit: x.debit })),
  }));
}
async function synchroniserReprise(c) {
  // Budget par appel : D1 limite le nombre de requêtes par invocation (50 sur l'offre gratuite). Le reste est passé à l'appel suivant.
  let n = 0, budget = 30;
  const { results: fh } = await q(c, `SELECT f.*, t.nom AS client, t.compte AS compte_client, x.compte_collecte FROM factures f JOIN tiers t ON t.id=f.client_id
    LEFT JOIN taxes x ON x.code=f.taxe WHERE f.origine='historique' AND (
      NOT EXISTS (SELECT 1 FROM ecritures e WHERE e.origine_cle='fach:' || f.id || ':' || f.tour)
      OR (f.statut='annulee' AND NOT EXISTS (SELECT 1 FROM ecritures e WHERE e.origine_cle='fach-annul:' || f.id || ':' || f.tour))
      OR EXISTS (SELECT 1 FROM ecritures e WHERE e.origine_type='fach' AND e.origine_id=f.id AND e.origine_cle<>'fach:' || f.id || ':' || f.tour
        AND NOT EXISTS (SELECT 1 FROM ecritures e2 WHERE e2.origine_cle=replace(e.origine_cle, 'fach:', 'fach-annul:'))))
    ORDER BY f.id LIMIT ?`, budget).all();
  for (const f of fh) {
    if (budget <= 0) break;
    // Anciennes versions d'une facture historique corrigée : extournées.
    const { results: anciennes } = await q(c, `SELECT origine_cle FROM ecritures e WHERE origine_type='fach' AND origine_id=? AND origine_cle<>?
      AND NOT EXISTS (SELECT 1 FROM ecritures e2 WHERE e2.origine_cle=replace(e.origine_cle, 'fach:', 'fach-annul:'))`, f.id, `fach:${f.id}:${f.tour}`).all();
    for (const a of anciennes) { await extourner(c, a.origine_cle, f.date_emission, 'facture historique corrigée'); budget -= 2; }
    const cle = `fach:${f.id}:${f.tour}`;
    const lignes = [{ compte: f.compte_client || '411', tiers: f.client, debit: f.total_ttc, credit: 0 }, { compte: f.compte_produit, tiers: f.client, debit: 0, credit: f.total_ht }];
    if (f.total_taxes) lignes.push({ compte: f.compte_collecte || '4431', tiers: f.client, debit: 0, credit: f.total_taxes });
    await c.env.DB.batch(insertion(c, { journal: 'RH', date: f.date_emission, libelle: `Facture historique ${f.numero} ${f.client} ${f.objet}`.slice(0, 300), piece: f.numero, origine_type: 'fach', origine_id: f.id, cle, lignes }));
    if (f.statut === 'annulee') { await extourner(c, cle, f.date_emission, f.motif); budget -= 2; }
    n++; budget -= 2;
  }
  const { results: ph } = await q(c, `SELECT p.*, t.nom AS client, f.numero AS facture FROM paiements p JOIN tiers t ON t.id=p.client_id JOIN factures f ON f.id=p.facture_id
    WHERE p.origine='historique' AND ${manque('paih', 'p', 'p.annule=1')} ORDER BY p.id LIMIT ?`, Math.max(budget, 0)).all();
  for (const p of ph) {
    await passerAvecExtourne(c, { journal: 'RH', date: p.date, libelle: `Paiement historique ${p.numero} facture ${p.facture} ${p.client}`, piece: p.numero, type: 'paih', id: p.id, annule: p.annule, motif: p.motif_annulation,
      lignes: [{ compte: '471', tiers: p.client, debit: p.montant, credit: 0 }, { compte: '411', tiers: p.client, debit: 0, credit: p.montant }] });
    n++; budget--;
  }
  const { results: ffh } = await q(c, `SELECT f.*, t.nom AS fournisseur, t.compte AS compte_frs, x.compte_deductible FROM factures_fournisseurs f JOIN tiers t ON t.id=f.fournisseur_id
    LEFT JOIN taxes x ON x.code=f.taxe WHERE f.origine='historique' AND ${manque('ffh', 'f', "f.statut='annulee'")} ORDER BY f.id LIMIT ?`, Math.max(budget, 0)).all();
  for (const f of ffh) {
    const lignes = [{ compte: f.compte_charge, tiers: f.fournisseur, debit: f.total_ht, credit: 0 }];
    if (f.total_taxes) lignes.push({ compte: f.compte_deductible || '4452', tiers: f.fournisseur, debit: f.total_taxes, credit: 0 });
    lignes.push({ compte: f.compte_frs || '401', tiers: f.fournisseur, debit: 0, credit: f.total_ttc });
    await passerAvecExtourne(c, { journal: 'RH', date: f.date_facture, libelle: `Facture fournisseur historique ${f.reference} ${f.fournisseur} ${f.nature}`, piece: f.numero, type: 'ffh', id: f.id, lignes, annule: f.statut === 'annulee', motif: f.motif });
    n++; budget--;
  }
  const { results: rh } = await q(c, `SELECT r.*, t.nom AS fournisseur FROM reglements r JOIN tiers t ON t.id=r.fournisseur_id
    WHERE r.origine='historique' AND ${manque('regh', 'r', 'r.annule=1')} ORDER BY r.id LIMIT ?`, Math.max(budget, 0)).all();
  for (const r of rh) {
    await passerAvecExtourne(c, { journal: 'RH', date: r.date, libelle: `Règlement historique ${r.numero} ${r.fournisseur}`, piece: r.numero, type: 'regh', id: r.id, annule: r.annule, motif: r.motif_annulation,
      lignes: [{ compte: '401', tiers: r.fournisseur, debit: r.montant, credit: 0 }, { compte: '471', tiers: r.fournisseur, debit: 0, credit: r.montant }] });
    n++;
  }
  return n;
}

function periode(c) {
  const sp = c.url.searchParams;
  const au = sp.get('au') ? dateValide(sp.get('au'), 'Date de fin') : aujourdhui();
  const du = sp.get('du') ? dateValide(sp.get('du'), 'Date de début') : `${au.slice(0, 4)}-01-01`;
  if (du > au) err(400, 'La période est inversée');
  return { du, au };
}

export async function planComptable(c) {
  const { results } = await q(c, `SELECT p.numero, p.intitule, p.classe,
      COALESCE((SELECT SUM(debit) FROM lignes_ecriture l WHERE l.compte=p.numero),0) AS debit,
      COALESCE((SELECT SUM(credit) FROM lignes_ecriture l WHERE l.compte=p.numero),0) AS credit
    FROM comptes p WHERE p.actif=1 ORDER BY p.numero`).all();
  return results;
}

export async function journalComptable(c) {
  await synchroniser(c);
  const { du, au } = periode(c);
  const journal = str(c.url.searchParams.get('journal'), 5);
  const args = [du, au];
  let filtre = '';
  if (journal) { filtre = ' AND e.journal=?'; args.push(journal); }
  const { results: ecr } = await q(c, `SELECT e.id, e.numero, e.journal, e.date, e.libelle, e.piece, e.origine_type FROM ecritures e
    WHERE e.date BETWEEN ? AND ?${filtre} ORDER BY e.date, e.id LIMIT 2000`, ...args).all();
  const ids = ecr.map((e) => e.id);
  const lignes = {};
  for (let i = 0; i < ids.length; i += 90) {
    const lot = ids.slice(i, i + 90);
    const { results } = await q(c, `SELECT l.*, p.intitule FROM lignes_ecriture l LEFT JOIN comptes p ON p.numero=l.compte
      WHERE l.ecriture_id IN (${lot.map(() => '?').join(',')}) ORDER BY l.id`, ...lot).all();
    for (const l of results) (lignes[l.ecriture_id] ||= []).push(l);
  }
  const { results: journaux } = await q(c, 'SELECT code, intitule FROM journaux WHERE actif=1 ORDER BY code').all();
  let debit = 0, credit = 0;
  const ecritures = ecr.map((e) => {
    const l = lignes[e.id] || [];
    for (const x of l) { debit += x.debit; credit += x.credit; }
    return { ...e, lignes: l };
  });
  return { du, au, journal, journaux, ecritures, debit, credit };
}

export async function grandLivre(c) {
  await synchroniser(c);
  const { du, au } = periode(c);
  const compte = str(c.url.searchParams.get('compte'), 12);
  if (!compte) err(400, 'Choisissez un compte');
  const info = await q(c, 'SELECT numero, intitule FROM comptes WHERE numero=?', compte).first();
  if (!info) err(404, 'Compte inconnu');
  const avant = await q(c, `SELECT COALESCE(SUM(l.debit),0) d, COALESCE(SUM(l.credit),0) c FROM lignes_ecriture l
    JOIN ecritures e ON e.id=l.ecriture_id WHERE l.compte=? AND e.date<?`, compte, du).first();
  const { results } = await q(c, `SELECT e.id, e.numero, e.journal, e.date, e.piece, l.libelle, l.tiers, l.debit, l.credit FROM lignes_ecriture l
    JOIN ecritures e ON e.id=l.ecriture_id WHERE l.compte=? AND e.date BETWEEN ? AND ? ORDER BY e.date, e.id, l.id`, compte, du, au).all();
  let s = avant.d - avant.c, td = 0, tc = 0;
  for (const r of results) { s += r.debit - r.credit; td += r.debit; tc += r.credit; r.solde = s; }
  return { du, au, compte: info, report: avant.d - avant.c, lignes: results, debit: td, credit: tc, solde: s };
}

export async function balance(c) {
  await synchroniser(c);
  const { du, au } = periode(c);
  const { results } = await q(c, `SELECT l.compte AS numero, COALESCE(p.intitule,'Compte non répertorié') AS intitule,
      SUM(CASE WHEN e.date < ?1 THEN l.debit - l.credit ELSE 0 END) AS report,
      SUM(CASE WHEN e.date BETWEEN ?1 AND ?2 THEN l.debit ELSE 0 END) AS debit,
      SUM(CASE WHEN e.date BETWEEN ?1 AND ?2 THEN l.credit ELSE 0 END) AS credit
    FROM lignes_ecriture l JOIN ecritures e ON e.id=l.ecriture_id LEFT JOIN comptes p ON p.numero=l.compte
    WHERE e.date <= ?2 GROUP BY l.compte ORDER BY l.compte`, du, au).all();
  const tot = { report: 0, debit: 0, credit: 0, solde_debiteur: 0, solde_crediteur: 0 };
  const lignes = results.map((r) => {
    const s = r.report + r.debit - r.credit;
    const x = { ...r, solde_debiteur: s > 0 ? s : 0, solde_crediteur: s < 0 ? -s : 0 };
    for (const k of Object.keys(tot)) tot[k] += x[k];
    return x;
  });
  return { du, au, lignes, totaux: tot, equilibre: tot.debit === tot.credit && tot.solde_debiteur === tot.solde_crediteur };
}

const csvCel = (v) => {
  const s = String(v ?? '');
  const t = /^[=+\-@]/.test(s) && isNaN(Number(s)) ? `'${s}` : s;
  return /[";\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};
export function csv(nom, entetes, lignes) {
  const corps = [entetes, ...lignes].map((l) => l.map(csvCel).join(';')).join('\r\n');
  return new Response('﻿' + corps, {
    headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="${nom}"`, 'cache-control': 'no-store' },
  });
}
