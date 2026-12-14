// Parcours réel dans le navigateur : comptable (facture historique, remises, paiement historique, import Excel, fiche client),
// administrateur (paramètres de facturation, création d'un compte et mot de passe provisoire), droits mis à jour sans F5.
// À lancer juste après `npm test`, sur la même base locale : node test/interface.mjs [url]  (Playwright et Chromium requis).
import { createRequire } from 'node:module';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { classeur } from '../src/xlsx.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const B = process.argv[2] || 'http://127.0.0.1:8787';
// Fichier Excel de test : dates au format Excel (nombres), montants en nombres ou en texte, un doublon et une ligne sans date.
const DOSSIER = mkdtempSync(join(tmpdir(), 'g7m-'));
const XLSX = join(DOSSIER, 'factures-2026.xlsx');
const xd = (iso) => Math.round((Date.parse(iso + 'T00:00:00Z') - Date.UTC(1899, 11, 30)) / 864e5);
writeFileSync(XLSX, classeur([{ nom: 'Données', lignes: [
  ['N° de facture *', 'Date de la facture *', 'Client *', 'Objet / désignation', 'Référence client', "Date d'échéance", 'Montant HT', 'Taxe', 'Montant TTC', 'Compte de produit', 'Montant déjà payé', 'Date du paiement', 'Mode de paiement', 'Référence du paiement'],
  ['030/06/2026', xd('2026-06-10'), 'Client Excel Un', 'Main-d’œuvre juin', 'BC-55', '', 1000000, 'TVA18', 1180000, '', 1180000, xd('2026-07-20'), 'Virement bancaire', 'VIR-0720'],
  ['031/06/2026', '15/06/2026', 'Client Excel Un', 'Main-d’œuvre juin (2)', '', '', '', 'EXO', '450 000', '', '', '', '', ''],
  ['032/06/2026', xd('2026-06-30'), 'Client Excel Deux', 'Transport', '', '', 200000, '', '', '', 50000, xd('2026-08-01'), 'Chèque', '001122'],
  ['030/06/2026', xd('2026-06-10'), 'Client Excel Un', 'doublon dans le fichier', '', '', '', '', 1180000, '', '', '', '', ''],
  ['033/06/2026', '', 'Client Excel Un', 'sans date', '', '', '', '', 1000, '', '', '', '', ''],
] }]));
let ok = 0, ko = 0;
const v = (c, m) => { if (c) { ok++; console.log('  ✔', m); } else { ko++; console.log('  ✘', m); } };
const b = await chromium.launch();
const erreurs = [];
async function session(email, pw) {
  const ctx = await b.newContext({ viewport: { width: 1360, height: 900 }, acceptDownloads: true });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => erreurs.push(`${email}: ${e.message}`));
  await p.goto(B + '/'); await p.fill('#email', email); await p.fill('#mdp', pw); await p.click('.cx-form button[type=submit]');
  await p.waitForSelector('#vue .page-tete, #vue .kpis', { timeout: 10000 });
  return p;
}
const aller = async (p, r) => { await p.goto(B + '/#' + r); await p.waitForTimeout(800); };

console.log('Comptable');
const c = await session('compta@test.cg', 'MotDePasse2026');
// Facture historique depuis le menu Nouveau, avec remise et paiement déjà reçu.
await c.click('#bnouveau'); await c.click('[data-nouveau=fh]');
await c.waitForSelector('dialog #numero');
await c.selectOption('dialog #client_id', { label: 'Historique Pétrole SA' });
await c.fill('dialog #numero', '050/10/2026');
await c.fill('dialog #date_emission', '2026-10-05');
await c.fill('dialog #objet', 'Main-d’œuvre octobre');
await c.fill('dialog [data-k=designation]', 'Heures');
await c.fill('dialog [data-k=quantite]', '100');
await c.fill('dialog [data-k=prix_unitaire]', '10 000');
await c.fill('dialog [data-k=remise_pct]', '5');
await c.fill('dialog #remise', '50000');
await c.selectOption('dialog #taxe', 'TVA18');
const total = await c.textContent('dialog #total');
v(/Lignes : 950\s000/.test(total) && /Total HT : 900\s000/.test(total) && /Total TTC : 1\s062\s000/.test(total), `total calculé à l’écran : ${total.replace(/\s+/g, ' ')}`);
await c.check('dialog #deja');
await c.fill('dialog #p_montant', '500000'); await c.fill('dialog #p_date', '2026-11-15');
await c.click('dialog button[type=submit]');
await c.waitForSelector('#vue .fiche-tete h1:has-text("050/10/2026")', { timeout: 8000 });
const bandeau = await c.textContent('#vue .bandeau');
v(/Facture historique/.test(bandeau) && /05\/10\/2026/.test(bandeau), 'fiche : bandeau « Facture historique », date réelle 05/10/2026');
v(/562\s000/.test(await c.textContent('#vue .montants')), 'reste à payer 562 000 après le paiement historique');
v(!(await c.$('#vue .verif')), 'pas de QR pour une facture historique');
// Paiement historique depuis le formulaire de paiement
await c.click('#bpai'); await c.waitForSelector('dialog #hist');
await c.check('dialog #hist'); await c.fill('dialog #date', '2026-11-28'); await c.fill('dialog #montant', '62000');
v(await c.isHidden('dialog #z-bq'), 'paiement historique : pas de compte bancaire demandé');
await c.click('dialog button[type=submit]'); await c.waitForTimeout(1200);
v(/500\s000/.test(await c.textContent('#vue .montants')), 'paiement historique enregistré : reste 500 000');
// Impression : copie
const id = c.url().match(/factures\/(\d+)/)[1];
const html = await c.evaluate((u) => fetch(u).then((r) => r.text()), `/imprimer/facture/${id}`);
v(/COPIE/.test(html) && /facture historique/i.test(html) && /Remise/.test(html), 'impression : mention COPIE, facture historique, remise');
// Nouvelle facture datée de mars : orientée vers historique
await c.click('#bnouveau'); await c.click('[data-nouveau=facture]'); await c.waitForSelector('dialog #client_id');
await c.selectOption('dialog #client_id', { label: 'Historique Pétrole SA' });
await c.fill('dialog #date_emission', '2026-03-01');
await c.fill('dialog [data-k=designation]', 'x'); await c.fill('dialog [data-k=prix_unitaire]', '1000');
await c.click('dialog button[type=submit]'); await c.waitForTimeout(700);
v(/facture historique/.test(await c.textContent('dialog .err')), 'nouvelle facture antidatée : message vers « facture historique »');
await c.click('dialog [data-fermer]');

// Import Excel réel
await aller(c, '/compta/import?type=factures');
const dl = await Promise.all([c.waitForEvent('download'), c.click('a[href$="factures.xlsx"]')]).then(([d]) => d);
v(/modele-import-factures\.xlsx/.test(dl.suggestedFilename()), 'modèle Excel téléchargé depuis l’écran');
await c.setInputFiles('#fimp', XLSX);
await c.waitForSelector('#tver tbody tr', { timeout: 10000 });
const res = await c.textContent('#zverif .resume');
v(/Prêtes à enregistrer\s*3/.test(res.replace(/\s+/g, ' ')) && /Doublons \(ignorés\)\s*1/.test(res.replace(/\s+/g, ' ')) && /Erreurs \(ignorées\)\s*1/.test(res.replace(/\s+/g, ' ')), `vérification du fichier Excel : ${res.replace(/\s+/g, ' ').trim()}`);
v(/Client Excel Un/.test(await c.textContent('#tver')) && /cré/i.test(await c.textContent('#tver')), 'clients inconnus : création annoncée');
await c.click('#bconf');
await c.waitForSelector('#tres tbody tr', { timeout: 20000 });
v(/Enregistrées\s*3/.test((await c.textContent('#vue .resume')).replace(/\s+/g, ' ')), 'import confirmé : 3 factures enregistrées, page de résultat');
// Réimport du même fichier : tout est doublon
await aller(c, '/compta/import?type=factures');
await c.setInputFiles('#fimp', XLSX);
await c.waitForSelector('#tver tbody tr', { timeout: 10000 });
v(/Prêtes à enregistrer\s*0/.test((await c.textContent('#zverif .resume')).replace(/\s+/g, ' ')) && await c.isDisabled('#bconf'), 'même fichier réimporté : rien à enregistrer, bouton désactivé');
// Fiche client
await aller(c, '/compta/clients');
await c.click('#ttiers tbody tr:has-text("Client Excel Un")');
await c.waitForSelector('#vue .fiche-tete h1:has-text("Client Excel Un")');
const r2 = (await c.textContent('#vue .resume')).replace(/\s+/g, ' ');
v(/1 630 000/.test(r2) && /1 180 000/.test(r2) && /450 000/.test(r2), `fiche client : facturé 1 630 000, encaissé 1 180 000, solde 450 000 (${r2.trim()})`);
// Filtres de la liste des factures
await aller(c, '/compta/factures');
await c.selectOption('#tfac [data-f=origine]', 'historique'); await c.selectOption('#tfac [data-f=mois]', '06');
v(/3 lignes/.test(await c.textContent('#tfac [data-compte]')), 'filtre factures : historiques de juin = 3');
// Situation financière
await aller(c, '/compta/situation?annee=2026&mois=6');
const k = (await c.textContent('#vue .kpis')).replace(/\s+/g, ' ');
v(/Total facturé\s*1 830 000/.test(k), `situation juin : ${k.slice(0, 120)}`);

console.log('Administrateur');
const a = await session('admin@test.cg', 'AdminG7M2026');
await aller(a, '/reglages/parametres');
await a.fill('#facture_sequence_depart', '60');
v(/060\//.test(await a.textContent('#apercu')), 'aperçu du numéro : 060/MM/AAAA');
await a.click('#ffac button[type=submit]'); await a.waitForTimeout(800);
v((await a.evaluate(() => fetch('/api/parametres', { headers: { 'x-g7m': '1' } }).then((r) => r.json()))).facture_sequence_depart === 60, 'premier numéro enregistré : 60');
await aller(a, '/reglages/utilisateurs');
v(/Rôles/.test(await a.textContent('#vue')), 'page utilisateurs : rôles expliqués');
await a.click('#nouv'); await a.waitForSelector('dialog #nom');
await a.fill('dialog #nom', 'Nouvelle Comptable'); await a.fill('dialog #email', 'nc@test.cg');
await a.check('dialog input[value="compta.saisie"]');
await a.click('dialog button[type=submit]');
await a.waitForSelector('dialog .mdp', { timeout: 5000 });
await a.waitForTimeout(1500);
const mdp = await a.textContent('dialog .mdp').catch(() => '');
v(mdp.length >= 10, 'mot de passe provisoire affiché et toujours visible 1,5 s plus tard');
await a.mouse.click(5, 5); await a.waitForTimeout(300);
v(!!(await a.$('dialog .mdp')), 'un clic à côté ne ferme pas la fenêtre du mot de passe');
await a.click('#bnote');
// Droits mis à jour sans F5 : l'admin se donne la saisie, la coque change à la navigation suivante.
v(!(await a.$('#bnouveau')), 'admin sans droit de saisie : pas de bouton Nouveau');
await a.click('#tu tbody tr:has-text("Admin Test")'); await a.waitForSelector('dialog input[value="compta.saisie"]');
await a.check('dialog input[value="compta.saisie"]'); await a.click('dialog #fu button[type=submit]'); await a.waitForTimeout(1500);
v(!!(await a.$('#bnouveau')), 'droit ajouté : bouton Nouveau visible sans recharger la page');

console.log('Coordination');
const co = await session('coord@test.cg', 'MotDePasse2026');
await aller(co, '/reglages/audit');
v(/facture historique/.test(await co.textContent('#ta')), 'journal d’audit lisible par la coordination (factures historiques tracées)');

console.log(erreurs.length ? 'ERREURS JS : ' + erreurs.join(' | ') : 'aucune erreur JavaScript');
console.log(`${ok} réussies, ${ko} en échec`);
await b.close();
process.exit(ko || erreurs.length ? 1 : 0);
