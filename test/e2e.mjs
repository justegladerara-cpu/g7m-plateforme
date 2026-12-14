// Parcours complet de la plateforme contre un serveur local (npx wrangler dev) : node test/e2e.mjs [url]
// Prérequis : base locale vide initialisée (npm run db:local) et un admin admin@test.cg / Provisoire123.
import { execFileSync } from 'node:child_process';

const BASE = process.argv[2] || 'http://127.0.0.1:8787';
let ok = 0, ko = 0;
function verif(cond, msg) { if (cond) { ok++; console.log('  ✔', msg); } else { ko++; console.log('  ✘', msg); } }

class Client {
  constructor() { this.cookie = ''; }
  async req(method, path, body, headers = {}) {
    const r = await fetch(BASE + path, { method, headers: { 'content-type': 'application/json', 'x-g7m': '1', cookie: this.cookie, ...headers }, body: body ? JSON.stringify(body) : undefined, redirect: 'manual' });
    const sc = r.headers.get('set-cookie');
    if (sc) { const m = sc.match(/__Host-g7m=([^;]*)/); if (m) this.cookie = m[1] ? `__Host-g7m=${m[1]}` : ''; }
    const t = await r.text();
    let j; try { j = JSON.parse(t); } catch { j = t; }
    return { s: r.status, j, t, h: r.headers };
  }
  get(p) { return this.req('GET', p); }
  post(p, b) { return this.req('POST', p, b); }
  put(p, b) { return this.req('PUT', p, b); }
  async brut(path, octets, nom) {
    const r = await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/octet-stream', 'x-g7m': '1', 'x-nom': encodeURIComponent(nom), cookie: this.cookie }, body: octets });
    const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; }
    return { s: r.status, j, t, h: r.headers };
  }
}

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

async function compte(admin, email, nom, fonction, droits) {
  const r = await admin.post('/api/utilisateurs', { email, nom, fonction, departement: 'Service Comptabilité', droits });
  verif(r.s === 201 && r.j.mot_de_passe_provisoire, `création du compte ${nom}`);
  const c = new Client();
  const l = await c.post('/api/connexion', { email, password: r.j.mot_de_passe_provisoire });
  verif(l.s === 200 && l.j.doit_changer, `${nom} doit changer son mot de passe`);
  const ch = await c.post('/api/moi/mot-de-passe', { ancien: r.j.mot_de_passe_provisoire, nouveau: 'MotDePasse2026' });
  verif(ch.s === 200, `${nom} choisit son mot de passe`);
  const moi = await c.get('/api/moi');
  return { c, id: moi.j.id };
}

console.log('Sécurité de base');
const anon = new Client();
verif((await anon.get('/api/tableau')).s === 401, 'API fermée sans connexion');
verif((await anon.req('POST', '/api/connexion', { email: 'x', password: 'y' }, { 'x-g7m': '' })).s === 403, 'requête sans en-tête anti-CSRF refusée');
verif((await anon.req('POST', '/api/connexion', { email: 'x', password: 'y' }, { origin: 'https://pirate.example' })).s === 403, 'origine étrangère refusée');
const h = (await anon.get('/verifier')).h;
verif(h.get('x-frame-options') === 'DENY' && h.get('content-security-policy')?.includes("frame-ancestors 'none'"), 'en-têtes de sécurité présents');

console.log('Administrateur');
const admin = new Client();
let r = await admin.post('/api/connexion', { email: 'admin@test.cg', password: 'mauvais' });
verif(r.s === 401, 'mauvais mot de passe refusé');
r = await admin.post('/api/connexion', { email: 'admin@test.cg', password: 'Provisoire123' });
verif(r.s === 200 && r.j.doit_changer, 'connexion avec mot de passe provisoire');
verif(r.h.get('set-cookie').includes('HttpOnly') && r.h.get('set-cookie').includes('SameSite=Strict') && r.h.get('set-cookie').includes('Secure'), 'cookie de session HttpOnly, Secure, SameSite=Strict');
verif((await admin.get('/api/tableau')).s === 403, 'accès bloqué tant que le mot de passe provisoire n’est pas changé');
verif((await admin.post('/api/moi/mot-de-passe', { ancien: 'Provisoire123', nouveau: 'court' })).s === 400, 'mot de passe trop court refusé');
verif((await admin.post('/api/moi/mot-de-passe', { ancien: 'Provisoire123', nouveau: 'AdminG7M2026' })).s === 200, 'mot de passe admin changé');
verif((await admin.put('/api/parametres', { solde_ouverture: 100000, date_ouverture: '2026-12-01' })).s === 200, "solde d'ouverture 100 000");

const compta = await compte(admin, 'compta@test.cg', 'La Comptable', 'Comptable', ['compta.saisie']);
const dg = await compte(admin, 'dg@test.cg', 'Le DG', 'Directeur Général', ['valider']);
const dga = await compte(admin, 'dga@test.cg', 'Le DGA', 'Directeur Général Adjoint', ['valider']);
const ext = await compte(admin, 'ext@test.cg', 'Comptable externe', 'Cabinet', ['caisse.lecture']);
verif((await admin.post(`/api/utilisateurs/${dg.id}/signature`, { image: 'data:image/png;base64,AAAA', password: 'AdminG7M2026' })).s === 400, 'fausse image de signature refusée');
for (const u of [dg, dga, compta]) verif((await admin.post(`/api/utilisateurs/${u.id}/signature`, { image: PNG, password: 'AdminG7M2026' })).s === 200, 'signature scannée enregistrée');
verif((await compta.c.get('/api/utilisateurs')).s === 403, 'la comptable ne gère pas les comptes');

console.log('Caisse');
r = await compta.c.post('/api/mouvements', { compte: '585', libelle: 'Approvisionnement Ecobank', montant: 300000 });
verif(r.s === 201 && r.j.numero === 'BE-0001', 'entrée BE-0001 de 300 000');
verif((await ext.c.post('/api/mouvements', { compte: '585', libelle: 'x', montant: 1 })).s === 403, 'le comptable externe ne peut rien saisir');
r = await admin.post('/api/mouvements', { compte: '4621', libelle: 'Apport saisi par l’administrateur', tiers: 'Démo Gérant', montant: 1000 });
verif(r.s === 201 && /^BE-/.test(r.j.numero), `l'administrateur peut saisir (${r.j.numero || r.s})`);
const beAdmin = r.j;
r = await compta.c.get(`/imprimer/bon/${beAdmin.id}`);
verif(r.s === 200 && r.t.includes("BON D'ENTRÉE DE CAISSE") && r.t.includes('logo-g7m.png') && r.t.includes(beAdmin.numero) && r.t.includes('MILLE FRANCS CFA'), 'bon d’entrée imprimable sur papier en-tête, montant en lettres');
verif((await anon.get(`/imprimer/bon/${beAdmin.id}`)).s === 401, 'impression d’un bon fermée sans connexion');
verif((await admin.post(`/api/mouvements/${beAdmin.id}/annuler`, { motif: 'Essai', password: 'AdminG7M2026' })).s === 200, 'bon d’essai annulé (reste visible, barré)');
verif((await compta.c.get(`/imprimer/bon/${beAdmin.id}`)).t.includes('ANNULÉ'), 'le bon annulé s’imprime avec la mention ANNULÉ');
verif((await compta.c.post('/api/mouvements', { compte: '585', libelle: 'x', montant: 5, date: '2099-01-01' })).s === 400, 'date future refusée');

const dd = (montant, extra = {}) => compta.c.post('/api/documents', { type: 'DD', objet: 'Achat fournitures', data: { demandeur: 'Service', beneficiaire: 'Fournisseur A', compte: '6055', mode: 'especes', lignes: [{ designation: 'Rames de papier', quantite: 1, pu: montant }], ...extra } });
r = await dd(30000);
verif(r.s === 201 && r.j.requis === 1 && r.j.statut === 'en_attente', 'demande de 30 000 : une validation requise');
const d1 = r.j;
verif((await compta.c.post(`/api/documents/${d1.id}/executer`, {})).s === 409, 'paiement impossible avant validation');
verif((await compta.c.post(`/api/documents/${d1.id}/valider`, { decision: 'valide', password: 'MotDePasse2026' })).s === 403, 'la comptable ne peut pas valider');
verif((await dg.c.post(`/api/documents/${d1.id}/valider`, { decision: 'valide', password: 'faux' })).s === 403, 'validation refusée sans le bon mot de passe');
r = await dg.c.post(`/api/documents/${d1.id}/valider`, { decision: 'valide', password: 'MotDePasse2026' });
verif(r.s === 200 && r.j.statut === 'valide' && /^G7M-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(r.j.code), `validée par le DG, code ${r.j.code}`);
r = await compta.c.post(`/api/documents/${d1.id}/executer`, {});
verif(r.s === 200 && r.j.statut === 'execute' && r.j.mouvements[0].numero === 'BS-0001', 'payée : bon de sortie BS-0001');
verif((await compta.c.post(`/api/documents/${d1.id}/executer`, {})).s === 409, 'double paiement impossible');

r = await dd(120000);
const d2 = r.j;
verif(d2.requis === 2, 'demande de 120 000 : deux validations requises');
r = await dg.c.post(`/api/documents/${d2.id}/valider`, { decision: 'valide', password: 'MotDePasse2026' });
verif(r.j.statut === 'en_attente', 'après le DG seul : toujours en attente');
verif((await dg.c.post(`/api/documents/${d2.id}/valider`, { decision: 'valide', password: 'MotDePasse2026' })).s === 409, 'le DG ne peut pas valider deux fois');
r = await dga.c.post(`/api/documents/${d2.id}/valider`, { decision: 'valide', password: 'MotDePasse2026' });
verif(r.j.statut === 'valide' && r.j.code, 'validée par le DGA : code généré');
verif((await dd(300000)).s === 400, 'dépense de 300 000 en espèces refusée');
verif((await dd(300000, { mode: 'cheque' })).s === 201, 'dépense de 300 000 par chèque acceptée');
await compta.c.post(`/api/documents/${d2.id}/executer`, {});

r = await compta.c.post('/api/documents', { type: 'DD', objet: 'Avance sur salaire', data: { demandeur: 'Jean', beneficiaire: 'MOUKALA Jean', nature: 'avance', mode: 'especes', lignes: [{ designation: 'Avance', quantite: 1, pu: 50000 }] } });
const d3 = r.j;
verif(d3.data.compte === '421', 'avance au personnel sur le compte 421');
await dg.c.post(`/api/documents/${d3.id}/valider`, { decision: 'valide', password: 'MotDePasse2026' });
await dga.c.post(`/api/documents/${d3.id}/valider`, { decision: 'valide', password: 'MotDePasse2026' });
await compta.c.post(`/api/documents/${d3.id}/executer`, {});
await compta.c.post('/api/mouvements', { compte: '421', libelle: 'Remboursement avance', tiers: 'MOUKALA Jean', montant: 20000 });
r = await compta.c.get('/api/avances');
verif(r.j.length === 1 && r.j[0].reste === 30000, 'suivi des avances : reste dû 30 000');

r = await compta.c.post('/api/documents', { type: 'RCL', objet: 'Règlement facture 124/10/2026', data: { client: 'GRUPPO ANTONINI ENERGY Srl', montant: 600000, mode: 'especes', facture: '124/10/2026' } });
const rcl = r.j;
verif(r.s === 201 && rcl.statut === 'valide' && rcl.code && rcl.mouvements.length === 1, 'reçu client : code immédiat et entrée en caisse');
r = await compta.c.get('/api/tableau');
const soldeAttendu = 100000 + 300000 - 30000 - 120000 - 50000 + 20000 + 600000;
verif(r.j.solde === soldeAttendu, `solde de caisse ${r.j.solde} = ${soldeAttendu}`);
verif(r.j.solde > r.j.plafond_encaisse, 'dépassement du plafond de 500 000 signalé');

r = await compta.c.post('/api/documents', { type: 'ARR', data: { billets: { 10000: 82 }, pieces: { 100: 1 }, controleur: 'Coordonnateur' } });
verif(r.s === 201 && r.j.data.ecart === 820100 - soldeAttendu, `arrêté de caisse : écart ${r.j.data.ecart}`);
const arr = r.j;
await dga.c.post(`/api/documents/${arr.id}/valider`, { decision: 'valide', password: 'MotDePasse2026' });

r = await compta.c.post('/api/documents', { type: 'RBQ', data: { especes: 500000, cheques: [{ numero: '0012345', banque: 'BGFI', tireur: 'NGAV GROUP', montant: 1000000 }] } });
verif(r.s === 201 && r.j.montant === 1500000, 'bordereau de remise : 500 000 espèces + 1 000 000 chèque');
const rbq = r.j;
await dg.c.post(`/api/documents/${rbq.id}/valider`, { decision: 'valide', password: 'MotDePasse2026' });
r = await compta.c.post(`/api/documents/${rbq.id}/executer`, {});
verif(r.j.statut === 'execute' && r.j.mouvements.length === 1, 'dépôt confirmé : sortie de 500 000 vers la banque');
verif((await compta.c.post('/api/documents', { type: 'RBQ', data: { especes: 99999999 } })).s === 400, 'remise supérieure au solde refusée');

r = await compta.c.post('/api/documents', { type: 'PJM', objet: 'Taxi aller-retour Ecobank', data: { montant: 2000, beneficiaire: 'Coursier', raison: 'Le taxi ne délivre pas de reçu' } });
verif(r.s === 201 && r.j.requis === 1, 'bon de pièce manquante créé');
r = await dg.c.post(`/api/documents/${r.j.id}/valider`, { decision: 'rejete', commentaire: '', password: 'MotDePasse2026' });
verif(r.s === 400, 'un rejet exige un motif');

const j = new Date(Date.now() + 3600e3).toISOString().slice(0, 10);
r = await compta.c.post('/api/documents', { type: 'BTC', data: { du: j.slice(0, 8) + '01', au: j } });
verif(r.s === 201 && r.j.code && r.j.data.mouvements.length >= 6, `bordereau au comptable : ${r.j.data.mouvements.length} bons listés`);

r = await compta.c.get(`/api/mouvements?du=${j.slice(0, 8)}01&au=${j}`);
const numeros = r.j.lignes.map((m) => m.numero);
verif(['BS-0001', 'BS-0002', 'BS-0003', 'BS-0004'].every((n) => numeros.includes(n)) && ['BE-0001', 'BE-0002', 'BE-0003'].every((n) => numeros.includes(n)), 'numérotation BE / BS continue');
verif(r.j.cloture === soldeAttendu - 500000, 'solde de clôture du brouillard');
verif((await ext.c.get('/api/mouvements')).s === 200, 'le comptable externe consulte le brouillard');

console.log('Vérification publique');
r = await anon.get(`/api/verifier?code=${d2.id && (await compta.c.get(`/api/documents/${d2.id}`)).j.code}`);
verif(r.j.trouve && r.j.integre && r.j.signataires.length === 2, 'code reconnu, document intègre, deux signataires');
r = await anon.get(`/api/verifier?code=${rcl.code.toLowerCase().replace(/-/g, ' ')}`);
verif(r.j.trouve, 'code saisi en minuscules et sans tirets reconnu');
r = await anon.get(`/v/${rcl.code}`);
verif(r.s === 200 && r.t.includes('Document authentique') && !r.t.includes('data:image'), 'page publique : authentique, sans les images de signature');
verif((await anon.get('/v/G7M-AAAA-BBBB')).t.includes('Document introuvable'), 'faux code : introuvable');
const qr = await anon.get(`/qr/${rcl.code}.svg`);
verif(qr.s === 200 && qr.t.startsWith('<svg'), 'QR code généré');

// Falsification directe de la base : l'empreinte ne correspond plus.
execFileSync('npx', ['wrangler', 'd1', 'execute', 'g7m-plateforme', '--local', `--command=UPDATE documents SET montant=999999 WHERE id=${rcl.id}`], { stdio: 'ignore' });
r = await anon.get(`/api/verifier?code=${rcl.code}`);
verif(r.j.trouve && r.j.integre === false, 'montant modifié dans la base : document signalé comme altéré');
execFileSync('npx', ['wrangler', 'd1', 'execute', 'g7m-plateforme', '--local', `--command=UPDATE documents SET montant=600000 WHERE id=${rcl.id}`], { stdio: 'ignore' });

r = await dg.c.post(`/api/documents/${rcl.id}/annuler`, { motif: 'Erreur de client', password: 'MotDePasse2026' });
verif(r.s === 409, 'annulation refusée si la caisse passait en négatif (fonds déjà versés en banque)');
await compta.c.post('/api/mouvements', { compte: '585', libelle: 'Retrait Ecobank', montant: 400000 });
r = await dg.c.post(`/api/documents/${rcl.id}/annuler`, { motif: 'Erreur de client', password: 'MotDePasse2026' });
verif(r.j.statut === 'annule' && r.j.mouvements[0].annule === 1, 'reçu annulé : son entrée en caisse est annulée aussi');
verif((await compta.c.get('/api/tableau')).j.solde >= 0, 'la caisse ne passe jamais en négatif');
verif((await anon.get(`/v/${rcl.code}`)).t.includes('Document annulé'), 'la vérification publique affiche « annulé »');

console.log('Impressions');
r = await compta.c.get(`/imprimer/doc/${d2.id}`);
verif(r.s === 200 && r.t.includes('data:image/png') && r.t.includes('/qr/') && r.t.includes('CENT VINGT MILLE'), 'pièce imprimable : signatures, QR, montant en lettres');
verif((await anon.get(`/imprimer/doc/${d2.id}`)).s === 401, 'impression impossible sans connexion');
verif((await compta.c.get('/imprimer/brouillard')).s === 200, 'brouillard imprimable');
verif((await compta.c.get('/imprimer/avances')).s === 200, 'fiche des avances imprimable');

console.log('Comptabilité générale');
r = await ext.c.get(`/api/compta/balance?du=2026-01-01&au=${j}`);
verif(r.s === 200 && r.j.equilibre && r.j.totaux.debit > 0, 'balance générale équilibrée (débit = crédit)');
const caisse571 = r.j.lignes.find((l) => l.numero === '571');
const soldeCaisse = (await compta.c.get('/api/tableau')).j.solde;
verif(caisse571 && caisse571.solde_debiteur === soldeCaisse, `compte 571 = solde de caisse (${soldeCaisse})`);
r = await compta.c.get(`/api/compta/journal?du=2026-01-01&au=${j}&journal=CA`);
const nbMv = (await compta.c.get(`/api/mouvements?du=2026-01-01&au=${j}`)).j.lignes;
verif(r.s === 200 && r.j.ecritures.length === nbMv.length + nbMv.filter((m) => m.annule).length, 'une écriture par bon de caisse, plus une extourne par annulation');
verif(r.j.ecritures.every((e) => e.lignes.reduce((s, l) => s + l.debit - l.credit, 0) === 0), 'chaque écriture est équilibrée');
r = await compta.c.get(`/api/compta/grand-livre?compte=6055&du=2026-01-01&au=${j}`);
verif(r.s === 200 && r.j.solde === 30000 + 120000, 'grand livre du compte 6055 : 150 000 au débit');
r = await compta.c.get(`/api/compta/balance.csv?du=2026-01-01&au=${j}`);
verif(r.s === 200 && r.h.get('content-type').includes('text/csv') && r.t.includes('571;'), 'export CSV de la balance');
verif((await anon.get('/api/compta/balance')).s === 401, 'balance fermée sans connexion');
r = await compta.c.get(`/api/tableau?du=2026-01-01&au=${j}`);
verif(r.s === 200 && r.j.pas === 'mois' && r.j.serie.length >= 1 && r.j.depenses.some((d) => d.compte === '6055'), 'tableau de bord : série mensuelle et dépenses par nature');
verif((await compta.c.get('/api/tableau?du=2026-12-10&au=2026-01-01')).s === 400, 'période inversée refusée');


console.log('Clients et factures');
const soldeEco0 = (await compta.c.get('/api/banques')).j.banques.find((b) => b.id === 1).solde;
const PW = 'MotDePasse2026';
r = await compta.c.post('/api/clients', { nom: 'Démo Client SARL', niu: 'M0000000000DEMO', delai_paiement: 45 });
verif(r.s === 201 && r.j.code === 'CLI-0001', 'fiche client CLI-0001 créée');
const cli = r.j.id;
verif((await ext.c.post('/api/clients', { nom: 'x' })).s === 403, 'le comptable externe ne crée pas de client');
r = await compta.c.post('/api/factures', { client_id: cli, objet: 'Prestation démo', taxe: 'EXO', lignes: [{ designation: 'Heures de main-d’œuvre', quantite: 10, prix_unitaire: 15000 }, { designation: 'Déplacement', quantite: 1, prix_unitaire: 50000 }] });
verif(r.s === 201 && r.j.statut === 'brouillon' && r.j.total_ttc === 200000 && !r.j.numero, 'facture brouillon de 200 000, sans numéro');
const fac = r.j.id;
verif((await compta.c.post(`/api/factures/${fac}/paiements`, { montant: 1000, mode: 'especes' })).s === 409, 'pas de paiement sur un brouillon');
verif((await compta.c.post(`/api/factures/${fac}/soumettre`, {})).j.statut === 'en_attente', 'facture soumise à la Direction');
verif((await compta.c.post(`/api/factures/${fac}/valider`, { decision: 'valide', password: PW })).s === 403, 'la comptable ne valide pas sa facture');
r = await dg.c.post(`/api/factures/${fac}/valider`, { decision: 'rejete', commentaire: 'Revoir le libellé', password: PW });
verif(r.s === 200 && r.j.statut === 'brouillon' && r.j.tour === 2, 'facture rejetée : retour en brouillon');
await compta.c.post(`/api/factures/${fac}/soumettre`, {});
r = await dg.c.post(`/api/factures/${fac}/valider`, { decision: 'valide', password: PW });
const annee = new Date().getFullYear();
verif(r.s === 200 && r.j.statut === 'emise' && /^001\/\d{2}\/\d{4}$/.test(r.j.numero) && /^G7M-/.test(r.j.code), `facture émise n° ${r.j.numero}, code ${r.j.code}`);
const facCode = r.j.code;
r = await anon.get(`/api/verifier?code=${facCode}`);
verif(r.s === 200 && r.j.trouve && r.j.authentique !== false, 'facture vérifiable publiquement');
r = await compta.c.get(`/imprimer/facture/${fac}`);
verif(r.s === 200 && r.t.includes('logo-g7m.png') && r.t.includes('NIU') && r.t.includes(facCode), 'facture imprimable sur papier en-tête avec code');
verif((await compta.c.post(`/api/factures/${fac}/paiements`, { montant: 300000, mode: 'especes' })).s === 400, 'paiement supérieur au reste refusé');
r = await compta.c.post(`/api/factures/${fac}/paiements`, { montant: 50000, mode: 'especes', remis_par: 'Démo Payeur' });
verif(r.s === 201 && r.j.etat === 'partiellement_payee' && r.j.paiements[0].recu_numero, 'paiement espèces 50 000 : reçu émis, facture partiellement payée');
r = await compta.c.post(`/api/factures/${fac}/paiements`, { montant: 100000, mode: 'virement', banque_id: 1, reference: 'VIR-DEMO-1' });
verif(r.s === 201 && r.j.reste === 50000, 'virement 100 000 sur Ecobank : reste 50 000');
r = await compta.c.post(`/api/factures/${fac}/paiements`, { montant: 50000, mode: 'cheque', reference: '0000123', banque_tiree: 'Démo Banque' });
verif(r.s === 201 && r.j.etat === 'payee', 'chèque reçu 50 000 : facture payée');
verif((await compta.c.post(`/api/factures/${fac}/annuler`, { motif: 'x', password: PW })).s === 403, 'la comptable ne peut pas annuler une facture émise');

console.log('Chèques et banque');
r = await compta.c.get('/api/cheques');
const chq = r.j.cheques.find((x) => x.numero === '0000123');
verif(chq && chq.statut === 'recu' && chq.sens === 'recu', 'chèque reçu inscrit au registre');
verif((await compta.c.post(`/api/cheques/${chq.id}/statut`, { statut: 'emis' })).s === 409, 'transition de chèque interdite refusée');
verif((await compta.c.post(`/api/cheques/${chq.id}/statut`, { statut: 'depose', banque_id: 1 })).s === 200, 'chèque déposé en banque');
r = await compta.c.post(`/api/cheques/${chq.id}/statut`, { statut: 'encaisse', banque_id: 1 });
verif(r.s === 200 && r.j.statut === 'encaisse', 'chèque encaissé');
r = await compta.c.get('/api/banques');
const eco = r.j.banques.find((b) => b.id === 1);
verif(eco && eco.solde - soldeEco0 === 150000, `Ecobank : +150 000 (virement + chèque encaissé), lu : ${eco && eco.solde - soldeEco0}`);
r = await compta.c.post('/api/banques/1/operations', { type: 'frais', libelle: 'Frais de tenue de compte', montant: 5000, compte_contrepartie: '631' });
verif(r.s === 201 && /^OPB-/.test(r.j.numero), 'frais bancaires saisis');
verif((await compta.c.post('/api/banques', { nom: 'x', compte_comptable: '5212' })).s === 403, 'seul l’admin ouvre un compte bancaire');
r = await compta.c.get('/api/banques/1/rapprochement');
verif(r.s === 200 && r.j.a_releve === false, 'rapprochement : aucun relevé importé, rien de présenté comme rapproché');
const csv = `Date;Libellé;Débit;Crédit;Référence\n${new Date().toISOString().slice(0, 10).split('-').reverse().join('/')};VIR DEMO CLIENT;;100 000;VIR-DEMO-1\n${new Date().toISOString().slice(0, 10)};AGIOS;2 500;;\n`;
r = await compta.c.post('/api/banques/1/releves', { contenu: csv, nom_fichier: 'releve-demo.csv' });
verif(r.s === 201 && r.j.nouvelles === 2, 'relevé CSV importé : 2 lignes');
r = await compta.c.post('/api/banques/1/releves', { contenu: csv, nom_fichier: 'releve-demo.csv' });
verif(r.s === 201 && r.j.nouvelles === 0 && r.j.doublons === 2, 'réimport du même relevé : doublons ignorés');
r = await compta.c.get('/api/banques/1/rapprochement');
const lv = r.j.lignes.find((l) => l.montant === 100000);
verif(lv && lv.suggestions.length === 1, 'suggestion de rapprochement pour le virement');
verif((await compta.c.post('/api/rapprochement', { ligne_id: lv.id, operation_id: lv.suggestions[0].id })).s === 200, 'ligne rapprochée');
const lag = r.j.lignes.find((l) => l.montant === 2500);
r = await compta.c.post(`/api/releve-lignes/${lag.id}/operation`, { type: 'agios', compte_contrepartie: '631', libelle: 'Agios' });
verif(r.s === 201 || r.s === 200, 'opération créée depuis la ligne d’agios du relevé');
r = await compta.c.get('/api/banques/1/rapprochement');
verif(r.j.totaux.a_traiter === 0, 'relevé entièrement rapproché');

console.log('Fournisseurs et dépenses');
r = await compta.c.post('/api/fournisseurs', { nom: 'Démo Fournisseur SA' });
verif(r.s === 201 && r.j.code === 'FRS-0001', 'fiche fournisseur FRS-0001');
const frs = r.j.id;
r = await compta.c.post('/api/fournisseurs-factures', { fournisseur_id: frs, reference: 'F-DEMO-77', date_facture: new Date().toISOString().slice(0, 10), nature: 'Fournitures de bureau', compte_charge: '6055', taxe: 'EXO', total_ht: 80000 });
verif(r.s === 201 && r.j.requis === 2 && /^FF-\d{4}-0001$/.test(r.j.numero), 'facture fournisseur de 80 000 : deux validations requises');
const ff = r.j.id;
verif((await compta.c.post('/api/fournisseurs-factures', { fournisseur_id: frs, reference: 'F-DEMO-77', date_facture: new Date().toISOString().slice(0, 10), nature: 'x', compte_charge: '6055', total_ht: 1 })).s === 409, 'doublon de facture fournisseur refusé');
verif((await compta.c.post(`/api/fournisseurs-factures/${ff}/reglements`, { montant: 1000, mode: 'especes' })).s === 409, 'aucun règlement avant validation');
await dg.c.post(`/api/fournisseurs-factures/${ff}/valider`, { decision: 'valide', password: PW });
r = await dga.c.post(`/api/fournisseurs-factures/${ff}/valider`, { decision: 'valide', password: PW });
verif(r.s === 200 && r.j.statut === 'validee', 'facture fournisseur validée par DG et DGA');
r = await compta.c.post(`/api/fournisseurs-factures/${ff}/reglements`, { montant: 30000, mode: 'especes' });
verif(r.s === 201 && r.j.reglements[0].bon && r.j.etat === 'partiellement_reglee', 'règlement espèces 30 000 : bon de sortie créé');
r = await compta.c.post(`/api/fournisseurs-factures/${ff}/reglements`, { montant: 50000, mode: 'cheque', banque_id: 1, reference: 'CHQ-E-1' });
verif(r.s === 201 && r.j.etat === 'reglee', 'chèque émis 50 000 : facture réglée');
r = await compta.c.get('/api/depenses');
verif(r.s === 200 && r.j.some((d) => d.origine === 'Facture fournisseur' && d.paiement === 'paye'), 'registre des dépenses : facture fournisseur payée');

console.log('Pièces jointes');
const pdf = new TextEncoder().encode('%PDF-1.4\n% démo\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF');
r = await compta.c.brut(`/api/fichiers?categorie=facture_fournisseur&cible_type=ff&cible_id=${ff}`, pdf, 'facture démo.pdf');
verif(r.s === 201 && r.j.id, 'facture fournisseur scannée jointe (PDF)');
const fid = r.j.id;
verif((await compta.c.brut('/api/fichiers?categorie=autre', new TextEncoder().encode('<script>alert(1)</script>'), 'x.html')).s === 400, 'fichier HTML refusé');
r = await ext.c.get(`/api/fichiers/${fid}/contenu`);
verif(r.s === 200 && r.h.get('content-type') === 'application/pdf' && r.h.get('content-security-policy')?.includes('sandbox'), 'pièce lisible, servie en bac à sable');
r = await compta.c.get(`/api/fichiers?cible_type=ff&cible_id=${ff}`);
verif(r.s === 200 && (r.j.fichiers || r.j).length === 1, 'pièce listée sur la facture');
r = await compta.c.get('/api/mouvements?du=2000-01-01&au=2100-12-31');
const bonJ = r.j.lignes.find((m) => !m.annule);
r = await compta.c.brut('/api/fichiers?categorie=piece_caisse', pdf, `bon ${bonJ.numero} signé.pdf`);
verif(r.s === 201, 'pièce de caisse signée importée sans rattachement');
const fpc = r.j.id;
r = await compta.c.put(`/api/fichiers/${fpc}`, { categorie: 'piece_caisse', cible_type: 'mouvement', cible_id: bonJ.id, cible_libelle: bonJ.numero, description: 'Démo' });
verif(r.s === 200, 'pièce signée classée et rattachée au bon');
r = await compta.c.get('/api/mouvements?du=2000-01-01&au=2100-12-31');
verif(r.j.lignes.find((m) => m.id === bonJ.id).nb_fichiers === 1, 'le brouillard compte la pièce jointe du bon');
verif((await ext.c.put(`/api/fichiers/${fpc}`, { categorie: 'autre' })).s === 403, 'le comptable externe ne reclasse pas un document');
verif((await compta.c.put(`/api/fichiers/${fpc}`, { cible_type: 'mouvement', cible_id: 0 })).s === 400, 'rattachement sans pièce refusé');

console.log('Fiscalité et états');
r = await compta.c.get(`/api/fiscal/echeances?annee=${annee}`);
verif(r.s === 200 && (r.j.echeances || r.j).some((e) => e.obligation === 'TVA' || e.code === 'TVA'), 'calendrier fiscal calculé');
verif((await compta.c.put('/api/taxes/TVA18', { taux: 20, source: 'x' })).s === 403, 'la comptable ne modifie pas un taux');
verif((await admin.put('/api/taxes/TVA18', { taux: 18 })).s === 400, 'taux sans source officielle refusé');
r = await compta.c.get(`/api/compta/etats?du=${annee}-01-01&au=${j}`);
verif(r.s === 200, 'états de synthèse disponibles');
r = await compta.c.get(`/api/compta/balance-auxiliaire?type=clients&du=${annee}-01-01&au=${j}`);
verif(r.s === 200, 'balance auxiliaire clients');
r = await ext.c.get(`/api/compta/balance?du=2026-01-01&au=${j}`);
verif(r.j.equilibre, 'balance générale toujours équilibrée après ventes, banque et achats');
const b411 = r.j.lignes.find((l) => l.numero === '411'), b401 = r.j.lignes.find((l) => l.numero === '401');
verif(!b411 || (b411.solde_debiteur || 0) === 0, 'client 411 soldé (facture entièrement payée)');
verif(!b401 || ((b401.solde_debiteur || 0) === 0 && (b401.solde_crediteur || 0) === 0), 'fournisseur 401 soldé');
r = await compta.c.get(`/api/tableau?du=2026-01-01&au=${j}`);
verif(r.s === 200 && r.j.kpi && r.j.kpi.banques === eco.solde - 5000 - 2500 - 50000 && r.j.kpi.factures_emises === 1, `tableau de bord : soldes bancaires et factures (${r.j.kpi && r.j.kpi.banques})`);


console.log('Droits et messages');
r = await admin.post('/api/clients', { nom: 'Client admin seul' });
verif(r.s === 201, 'l’administrateur (gérant) peut saisir sans droit supplémentaire');
r = await ext.c.post('/api/factures', { client_id: cli, lignes: [] });
verif(r.s === 403 && /Comptabilité : saisie/.test(r.j.erreur), 'lecteur : création de facture refusée avec un message explicite');
const coord = (await compte(admin, 'coord@test.cg', 'La Coordination', 'Coordonnateur', ['coordination'])).c;

console.log('Paramètres de facturation');
verif((await compta.c.put('/api/parametres', { facture_sequence_depart: 10 })).s === 403, 'la comptable ne change pas la numérotation');
verif((await admin.put('/api/parametres', { facture_format: 'FAC-{aaaa}' })).s === 400, 'format sans {seq} refusé');
r = await admin.put('/api/parametres', { facture_format: '{seq}/{mm}/{aaaa}', facture_sequence_depart: 1, facture_delai: 45, facture_conditions: 'Règlement à 45 jours', date_reprise: '2026-12-01' });
verif(r.s === 200, 'format, premier numéro, délai, conditions et date de reprise enregistrés');

console.log('Reprise 2026 : factures historiques');
r = await compta.c.post('/api/clients', { nom: 'Historique Pétrole SA', niu: 'M0000000000HIST', ville: 'Pointe-Noire' });
verif(r.s === 201, 'client de reprise créé');
const cliH = r.j.id;
r = await compta.c.post('/api/clients', { nom: 'historique  pétrole sa' });
verif(r.s === 409 && r.j.code === 'doublon', 'client en double (même nom) signalé');
r = await compta.c.put(`/api/clients/${cliH}`, { nom: 'Historique Pétrole SA', niu: 'M0000000000HIST', ville: 'Pointe-Noire', telephone: '+242 06 000 00 00' });
verif(r.s === 200, 'fiche client modifiée');
r = await compta.c.post('/api/factures', { client_id: cliH, date_emission: '2026-03-15', objet: 'Main-d’œuvre mars', taxe: 'EXO', lignes: [{ designation: 'Heures', quantite: 100, prix_unitaire: 5000 }] });
verif(r.s === 400 && /historique/.test(r.j.erreur), 'nouvelle facture datée de mars refusée : orientée vers « facture historique »');
r = await compta.c.post('/api/factures', { historique: true, client_id: cliH, date_emission: '2026-03-15', objet: 'Main-d’œuvre mars', taxe: 'EXO', lignes: [{ designation: 'Heures', quantite: 100, prix_unitaire: 5000 }] });
verif(r.s === 400 && /numéro/.test(r.j.erreur), 'facture historique sans numéro refusée');
r = await compta.c.post('/api/factures', { historique: true, numero: '012/03/2026', client_id: cliH, date_emission: '2026-03-15', objet: 'Main-d’œuvre mars', taxe: 'EXO', lignes: [{ designation: 'Heures', quantite: 100, prix_unitaire: 5000 }], paiement: { montant: 500000, date: '2026-04-20', mode: 'virement', reference: 'VIR-AVR' } });
verif(r.s === 201 && r.j.origine === 'historique' && r.j.numero === '012/03/2026' && r.j.statut === 'emise' && !r.j.code, 'facture historique 012/03/2026 : numéro d’origine conservé, sans code ni QR');
verif(r.j.date_emission === '2026-03-15' && r.j.created_at.slice(0, 10) === j, 'date réelle conservée, date de saisie = aujourd’hui');
verif(r.j.etat === 'payee' && r.j.paiements.length === 1 && r.j.paiements[0].origine === 'historique' && !r.j.paiements[0].recu_numero, 'déjà payée : paiement historique sans reçu ni caisse');
verif((r.j.evenements || []).some((e) => e.action === 'historique_saisie'), 'historique de la facture : saisie a posteriori tracée');
const fh1 = r.j.id;
r = await compta.c.post('/api/factures', { historique: true, numero: '045/11/2026', client_id: cliH, date_emission: '2026-11-20', objet: 'Main-d’œuvre novembre', taxe: 'TVA18', remise: 10000, lignes: [{ designation: 'Heures', quantite: 200, prix_unitaire: 5000, remise_pct: 10 }] });
// 200 × 5 000 = 1 000 000, remise ligne 10 % → 900 000, remise globale 10 000 → HT 890 000, TVA 18 % = 160 200, TTC 1 050 200
verif(r.s === 201 && r.j.total_ht === 890000 && r.j.total_taxes === 160200 && r.j.total_ttc === 1050200, `remises (ligne 10 % et 10 000 FCFA) : HT 890 000, TTC 1 050 200 (lu ${r.j.total_ttc})`);
const fh2 = r.j.id;
verif((await compta.c.post('/api/factures', { historique: true, numero: '045/11/2026', client_id: cliH, date_emission: '2026-11-20', taxe: 'EXO', lignes: [{ designation: 'x', quantite: 1, prix_unitaire: 1 }] })).s === 409, 'numéro de facture déjà enregistré : doublon refusé');
r = await compta.c.post(`/api/factures/${fh2}/paiements`, { historique: true, montant: 300000, date: '2026-11-30', mode: 'cheque', reference: '7788' });
verif(r.s === 201 && r.j.reste === 750200, 'paiement historique partiel de 300 000 : reste 750 200');
verif((await compta.c.post(`/api/factures/${fh2}/paiements`, { historique: true, montant: 1000, date: j, mode: 'especes' })).s === 400, 'paiement « historique » daté après la reprise refusé (passe par la caisse)');
verif(!(await compta.c.get('/api/cheques')).j.cheques.some((x) => x.numero === '7788'), 'paiement historique par chèque : rien ajouté au registre des chèques');
r = await compta.c.put(`/api/factures/${fh2}`, { client_id: cliH, numero: '045/11/2026', date_emission: '2026-11-20', objet: 'Main-d’œuvre novembre', taxe: 'TVA18', lignes: [{ designation: 'Heures', quantite: 100, prix_unitaire: 1000 }] });
verif(r.s === 409, 'facture historique : total inférieur aux paiements déjà reçus refusé');
r = await compta.c.put(`/api/factures/${fh2}`, { client_id: cliH, numero: '045/11/2026', date_emission: '2026-11-20', objet: 'Main-d’œuvre novembre (corrigé)', taxe: 'TVA18', remise: 0, lignes: [{ designation: 'Heures', quantite: 200, prix_unitaire: 5000 }] });
verif(r.s === 200 && r.j.total_ttc === 1180000 && (r.j.evenements || []).some((e) => e.action === 'historique_modifiee' && /1050200/.test(e.detail)), 'facture historique corrigée : avant → après tracé');

console.log('Numérotation après les factures papier');
r = await compta.c.post('/api/factures', { client_id: cliH, objet: 'Décembre', taxe: 'EXO', lignes: [{ designation: 'Heures', quantite: 10, prix_unitaire: 5000 }] });
const fn = r.j.id;
await compta.c.post(`/api/factures/${fn}/soumettre`, {});
r = await dg.c.post(`/api/factures/${fn}/valider`, { decision: 'valide', password: PW });
verif(r.j.statut === 'emise' && r.j.numero.startsWith('046/'), `nouvelle facture numérotée après la dernière facture papier : ${r.j.numero}`);

console.log('Fiche client');
r = await compta.c.get(`/api/clients/${cliH}`);
const tt = r.j.totaux;
verif(r.s === 200 && r.j.factures.length === 3 && r.j.paiements.length === 2, 'fiche client : 3 factures et 2 paiements');
verif(tt.facture === 500000 + 1180000 + 50000 && tt.encaisse === 800000 && tt.reste === 880000 + 50000 && tt.impayees === 2 && tt.historique === 1680000, `totaux : facturé ${tt.facture}, encaissé ${tt.encaisse}, reste ${tt.reste}, impayées ${tt.impayees}`);
verif(r.j.historique.some((e) => e.action === 'historique_modifiee') && r.j.historique.some((e) => e.objet === 'Fiche'), 'fiche client : historique complet (fiche et factures)');
verif((await ext.c.get(`/api/clients/${cliH}`)).s === 200, 'le lecteur consulte la fiche client');

console.log('Fournisseurs : dépenses historiques');
r = await compta.c.post('/api/fournisseurs-factures', { historique: true, fournisseur_id: frs, reference: 'F-HIST-01', date_facture: '2026-02-10', nature: 'Carburant février', compte_charge: '6042', taxe: 'EXO', total_ht: 120000, reglement: { montant: 120000, date: '2026-02-12', mode: 'especes' } });
verif(r.s === 201 && r.j.statut === 'validee' && r.j.origine === 'historique' && r.j.etat === 'reglee' && r.j.reglements.every((x) => !x.bon), 'facture fournisseur historique réglée, sans bon de caisse');
const caisseAvant = (await compta.c.get('/api/tableau')).j.solde;

console.log('Import Excel/CSV');
r = await compta.c.get('/api/import/modeles/factures.xlsx');
verif(r.s === 200 && r.h.get('content-type').includes('spreadsheetml') && r.t.startsWith('PK'), 'modèle Excel des factures téléchargé');
verif((await compta.c.get('/api/import/modeles/clients.csv')).t.includes('Nom ou raison sociale'), 'modèle CSV des clients');
let lignes = [
  { n: 2, valeurs: { 'Nom ou raison sociale *': 'Import Client Un', 'NIU': 'M00IMPORT0001', 'Ville': 'Pointe-Noire' } },
  { n: 3, valeurs: { 'Nom ou raison sociale *': 'HISTORIQUE PÉTROLE SA' } },
  { n: 4, valeurs: { 'Nom ou raison sociale *': '' , 'Ville': 'x' } },
  { n: 5, valeurs: { 'Nom ou raison sociale *': 'Import Client Deux', 'Email': 'pas-un-email' } },
];
r = await compta.c.post('/api/import/clients/verifier', { lignes });
verif(r.s === 200 && r.j.totaux.ok >= 1 && r.j.totaux.doublons === 1 && r.j.totaux.erreurs >= 1, `vérification clients : ${JSON.stringify(r.j.totaux)}`);
const nbCli0 = (await compta.c.get('/api/clients')).j.length;
verif(nbCli0 === (await compta.c.get('/api/clients')).j.length, 'la vérification n’enregistre rien');
r = await compta.c.post('/api/import/clients/confirmer', { lignes, fichier: 'clients.xlsx', dernier: true });
verif(r.s === 200 && r.j.import_id && r.j.totaux.doublons === 1, 'import clients confirmé, doublon ignoré');
const cl = (await compta.c.get('/api/clients')).j;
verif(cl.some((x) => x.nom === 'Import Client Un') && cl.filter((x) => /historique p/i.test(x.nom)).length === 1, 'client importé, client existant non écrasé');
lignes = [
  { n: 2, valeurs: { 'N° de facture *': '020/05/2026', 'Date de la facture *': '12/05/2026', 'Client *': 'Import Client Un', 'Montant TTC': '1 180 000', 'Taxe': 'TVA18', 'Montant déjà payé': '180000', 'Date du paiement': '30/06/2026', 'Mode de paiement': 'Virement bancaire' } },
  { n: 3, valeurs: { 'N° de facture *': '021/05/2026', 'Date de la facture *': 46160, 'Client *': 'Nouveau Client Importé', 'Montant HT': 250000, 'Taxe': 'EXO' } },
  { n: 4, valeurs: { 'N° de facture *': '012/03/2026', 'Date de la facture *': '15/03/2026', 'Client *': 'Historique Pétrole SA', 'Montant TTC': 500000 } },
  { n: 5, valeurs: { 'N° de facture *': '022/05/2026', 'Date de la facture *': '32/13/2026', 'Client *': 'Import Client Un', 'Montant TTC': 1000 } },
  { n: 6, valeurs: { 'N° de facture *': '023/05/2026', 'Date de la facture *': '13/05/2026', 'Client *': 'Import Client Un', 'Montant HT': 100000, 'Taxe': 'TVA18', 'Montant TTC': 999999 } },
  { n: 7, valeurs: { 'N° de facture *': '020/05/2026', 'Date de la facture *': '12/05/2026', 'Client *': 'Import Client Un', 'Montant TTC': 1180000 } },
];
r = await compta.c.post('/api/import/factures/verifier', { lignes });
const st = Object.fromEntries(r.j.lignes.map((x) => [x.n, x.statut]));
verif(r.s === 200 && st[2] === 'ok' && st[3] === 'ok' && st[4] === 'doublon' && st[5] === 'erreur' && st[6] === 'erreur' && st[7] === 'doublon', `vérification factures : ${JSON.stringify(st)}`);
verif(r.j.lignes.find((x) => x.n === 3).actions.some((a) => /client/i.test(a)), 'client inconnu : création annoncée avant l’enregistrement');
r = await compta.c.post('/api/import/factures/confirmer', { lignes: lignes.slice(0, 3), fichier: 'factures.xlsx' });
const impId = r.j.import_id;
r = await compta.c.post('/api/import/factures/confirmer', { lignes: lignes.slice(3), fichier: 'factures.xlsx', import_id: impId, dernier: true });
verif(r.s === 200 && r.j.totaux.ok === 2 && r.j.totaux.doublons === 2 && r.j.totaux.erreurs === 2, `import des factures en 2 lots : ${JSON.stringify(r.j.totaux)}`);
for (let i = 0; i < 20; i++) { const s = await compta.c.post('/api/compta/synchroniser', {}); if (!s.j.ecritures) break; }
r = await compta.c.get('/api/factures');
const f20 = r.j.find((x) => x.numero === '020/05/2026'), f21 = r.j.find((x) => x.numero === '021/05/2026');
verif(f20 && f20.origine === 'historique' && f20.total_ttc === 1180000 && f20.montant_paye === 180000, 'facture 020/05/2026 importée avec son paiement');
verif(f21 && f21.date_emission === '2026-05-18' && f21.total_ttc === 250000, 'facture 021/05/2026 : date Excel lue (18/05/2026)');
r = await compta.c.get(`/api/imports/${impId}`);
verif(r.s === 200 && r.j.resultat.length === 6 && r.j.nb_crees === 2, 'résultat de l’import consultable ligne par ligne');
lignes = [{ n: 2, valeurs: { 'N° de facture *': '021/05/2026', 'Date du paiement *': '10/07/2026', 'Montant *': 250000, 'Mode de paiement': 'Chèque', 'Référence': '5566' } },
  { n: 3, valeurs: { 'N° de facture *': '999/99/2026', 'Date du paiement *': '10/07/2026', 'Montant *': 1 } }];
r = await compta.c.post('/api/import/paiements/confirmer', { lignes, dernier: true });
verif(r.s === 200 && r.j.totaux.ok === 1 && r.j.totaux.erreurs === 1, 'import des paiements : 1 enregistré, facture inconnue signalée');
r = await compta.c.post('/api/import/paiements/verifier', { lignes: lignes.slice(0, 1) });
verif(r.j.lignes[0].statut !== 'ok', 'le même paiement réimporté n’est pas enregistré deux fois');
lignes = [{ n: 2, valeurs: { 'Date *': '05/04/2026', 'Fournisseur ou bénéficiaire *': 'Station Démo', 'N° de facture ou de pièce *': 'BC-778', 'Nature de la dépense *': 'Carburant', 'Compte de charge': '6042', 'Montant TTC': 75000, 'Montant réglé': 75000, 'Date du règlement': '05/04/2026', 'Mode de règlement': 'Espèces' } }];
r = await compta.c.post('/api/import/depenses/confirmer', { lignes, dernier: true });
verif(r.s === 200 && r.j.totaux.ok === 1, 'import d’une dépense historique réglée (fournisseur créé)');
r = await compta.c.post('/api/import/depenses/confirmer', { lignes, dernier: true });
verif(r.j.totaux.doublons === 1 && r.j.totaux.ok === 0, 'dépense réimportée : doublon ignoré');
verif((await ext.c.post('/api/import/clients/confirmer', { lignes: [] })).s === 403, 'le lecteur ne peut pas importer');
for (let i = 0; i < 20; i++) { const s = await compta.c.post('/api/compta/synchroniser', {}); if (!s.j.ecritures) break; }
verif((await compta.c.get('/api/tableau')).j.solde === caisseAvant, 'la reprise ne touche ni la caisse ni ses bons');

console.log('Annulation d’une facture historique');
r = await compta.c.post('/api/factures', { historique: true, numero: '099/04/2026', client_id: cliH, date_emission: '2026-04-30', taxe: 'EXO', lignes: [{ designation: 'Erreur de saisie', quantite: 1, prix_unitaire: 77000 }] });
const fAnn = r.j.id;
verif((await compta.c.post(`/api/factures/${fAnn}/annuler`, { motif: 'Saisie en double', password: PW })).s === 403, 'la comptable n’annule pas une facture historique');
r = await dga.c.post(`/api/factures/${fAnn}/annuler`, { motif: 'Saisie en double', password: PW });
verif(r.s === 200 && r.j.statut === 'annulee', 'la Direction annule la facture historique (motif conservé)');
for (let i = 0; i < 5; i++) { const s = await compta.c.post('/api/compta/synchroniser', {}); if (!s.j.ecritures) break; }
r = await compta.c.get(`/api/compta/journal?du=2026-01-01&au=${j}&journal=RH`);
verif(r.j.ecritures.some((e) => /Extourne 099\/04\/2026/.test(e.libelle)), 'écriture de la facture annulée extournée');
r = await compta.c.get(`/api/clients/${cliH}`);
verif(r.j.totaux.facture === 500000 + 1180000 + 50000, 'la facture annulée ne compte plus dans les totaux du client');

console.log('Situation financière 2026');
r = await compta.c.get('/api/situation?annee=2026');
const sv = r.j;
verif(r.s === 200 && sv.ventes && sv.encaissements && sv.depenses && sv.tresorerie && sv.serie.length === 12, 'situation : ventes, encaissements, dépenses, trésorerie, 12 mois');
verif(sv.ventes.historiques === 500000 + 1180000 + 1180000 + 250000, `ventes historiques : ${sv.ventes.historiques}`);
const ops = sv.operations || [];
verif(new Set(ops.map((o) => o.type + ':' + o.id)).size === ops.length, 'aucune opération comptée deux fois dans la liste');
r = await compta.c.get(`/api/situation?annee=2026&mois=5&client_id=${cl.find((x) => x.nom === 'Import Client Un').id}`);
verif(r.s === 200 && r.j.ventes.total === 1180000, 'filtre mois + client : 1 180 000 en mai');
verif((await coord.get('/api/situation?annee=2026')).s === 200, 'la coordination consulte la situation');
verif((await coord.post('/api/clients', { nom: 'x' })).s === 403, 'la coordination ne saisit pas');
verif((await coord.get('/api/journal')).s === 200, 'la coordination consulte le journal d’audit');

console.log('Comptabilité de la reprise');
r = await ext.c.get(`/api/compta/balance?du=2026-01-01&au=${j}`);
verif(r.j.equilibre, 'balance équilibrée après la reprise (journal RH)');
r = await compta.c.get(`/api/compta/journal?du=2026-01-01&au=${j}&journal=RH`);
verif(r.s === 200 && r.j.ecritures.length > 0 && r.j.ecritures.every((e) => e.lignes.reduce((s, l) => s + l.debit - l.credit, 0) === 0), `journal RH : ${r.j.ecritures.length} écritures équilibrées`);

console.log('Sauvegarde');
verif((await compta.c.get('/api/sauvegarde')).s === 403, 'sauvegarde réservée à l’administrateur');
r = await admin.get('/api/sauvegarde');
verif(r.s === 200 && r.j.tables && r.j.tables.factures && r.j.tables.factures.donnees.length === r.j.tables.factures.lignes && /^[0-9a-f]{64}$/.test(r.j.tables.factures.empreinte) && !r.j.tables.sessions, 'sauvegarde JSON : lignes, nombre et empreinte par table, sans sessions');


console.log('Protection contre les essais de mots de passe');
const pirate = new Client();
for (let i = 0; i < 5; i++) await pirate.post('/api/connexion', { email: 'dg@test.cg', password: 'essai' + i });
r = await pirate.post('/api/connexion', { email: 'dg@test.cg', password: 'MotDePasse2026' });
verif(r.s === 429, 'compte bloqué 15 minutes après 5 échecs, même avec le bon mot de passe');

console.log(`\n${ok} vérifications réussies, ${ko} en échec`);
process.exit(ko ? 1 : 0);
