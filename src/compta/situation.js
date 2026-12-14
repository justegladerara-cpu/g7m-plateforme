// Situation financière d'une année (ou d'un mois) : ventes nouvelles et historiques, encaissements, impayés, dépenses,
// trésorerie, créances et dettes, et la liste unifiée des opérations. Chaque opération n'est comptée qu'une fois :
// une facture est soit « nouvelle », soit « historique » ; un paiement n'existe qu'une fois, quelle que soit son origine.
import { q, json, err, str, exigerLecture, params, solde } from '../core.js';
import { aujourdhui } from '../lib.js';

export async function situation(c) {
  exigerLecture(c);
  const sp = c.url.searchParams;
  const annee = Number(sp.get('annee') || aujourdhui().slice(0, 4));
  if (!(annee >= 2000 && annee <= 2100)) err(400, 'Année invalide');
  const mois = sp.get('mois') ? Number(sp.get('mois')) : 0;
  if (mois && !(mois >= 1 && mois <= 12)) err(400, 'Mois invalide');
  const du = mois ? `${annee}-${String(mois).padStart(2, '0')}-01` : `${annee}-01-01`;
  const au = mois ? new Date(Date.UTC(annee, mois, 0)).toISOString().slice(0, 10) : `${annee}-12-31`;
  const cli = Number(sp.get('client_id')) || 0, frs = Number(sp.get('fournisseur_id')) || 0;
  const jour = aujourdhui();
  const fc = cli ? ' AND f.client_id=' + cli : '', ff = frs ? ' AND f.fournisseur_id=' + frs : '';
  const un = (sql, ...a) => q(c, sql, ...a).first();
  const tous = async (sql, ...a) => (await q(c, sql, ...a).all()).results;

  const [ventes, enc, imp, achats, regl, dd, creances, dettes] = await Promise.all([
    un(`SELECT COUNT(*) FILTER (WHERE origine='nouvelle') n_nouv, COALESCE(SUM(CASE WHEN origine='nouvelle' THEN total_ttc END),0) nouv,
      COUNT(*) FILTER (WHERE origine='historique') n_hist, COALESCE(SUM(CASE WHEN origine='historique' THEN total_ttc END),0) hist,
      COALESCE(SUM(total_ht),0) ht FROM factures f WHERE statut='emise' AND date_emission BETWEEN ? AND ?${fc}`, du, au),
    un(`SELECT COUNT(*) n, COALESCE(SUM(montant),0) total, COALESCE(SUM(CASE WHEN p.origine='historique' THEN montant END),0) hist,
      COALESCE(SUM(CASE WHEN p.origine<>'historique' THEN montant END),0) nouv FROM paiements p JOIN factures f ON f.id=p.facture_id
      WHERE p.annule=0 AND p.date BETWEEN ? AND ?${fc}`, du, au),
    un(`SELECT COUNT(*) n, COALESCE(SUM(total_ttc-montant_paye),0) total, COUNT(*) FILTER (WHERE date_echeance<?3) n_retard,
      COALESCE(SUM(CASE WHEN date_echeance<?3 THEN total_ttc-montant_paye END),0) retard FROM factures f
      WHERE statut='emise' AND montant_paye<total_ttc AND date_emission BETWEEN ?1 AND ?2${fc}`, du, au, jour),
    un(`SELECT COUNT(*) n, COALESCE(SUM(total_ttc),0) total, COALESCE(SUM(CASE WHEN origine='historique' THEN total_ttc END),0) hist
      FROM factures_fournisseurs f WHERE statut='validee' AND date_facture BETWEEN ? AND ?${ff}`, du, au),
    un(`SELECT COUNT(*) n, COALESCE(SUM(r.montant),0) total FROM reglements r JOIN factures_fournisseurs f ON f.id=r.facture_ff_id WHERE r.annule=0 AND r.date BETWEEN ? AND ?${ff}`, du, au),
    frs ? { n: 0, total: 0 } : un(`SELECT COUNT(*) n, COALESCE(SUM(montant),0) total FROM documents WHERE ((type='DD' AND statut='execute') OR (type='PJM' AND statut='valide')) AND date BETWEEN ? AND ?`, du, au),
    un(`SELECT COALESCE(SUM(total_ttc-montant_paye),0) s FROM factures f WHERE statut='emise'${fc}`),
    un(`SELECT COALESCE(SUM(total_ttc-montant_regle),0) s FROM factures_fournisseurs f WHERE statut='validee'${ff}`),
  ]);
  const bq = await un(`SELECT COALESCE(SUM(b.solde_initial + (SELECT COALESCE(SUM(CASE sens WHEN 'E' THEN montant ELSE -montant END),0) FROM operations_bancaires o WHERE o.annule=0 AND o.banque_id=b.id)),0) s FROM banques b WHERE b.actif=1`);
  const caisse = await solde(c);
  const p = await params(c);

  // Série mensuelle de l'année.
  const serie = Array.from({ length: 12 }, (_, i) => ({ mois: `${annee}-${String(i + 1).padStart(2, '0')}`, nouv: 0, hist: 0, encaisse: 0, depenses: 0 }));
  const parMois = (rows, cle) => rows.forEach((r) => { const x = serie.find((s) => s.mois === r.m); if (x) x[cle] = r.v; });
  const [sv, sh, se, sd, sdd] = await Promise.all([
    tous(`SELECT substr(date_emission,1,7) m, SUM(total_ttc) v FROM factures f WHERE statut='emise' AND origine='nouvelle' AND substr(date_emission,1,4)=?${fc} GROUP BY m`, String(annee)),
    tous(`SELECT substr(date_emission,1,7) m, SUM(total_ttc) v FROM factures f WHERE statut='emise' AND origine='historique' AND substr(date_emission,1,4)=?${fc} GROUP BY m`, String(annee)),
    tous(`SELECT substr(p.date,1,7) m, SUM(p.montant) v FROM paiements p JOIN factures f ON f.id=p.facture_id WHERE p.annule=0 AND substr(p.date,1,4)=?${fc} GROUP BY m`, String(annee)),
    tous(`SELECT substr(date_facture,1,7) m, SUM(total_ttc) v FROM factures_fournisseurs f WHERE statut='validee' AND substr(date_facture,1,4)=?${ff} GROUP BY m`, String(annee)),
    frs ? [] : tous(`SELECT substr(date,1,7) m, SUM(montant) v FROM documents WHERE ((type='DD' AND statut='execute') OR (type='PJM' AND statut='valide')) AND substr(date,1,4)=? GROUP BY m`, String(annee)),
  ]);
  parMois(sv, 'nouv'); parMois(sh, 'hist'); parMois(se, 'encaisse'); parMois(sd, 'depenses');
  sdd.forEach((r) => { const x = serie.find((s) => s.mois === r.m); if (x) x.depenses += r.v; });

  // Opérations de la période, toutes origines confondues.
  const ops = [
    ...(await tous(`SELECT 'facture' type, f.id, f.numero, f.origine, f.date_emission date, t.nom tiers, f.objet libelle, f.total_ttc montant, f.total_ttc-f.montant_paye reste,
      CASE WHEN f.statut<>'emise' THEN f.statut WHEN f.montant_paye>=f.total_ttc THEN 'payee' WHEN f.date_echeance<?3 THEN 'en_retard' WHEN f.montant_paye>0 THEN 'partiellement_payee' ELSE 'impayee' END statut,
      f.client_id, NULL fournisseur_id, f.etabli_par par, f.created_at FROM factures f JOIN tiers t ON t.id=f.client_id
      WHERE f.statut IN ('emise','annulee') AND f.date_emission BETWEEN ?1 AND ?2${fc}`, du, au, jour)),
    ...(await tous(`SELECT 'paiement' type, p.id, p.facture_id lien, p.numero, p.origine, p.date, t.nom tiers, 'Facture ' || f.numero libelle, p.montant, 0 reste, CASE WHEN p.annule THEN 'annule' ELSE 'encaisse' END statut,
      p.client_id, NULL fournisseur_id, u.nom par, p.created_at FROM paiements p JOIN tiers t ON t.id=p.client_id JOIN factures f ON f.id=p.facture_id LEFT JOIN users u ON u.id=p.created_by
      WHERE p.date BETWEEN ? AND ?${fc}`, du, au)),
    ...(await tous(`SELECT 'facture_fournisseur' type, f.id, f.numero || ' (' || f.reference || ')' numero, f.origine, f.date_facture date, t.nom tiers, f.nature libelle, f.total_ttc montant, f.total_ttc-f.montant_regle reste,
      CASE WHEN f.statut<>'validee' THEN f.statut WHEN f.montant_regle>=f.total_ttc THEN 'payee' WHEN f.date_echeance<?3 THEN 'en_retard' WHEN f.montant_regle>0 THEN 'partiellement_payee' ELSE 'impayee' END statut,
      NULL client_id, f.fournisseur_id, f.etabli_par par, f.created_at FROM factures_fournisseurs f JOIN tiers t ON t.id=f.fournisseur_id WHERE f.date_facture BETWEEN ?1 AND ?2${ff}`, du, au, jour)),
    ...(await tous(`SELECT 'reglement' type, r.id, r.facture_ff_id lien, r.numero, r.origine, r.date, t.nom tiers, 'Facture ' || f.reference libelle, r.montant, 0 reste, CASE WHEN r.annule THEN 'annule' ELSE 'regle' END statut,
      NULL client_id, r.fournisseur_id, u.nom par, r.created_at FROM reglements r JOIN tiers t ON t.id=r.fournisseur_id JOIN factures_fournisseurs f ON f.id=r.facture_ff_id LEFT JOIN users u ON u.id=r.created_by
      WHERE r.date BETWEEN ? AND ?${ff}`, du, au)),
    ...(cli || frs ? [] : await tous(`SELECT 'depense' type, id, numero, 'nouvelle' origine, date, tiers, objet libelle, montant, 0 reste, statut, NULL client_id, NULL fournisseur_id, etabli_par par, created_at
      FROM documents WHERE type IN ('DD','PJM') AND date BETWEEN ? AND ?`, du, au)),
  ].sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : 0));

  return json({
    annee, mois, du, au, client_id: cli, fournisseur_id: frs, date_reprise: p.date_reprise || null,
    ventes: { nouvelles: ventes.nouv, nb_nouvelles: ventes.n_nouv, historiques: ventes.hist, nb_historiques: ventes.n_hist, total: ventes.nouv + ventes.hist },
    encaissements: { total: enc.total, historiques: enc.hist, nouveaux: enc.nouv, nb: enc.n },
    impayes: { total: imp.total, nb: imp.n, en_retard: imp.retard, nb_retard: imp.n_retard },
    depenses: { factures_fournisseurs: achats.total, dont_historiques: achats.hist, caisse: dd.total, total: achats.total + dd.total, reglements: regl.total },
    tresorerie: { caisse, banques: bq.s, total: caisse + bq.s },
    creances: creances.s, dettes: dettes.s, serie, operations: ops,
  });
}

export async function routesSituation(c, p, m) {
  if (p === '/api/situation' && m === 'GET') return situation(c);
  return null;
}
