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

// Rattrape les écritures manquantes de la caisse (nouveaux bons, annulations). Idempotent.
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
  const { results: manquants } = await q(c, `SELECT m.* FROM mouvements m
    WHERE NOT EXISTS (SELECT 1 FROM ecritures e WHERE e.origine_cle='mvt:' || m.id)
       OR (m.annule=1 AND NOT EXISTS (SELECT 1 FROM ecritures e WHERE e.origine_cle='mvt-annul:' || m.id))
    ORDER BY m.id LIMIT 200`).all();
  for (const m of manquants) {
    const deb = m.sens === 'E' ? CAISSE : m.compte;
    const cre = m.sens === 'E' ? m.compte : CAISSE;
    const stmts = insertion(c, {
      journal: 'CA', date: m.date, libelle: m.libelle, piece: m.numero, origine_type: 'mouvement', origine_id: m.id, cle: `mvt:${m.id}`,
      lignes: [{ compte: deb, tiers: m.tiers, debit: m.montant, credit: 0 }, { compte: cre, tiers: m.tiers, debit: 0, credit: m.montant }],
    });
    if (m.annule) {
      const dateAnn = (m.date > aujourdhui() ? m.date : aujourdhui());
      stmts.push(...insertion(c, {
        journal: 'CA', date: dateAnn, libelle: `Extourne ${m.numero} : ${m.motif_annulation || 'annulation'}`.slice(0, 300), piece: m.numero,
        origine_type: 'annulation', origine_id: m.id, cle: `mvt-annul:${m.id}`,
        extourne_de: null,
        lignes: [{ compte: cre, tiers: m.tiers, debit: m.montant, credit: 0 }, { compte: deb, tiers: m.tiers, debit: 0, credit: m.montant }],
      }));
    }
    await c.env.DB.batch(stmts);
  }
  return manquants.length;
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
