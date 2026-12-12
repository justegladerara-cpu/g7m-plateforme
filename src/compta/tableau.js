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

  const alertes = [];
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
    serie, pas: parJour ? 'jour' : 'mois', depenses, statuts, activite, alertes,
    derniers: mv.slice(0, 8),
  };
}
