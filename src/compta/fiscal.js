// Fiscalité (échéances paramétrables, déclarations, taxes) et états de synthèse provisoires.
import { err, q, str, entier, dateValide, lireCorps, json, nowIso, audit, exiger, exigerLecture, exigerSaisie } from '../core.js';
import { aujourdhui } from '../lib.js';
import { synchroniser } from './ecritures.js';
import { PLAN } from './plan.js';

const INTITULES = Object.fromEntries(PLAN);
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const p2 = (n) => String(n).padStart(2, '0');

// Échéances d'une année, calculées à partir des obligations paramétrées.
async function echeances(c) {
  exigerLecture(c);
  const annee = Number(c.url.searchParams.get('annee')) || Number(aujourdhui().slice(0, 4));
  const { results: obl } = await q(c, 'SELECT * FROM obligations WHERE actif=1 ORDER BY code').all();
  const { results: dec } = await q(c, 'SELECT * FROM declarations WHERE echeance BETWEEN ? AND ?', `${annee}-01-01`, `${annee}-12-31`).all();
  const faites = Object.fromEntries(dec.map((d) => [`${d.obligation}|${d.periode}`, d]));
  const liste = [];
  for (const o of obl) {
    const exc = Object.fromEntries((o.exception || '').split(',').filter(Boolean).map((x) => x.split(':').map(Number)));
    if (o.periodicite === 'mensuelle') {
      for (let m = 1; m <= 12; m++) {
        // Période m de l'année précédente pour l'échéance de janvier, etc. : échéance au mois suivant la période.
        const pm = m === 1 ? 12 : m - 1, pa = m === 1 ? annee - 1 : annee;
        const jour = exc[pm] || o.jour;
        liste.push({ obligation: o.code, libelle: o.libelle, periode: `${pa}-${p2(pm)}`, periode_lib: `${MOIS[pm - 1]} ${pa}`, echeance: `${annee}-${p2(m)}-${p2(jour)}`, source: o.source, confirme: !!o.confirme });
      }
    } else {
      for (const mm of (o.mois || '').split(',').filter(Boolean).map(Number)) {
        const periode = o.periodicite === 'annuelle' ? `${o.code === 'DSF' ? annee - 1 : annee}` : `${annee}-${p2(mm)}`;
        liste.push({ obligation: o.code, libelle: o.libelle, periode, periode_lib: o.periodicite === 'annuelle' ? `exercice ${periode}` : `acompte de ${MOIS[mm - 1]} ${annee}`, echeance: `${annee}-${p2(mm)}-${p2(o.jour)}`, source: o.source, confirme: !!o.confirme });
      }
    }
  }
  const jour = aujourdhui();
  // TVA collectée et récupérable d'après les écritures, pour chaque mois (aide à la déclaration, à contrôler).
  await synchroniser(c);
  const { results: tva } = await q(c, `SELECT substr(e.date,1,7) k, SUM(CASE WHEN l.compte LIKE '443%' THEN l.credit-l.debit ELSE 0 END) collectee,
    SUM(CASE WHEN l.compte LIKE '445%' THEN l.debit-l.credit ELSE 0 END) recuperable FROM lignes_ecriture l JOIN ecritures e ON e.id=l.ecriture_id
    WHERE (l.compte LIKE '443%' OR l.compte LIKE '445%') AND e.date BETWEEN ? AND ? GROUP BY k`, `${annee - 1}-12-01`, `${annee}-12-31`).all();
  const parMois = Object.fromEntries(tva.map((t) => [t.k, t]));
  for (const e of liste) {
    const d = faites[`${e.obligation}|${e.periode}`];
    e.declaration = d || null;
    e.statut = d ? 'declaree' : e.echeance < jour ? 'en_retard' : (Date.parse(e.echeance) - Date.parse(jour)) / 86400e3 <= 10 ? 'proche' : 'a_venir';
    if (e.obligation === 'TVA' && parMois[e.periode]) e.aide = { collectee: parMois[e.periode].collectee, recuperable: parMois[e.periode].recuperable };
  }
  liste.sort((x, y) => (x.echeance < y.echeance ? -1 : x.echeance > y.echeance ? 1 : x.obligation.localeCompare(y.obligation)));
  return json({ annee, echeances: liste, obligations: obl });
}

async function declarer(c) {
  exigerSaisie(c);
  const b = await lireCorps(c);
  const o = await q(c, 'SELECT * FROM obligations WHERE code=?', str(b.obligation, 10)).first();
  if (!o) err(400, 'Obligation inconnue');
  const periode = str(b.periode, 10);
  if (!/^\d{4}(-\d{2})?$/.test(periode)) err(400, 'Période invalide');
  const echeance = dateValide(b.echeance, 'Échéance');
  const depot = dateValide(b.date_depot, 'Date de dépôt');
  if (depot > aujourdhui()) err(400, 'La date de dépôt ne peut pas être dans le futur');
  try {
    const id = await q(c, 'INSERT INTO declarations (obligation,periode,echeance,date_depot,montant,reference,notes,created_by,created_at) VALUES (?,?,?,?,?,?,?,?,?) RETURNING id',
      o.code, periode, echeance, depot, b.montant === '' || b.montant === undefined ? null : entier(b.montant, 'Montant'), str(b.reference, 100), str(b.notes, 500), c.user.id, nowIso()).first('id');
    await audit(c, 'declaration_fiscale', `${o.code} ${periode}`, { depot, montant: b.montant });
    return json({ id }, 201);
  } catch (e) {
    if (String(e).includes('UNIQUE')) err(409, 'Cette déclaration est déjà enregistrée');
    throw e;
  }
}

async function majObligation(c, code) {
  exiger(c, 'admin');
  const b = await lireCorps(c);
  const o = await q(c, 'SELECT * FROM obligations WHERE code=?', code).first();
  if (!o) err(404, 'Obligation inconnue');
  const source = str(b.source, 300);
  if (!source) err(400, 'Indiquez la source officielle (texte, article, circulaire)');
  const jour = entier(b.jour, 'Jour', { min: 1, max: 31 });
  const mois = str(b.mois ?? o.mois, 40);
  if (mois && !/^(\d{2})(,\d{2})*$/.test(mois)) err(400, 'Mois : deux chiffres séparés par des virgules (ex. 03,06,09,12)');
  await q(c, 'UPDATE obligations SET jour=?, mois=?, source=?, confirme=?, actif=? WHERE code=?', jour, mois, source, b.confirme ? 1 : 0, b.actif === false ? 0 : 1, code).run();
  await audit(c, 'obligation_modifiee', code, { jour, mois, source, confirme: !!b.confirme });
  return json({ ok: true });
}

async function majTaxe(c, code) {
  exiger(c, 'admin');
  const b = await lireCorps(c);
  const x = await q(c, 'SELECT * FROM taxes WHERE code=?', code).first();
  if (!x) err(404, 'Taxe inconnue');
  const taux = Number(String(b.taux ?? x.taux).replace(',', '.'));
  if (!(taux >= 0 && taux <= 100)) err(400, 'Taux invalide');
  const source = str(b.source, 300);
  if (!source) err(400, 'Indiquez la source officielle du taux');
  if (code === 'EXO' && taux !== 0) err(400, 'Le code EXO reste à 0 %');
  // Les factures déjà enregistrées gardent leur taux (noté sur chaque facture) : seul l'avenir change.
  await q(c, 'UPDATE taxes SET taux=?, actif=?, source=? WHERE code=?', taux, b.actif === false ? 0 : 1, source, code).run();
  await audit(c, 'taxe_modifiee', code, { avant: x.taux, apres: taux, source });
  return json({ ok: true });
}

// ---------- États de synthèse (provisoires, tirés des écritures de la plateforme) ----------
async function etats(c) {
  exigerLecture(c);
  await synchroniser(c);
  const sp = c.url.searchParams;
  const au = sp.get('au') ? dateValide(sp.get('au')) : aujourdhui();
  const du = sp.get('du') ? dateValide(sp.get('du')) : `${au.slice(0, 4)}-01-01`;
  if (du > au) err(400, 'La période est inversée');
  const { results: res } = await q(c, `SELECT substr(l.compte,1,3) r, SUM(l.debit) d, SUM(l.credit) cr FROM lignes_ecriture l JOIN ecritures e ON e.id=l.ecriture_id
    WHERE e.date BETWEEN ? AND ? AND substr(l.compte,1,1) IN ('6','7','8') GROUP BY r ORDER BY r`, du, au).all();
  const lib = (r) => INTITULES[r] || INTITULES[r.slice(0, 2)] || `Comptes ${r}`;
  const charges = [], produits = [];
  for (const x of res) {
    const estProduit = x.r[0] === '7' || ['82', '84', '86', '88'].includes(x.r.slice(0, 2));
    if (estProduit) produits.push({ racine: x.r, intitule: lib(x.r), montant: x.cr - x.d });
    else charges.push({ racine: x.r, intitule: lib(x.r), montant: x.d - x.cr });
  }
  const totalP = produits.reduce((s, x) => s + x.montant, 0), totalC = charges.reduce((s, x) => s + x.montant, 0);
  // Bilan à la date de fin : soldes de toutes les classes 1 à 5 depuis l'origine.
  const { results: bil } = await q(c, `SELECT l.compte, SUM(l.debit-l.credit) s FROM lignes_ecriture l JOIN ecritures e ON e.id=l.ecriture_id
    WHERE e.date <= ? AND substr(l.compte,1,1) IN ('1','2','3','4','5') GROUP BY l.compte`, au).all();
  const { results: resAnt } = await q(c, `SELECT COALESCE(SUM(l.credit-l.debit),0) s FROM lignes_ecriture l JOIN ecritures e ON e.id=l.ecriture_id
    WHERE e.date <= ? AND substr(l.compte,1,1) IN ('6','7','8')`, au).all();
  const groupe = (classe) => ({ 1: 'Capitaux propres et ressources durables', 2: 'Actif immobilisé', 3: 'Stocks', 4: 'Tiers', 5: 'Trésorerie' })[classe];
  const actif = {}, passif = {};
  for (const x of bil) {
    if (!x.s) continue;
    const cl = x.compte[0];
    const cible = cl === '1' ? passif : cl === '2' || cl === '3' ? actif : x.s > 0 ? actif : passif;
    const cle = `${cl}|${groupe(cl)}${cl === '5' && cible === passif ? ' (découverts)' : ''}`;
    const r = (cible[cle] ||= { classe: cl, rubrique: cle.split('|')[1], montant: 0, comptes: [] });
    const v = cible === actif ? x.s : -x.s;
    r.montant += v; r.comptes.push({ compte: x.compte, intitule: INTITULES[x.compte] || '', montant: v });
  }
  const resultat = resAnt[0].s;
  const tA = Object.values(actif).reduce((s, x) => s + x.montant, 0);
  const tP = Object.values(passif).reduce((s, x) => s + x.montant, 0) + resultat;
  return json({
    du, au, provisoire: true,
    resultat: { produits, charges, total_produits: totalP, total_charges: totalC, resultat: totalP - totalC },
    bilan: { actif: Object.values(actif), passif: Object.values(passif), resultat_cumule: resultat, total_actif: tA, total_passif: tP, equilibre: tA === tP },
  });
}

// Balance auxiliaire : soldes par client (411) ou par fournisseur (401).
async function balanceAux(c) {
  exigerLecture(c);
  await synchroniser(c);
  const type = c.url.searchParams.get('type') === 'fournisseurs' ? '40' : '41';
  const au = c.url.searchParams.get('au') ? dateValide(c.url.searchParams.get('au')) : aujourdhui();
  const { results } = await q(c, `SELECT COALESCE(NULLIF(l.tiers,''),'Sans nom') tiers, SUM(l.debit) debit, SUM(l.credit) credit FROM lignes_ecriture l JOIN ecritures e ON e.id=l.ecriture_id
    WHERE substr(l.compte,1,2)=? AND e.date<=? GROUP BY 1 ORDER BY 1 COLLATE NOCASE`, type, au).all();
  return json({ type: type === '41' ? 'clients' : 'fournisseurs', au, lignes: results.map((r) => ({ ...r, solde: r.debit - r.credit })) });
}

export async function routesFiscal(c, p, m) {
  let r;
  if (p === '/api/fiscal/echeances' && m === 'GET') return echeances(c);
  if (p === '/api/fiscal/declarations' && m === 'POST') return declarer(c);
  if ((r = p.match(/^\/api\/fiscal\/obligations\/([A-Z]{2,8})$/)) && m === 'PUT') return majObligation(c, r[1]);
  if ((r = p.match(/^\/api\/taxes\/([A-Z0-9]{2,10})$/)) && m === 'PUT') return majTaxe(c, r[1]);
  if (p === '/api/compta/etats' && m === 'GET') return etats(c);
  if (p === '/api/compta/balance-auxiliaire' && m === 'GET') return balanceAux(c);
  return null;
}
