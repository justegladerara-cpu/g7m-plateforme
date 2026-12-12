// Tableau de bord de la Comptabilité : uniquement des chiffres tirés de la base, sur la période demandée.
import { q, params, solde, dateValide, err, a } from '../core.js';
import { aujourdhui } from '../lib.js';
import { PLAN } from './plan.js';

const INTITULES = Object.fromEntries(PLAN);
const jours = (d1, d2) => Math.round((Date.parse(d2) - Date.parse(d1)) / 86400e3);
const decale = (d, n) => new Date(Date.parse(d) + n * 86400e3).toISOString().slice(0, 10);

export async function tableauBord(c) {
  const sp = c.url.searchParams;
  const jour = aujourdhui();
  const au = sp.get('au') ? dateValide(sp.get('au'), 'Date de fin') : jour;
  const du = sp.get('du') ? dateValide(sp.get('du'), 'Date de début') : `${au.slice(0, 7)}-01`;
  if (du > au) err(400, 'La période est inversée');
  if (jours(du, au) > 3700) err(400, 'Période trop longue (10 ans au maximum)');
  const p = await params(c);

  // Période précédente de même durée, pour la comparaison.
  const n = jours(du, au) + 1;
  const pau = decale(du, -1), pdu = decale(du, -n);
  const somme = (d1, d2) => q(c, `SELECT COALESCE(SUM(CASE WHEN sens='E' THEN montant END),0) e, COALESCE(SUM(CASE WHEN sens='S' THEN montant END),0) s, COUNT(*) n
    FROM mouvements WHERE annule=0 AND date BETWEEN ? AND ?`, d1, d2).first();
  const [periode, precedente, auj] = await Promise.all([somme(du, au), somme(pdu, pau), somme(jour, jour)]);

  // Série : par jour si la période fait 62 jours ou moins, sinon par mois.
  const parJour = n <= 62;
  const cle = parJour ? 'date' : 'substr(date,1,7)';
  const { results: brut } = await q(c, `SELECT ${cle} k, COALESCE(SUM(CASE WHEN sens='E' THEN montant END),0) e, COALESCE(SUM(CASE WHEN sens='S' THEN montant END),0) s
    FROM mouvements WHERE annule=0 AND date BETWEEN ? AND ? GROUP BY k ORDER BY k`, du, au).all();
  const parCle = Object.fromEntries(brut.map((r) => [r.k, r]));
  const serie = [];
  if (parJour) {
    for (let d = du; d <= au; d = decale(d, 1)) serie.push({ k: d, e: parCle[d]?.e || 0, s: parCle[d]?.s || 0 });
  } else {
    let [y, m] = du.slice(0, 7).split('-').map(Number);
    const fin = au.slice(0, 7);
    for (;;) {
      const k = `${y}-${String(m).padStart(2, '0')}`;
      if (k > fin) break;
      serie.push({ k, e: parCle[k]?.e || 0, s: parCle[k]?.s || 0 });
      if (++m > 12) { m = 1; y++; }
    }
  }
  // Solde de caisse en fin de chaque pas de la série.
  let courant = await solde(c, parJour ? decale(du, -1) : decale(`${serie[0]?.k || du.slice(0, 7)}-01`, -1));
  for (const x of serie) { courant += x.e - x.s; x.solde = courant; }

  const { results: depenses } = await q(c, `SELECT compte, SUM(montant) total, COUNT(*) n FROM mouvements
    WHERE annule=0 AND sens='S' AND date BETWEEN ? AND ? GROUP BY compte ORDER BY total DESC`, du, au).all();
  for (const d of depenses) d.intitule = INTITULES[d.compte] || (d.compte === '585' ? 'Virements de fonds' : 'Autre');

  const { results: statuts } = await q(c, 'SELECT statut, COUNT(*) n, COALESCE(SUM(montant),0) total FROM documents WHERE date BETWEEN ? AND ? GROUP BY statut', du, au).all();
  const aValider = await q(c, "SELECT COUNT(*) n FROM documents d WHERE statut='en_attente' AND created_by<>? AND NOT EXISTS (SELECT 1 FROM validations v WHERE v.doc_id=d.id AND v.user_id=?)", c.user.id, c.user.id).first('n');
  const aExecuter = await q(c, "SELECT COUNT(*) n, COALESCE(SUM(montant),0) total FROM documents WHERE statut='valide' AND type IN ('DD','RBQ')").first();
  const enAttente = await q(c, "SELECT COUNT(*) n, COALESCE(SUM(montant),0) total FROM documents WHERE statut='en_attente'").first();
  const arrete = await q(c, "SELECT numero,statut FROM documents WHERE type='ARR' AND date=? AND statut<>'annule' ORDER BY id DESC", jour).first();
  const av = await q(c, "SELECT COALESCE(SUM(CASE sens WHEN 'S' THEN montant ELSE -montant END),0) s FROM mouvements WHERE compte='421' AND annule=0").first('s');
  const actuel = await solde(c);

  // Activité récente : bons de caisse et pièces mêlés, du plus récent au plus ancien.
  const { results: mv } = await q(c, 'SELECT id, numero, sens, date, libelle, montant, annule, doc_id, created_at FROM mouvements ORDER BY id DESC LIMIT 10').all();
  const { results: docs } = await q(c, 'SELECT id, type, numero, date, objet, tiers, montant, statut, created_at FROM documents ORDER BY id DESC LIMIT 10').all();
  const activite = [
    ...mv.map((m) => ({ genre: 'mouvement', id: m.id, doc_id: m.doc_id, numero: m.numero, sens: m.sens, date: m.date, libelle: m.libelle, montant: m.montant, annule: !!m.annule, at: m.created_at })),
    ...docs.map((d) => ({ genre: 'document', id: d.id, type: d.type, numero: d.numero, date: d.date, libelle: d.objet || d.tiers, montant: d.montant, statut: d.statut, at: d.created_at })),
  ].sort((x, y) => (x.at < y.at ? 1 : -1)).slice(0, 10);

  // ---------- Indicateurs de toute la comptabilité (ventes, achats, banques, chèques) ----------
  const un = (sql, ...args) => q(c, sql, ...args).first();
  const [bq, fac, ff, ch, aJustifier, val, res, flux] = await Promise.all([
    un(`SELECT COALESCE(SUM(b.solde_initial + (SELECT COALESCE(SUM(CASE sens WHEN 'E' THEN montant ELSE -montant END),0) FROM operations_bancaires o WHERE o.annule=0 AND o.banque_id=b.id)),0) s, COUNT(*) n FROM banques b WHERE b.actif=1`),
    un(`SELECT COUNT(*) FILTER (WHERE date_emission BETWEEN ?1 AND ?2) emises,
      COUNT(*) FILTER (WHERE date_emission BETWEEN ?1 AND ?2 AND montant_paye>=total_ttc) payees,
      COUNT(*) FILTER (WHERE montant_paye<total_ttc) impayees, COALESCE(SUM(total_ttc-montant_paye),0) creances,
      COUNT(*) FILTER (WHERE montant_paye<total_ttc AND date_echeance<?3) en_retard,
      COALESCE(SUM(CASE WHEN montant_paye<total_ttc AND date_echeance<?3 THEN total_ttc-montant_paye END),0) retard_total
      FROM factures WHERE statut='emise'`, du, au, jour),
    un(`SELECT COUNT(*) FILTER (WHERE date_facture BETWEEN ?1 AND ?2 AND statut NOT IN ('annulee','rejetee')) recues,
      COUNT(*) FILTER (WHERE statut='validee' AND montant_regle>=total_ttc AND date_facture BETWEEN ?1 AND ?2) reglees,
      COUNT(*) FILTER (WHERE statut IN ('validee','en_attente') AND montant_regle<total_ttc) en_attente,
      COALESCE(SUM(CASE WHEN statut='validee' THEN total_ttc-montant_regle END),0) dettes
      FROM factures_fournisseurs`, du, au),
    un("SELECT COUNT(*) FILTER (WHERE sens='recu' AND statut IN ('recu','depose')) recus, COALESCE(SUM(CASE WHEN sens='recu' AND statut IN ('recu','depose') THEN montant END),0) recus_total, COUNT(*) FILTER (WHERE sens='emis' AND statut IN ('emis','en_attente')) emis FROM cheques"),
    un(`SELECT COUNT(*) n, COALESCE(SUM(montant),0) total FROM documents d WHERE type IN ('DD','PJM') AND statut IN ('valide','execute')
      AND COALESCE(json_extract(data,'$.justificatif'),'')='' AND NOT EXISTS (SELECT 1 FROM fichiers f WHERE f.cible_type='document' AND f.cible_id=d.id AND f.retire=0)`),
    un(`SELECT (SELECT COUNT(*) FROM factures WHERE statut='en_attente') + (SELECT COUNT(*) FROM factures_fournisseurs WHERE statut='en_attente') n`),
    un(`SELECT COALESCE(SUM(CASE WHEN substr(l.compte,1,1)='7' THEN l.credit-l.debit END),0) recettes, COALESCE(SUM(CASE WHEN substr(l.compte,1,1)='6' THEN l.debit-l.credit END),0) depenses
      FROM lignes_ecriture l JOIN ecritures e ON e.id=l.ecriture_id WHERE e.date BETWEEN ? AND ?`, du, au),
    un(`SELECT COALESCE(SUM(CASE WHEN sens='E' THEN montant END),0) e, COALESCE(SUM(CASE WHEN sens='S' THEN montant END),0) s FROM operations_bancaires
      WHERE annule=0 AND compte_contrepartie<>'585' AND date BETWEEN ? AND ?`, du, au),
  ]);
  // Encaissements / décaissements hors virements internes caisse ↔ banque (585).
  const mv585 = await un("SELECT COALESCE(SUM(CASE WHEN sens='E' THEN montant END),0) e, COALESCE(SUM(CASE WHEN sens='S' THEN montant END),0) s FROM mouvements WHERE annule=0 AND compte='585' AND date BETWEEN ? AND ?", du, au);
  const kpi = {
    tresorerie: actuel + bq.s, caisse: actuel, banques: bq.s, nb_banques: bq.n,
    encaissements: periode.e - mv585.e + flux.e, decaissements: periode.s - mv585.s + flux.s,
    recettes: res.recettes, depenses: res.depenses,
    factures_emises: fac.emises, factures_payees: fac.payees, factures_impayees: fac.impayees, factures_en_retard: fac.en_retard, retard_total: fac.retard_total,
    creances: fac.creances, ff_recues: ff.recues, ff_reglees: ff.reglees, ff_en_attente: ff.en_attente, dettes: ff.dettes,
    avances: av, a_justifier: aJustifier.n, a_justifier_total: aJustifier.total,
    a_valider_total: enAttente.n + val.n, cheques_recus: ch.recus, cheques_recus_total: ch.recus_total, cheques_emis: ch.emis,
  };
  const ajout = async (sql) => (await q(c, sql).all()).results;
  const [afac, apai, areg, ach, afi, aval] = await Promise.all([
    ajout("SELECT f.id, COALESCE(f.numero,'Brouillon') numero, f.date_emission date, t.nom libelle, f.total_ttc montant, f.statut, f.created_at at FROM factures f JOIN tiers t ON t.id=f.client_id ORDER BY f.id DESC LIMIT 6"),
    ajout("SELECT p.id, p.numero, p.date, t.nom libelle, p.montant, p.annule, p.facture_id, p.created_at at FROM paiements p JOIN tiers t ON t.id=p.client_id ORDER BY p.id DESC LIMIT 6"),
    ajout("SELECT r.id, r.numero, r.date, t.nom libelle, r.montant, r.annule, r.facture_ff_id, r.created_at at FROM reglements r JOIN tiers t ON t.id=r.fournisseur_id ORDER BY r.id DESC LIMIT 6"),
    ajout("SELECT id, numero, sens, statut, nom_tiers libelle, montant, created_at at, COALESCE(date_reception,date_emission) date FROM cheques ORDER BY id DESC LIMIT 6"),
    ajout("SELECT id, nom libelle, categorie, cible_type, cible_id, created_at at, substr(created_at,1,10) date FROM fichiers WHERE retire=0 ORDER BY id DESC LIMIT 6"),
    ajout(`SELECT cible_type, cible_id, nom, decision, at, substr(at,1,10) date FROM approbations ORDER BY id DESC LIMIT 6`),
  ]);
  const activiteTout = [
    ...activite,
    ...afac.map((x) => ({ genre: 'facture', ...x })),
    ...apai.map((x) => ({ genre: 'paiement', ...x, annule: !!x.annule, sens: 'E' })),
    ...areg.map((x) => ({ genre: 'reglement', ...x, annule: !!x.annule, sens: 'S' })),
    ...ach.map((x) => ({ genre: 'cheque', ...x })),
    ...afi.map((x) => ({ genre: 'fichier', ...x })),
    ...aval.map((x) => ({ genre: 'validation', ...x, libelle: `${x.nom} – ${x.decision === 'valide' ? 'validé' : 'rejeté'}` })),
  ].sort((x, y) => (x.at < y.at ? 1 : -1)).slice(0, 12);

  const alertes = [];
  if (fac.en_retard) alertes.push({ niveau: 'attention', texte: `${fac.en_retard} facture${fac.en_retard > 1 ? 's' : ''} client en retard : ${fac.retard_total.toLocaleString('fr-FR')} FCFA à relancer.`, lien: 'factures' });
  if (aJustifier.n) alertes.push({ niveau: 'info', texte: `${aJustifier.n} dépense${aJustifier.n > 1 ? 's' : ''} sans justificatif joint.`, lien: 'depenses' });
  if (a(c, 'valider') && val.n) alertes.push({ niveau: 'attention', texte: `${val.n} facture${val.n > 1 ? 's' : ''} (clients ou fournisseurs) attend${val.n > 1 ? 'ent' : ''} une validation.`, lien: 'factures' });
  if (actuel > p.plafond_encaisse) alertes.push({ niveau: 'attention', texte: `Encaisse au-dessus du plafond de ${p.plafond_encaisse.toLocaleString('fr-FR')} FCFA : ${(actuel - p.plafond_encaisse).toLocaleString('fr-FR')} FCFA à verser en banque.`, lien: 'documents' });
  if (auj.n && !arrete) alertes.push({ niveau: 'info', texte: "La caisse a fonctionné aujourd'hui : l'arrêté de fin de journée n'est pas encore fait.", lien: 'documents' });
  if (a(c, 'valider') && aValider) alertes.push({ niveau: 'attention', texte: `${aValider} pièce${aValider > 1 ? 's' : ''} attend${aValider > 1 ? 'ent' : ''} votre validation.`, lien: 'documents' });
  if (aExecuter.n) alertes.push({ niveau: 'info', texte: `${aExecuter.n} pièce${aExecuter.n > 1 ? 's' : ''} validée${aExecuter.n > 1 ? 's' : ''}, à payer ou à déposer.`, lien: 'documents' });

  return {
    jour, du, au, precedente: { du: pdu, au: pau, entrees: precedente.e, sorties: precedente.s },
    solde: actuel, plafond_encaisse: p.plafond_encaisse,
    entrees: periode.e, sorties: periode.s, nb_mouvements: periode.n,
    aujourdhui: auj, a_valider: a(c, 'valider') ? aValider : 0, a_executer: aExecuter.n, a_executer_total: aExecuter.total,
    en_attente: enAttente.n, en_attente_total: enAttente.total, arrete, avances_en_cours: av,
    serie, pas: parJour ? 'jour' : 'mois', depenses, statuts, activite: activiteTout, alertes, kpi,
    derniers: mv.slice(0, 8),
  };
}
