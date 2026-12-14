// Crée une entreprise de démonstration (données fictives) via l'API.
// Usage : node scripts/demo.mjs [http://localhost:3000]
const BASE = process.argv[2] || "http://localhost:3000";
const EMAIL = "demo@elitepaie.test";
const PASSWORD = "Demo-Elite#2026";
let cookie = "";
async function call(path, body, method) {
  const r = await fetch(BASE + path, {
    method: method || (body ? "POST" : "GET"),
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const sc = r.headers.get("set-cookie");
  if (sc) cookie = sc.split(";")[0];
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${path} → ${r.status} ${d.error || ""}`);
  return d;
}

/** Fin du dernier congé annuel (fictive) : entre 3 et 10 mois avant aujourd'hui, jamais avant l'embauche. */
function dernierConge(embauche, i) {
  const t = new Date();
  const d = new Date(t.getFullYear(), t.getMonth() - (3 + (i * 3) % 8), 10 + i);
  const s = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return embauche && embauche < s ? s : null;
}

try {
  await call("/api/auth/register", { name: "Compte Démo", email: EMAIL, password: PASSWORD, raisonSociale: "Société Démo Congo SA", cgu: true });
} catch {
  await call("/api/auth/login", { email: EMAIL, password: PASSWORD });
  const me = await call("/api/me");
  const existing = (await call("/api/employees")).employees;
  if (existing.length) {
    // Mise à niveau : date de dernier congé fictive pour les soldes de congés.
    for (const [i, e] of existing.entries())
      if (!e.dernier_conge && dernierConge(e.date_embauche, i)) await call("/api/leaves", { employee_id: e.id, dernier_conge: dernierConge(e.date_embauche, i), conges_report: 0 }, "PATCH");
    console.log("Démo déjà présente.");
    console.log(`Connexion : ${EMAIL} / ${PASSWORD}`);
    process.exit(0);
  }
  void me;
}
await call("/api/company", { section: "identity", data: { raison_sociale: "Société Démo Congo SA", rccm: "CG-PNR-01-2019-B12-00345", niu: "M2019000012345X", adresse: "12, avenue Charles de Gaulle", ville: "Pointe-Noire", telephone: "+242 06 000 00 00", email: "rh@demo-congo.test", convention: "Commerce" } }, "PUT");
await call("/api/company", { section: "mention", data: "Bulletin établi conformément au Code du travail de la République du Congo. Document de démonstration." }, "PUT");

const E = [
  ["MAKAYA", "Grâce", "Directrice administrative", "Direction", "2014-03-01", "marie", 3, 1450000, 150000, "national", "CDI", 100000, 50000],
  ["NGOMA", "Patrick", "Chef comptable", "Finance", "2018-06-15", "marie", 2, 780000, 60000, "national", "CDI", 50000, 30000],
  ["MBEMBA", "Sandra", "Comptable", "Finance", "2021-09-01", "celibataire", 1, 420000, 30000, "national", "CDI", 0, 25000],
  ["LOEMBA", "Christian", "Commercial", "Ventes", "2022-01-10", "marie", 0, 350000, 0, "national", "CDI", 0, 25000],
  ["BOUKAKA", "Mireille", "Assistante RH", "Ressources humaines", "2023-04-03", "celibataire", 0, 280000, 0, "national", "CDD", 0, 20000],
  ["DUPONT", "Marc", "Ingénieur maintenance", "Production", "2020-02-01", "marie", 2, 2200000, 300000, "non_national", "CDI", 0, 100000],
  ["MILANDOU", "Rodrigue", "Technicien", "Production", "2016-11-20", "marie", 4, 310000, 0, "national", "CDI", 0, 20000],
  ["TCHICAYA", "Bénédicte", "Stagiaire marketing", "Ventes", "2026-09-01", "celibataire", 0, 120000, 0, "national", "STAGE", 0, 15000],
];
const ids = [];
for (const [nom, prenom, poste, departement, date_embauche, situation, enfants, salaire_base, prime_logement, personnel, type_contrat, indem_representation, indem_transport] of E) {
  const r = await call("/api/employees", { nom, prenom, poste, departement, date_embauche, situation, enfants, salaire_base, prime_logement, personnel, type_contrat, indem_representation, indem_transport, banque: ["BGFI Bank", "LCB Bank", "Ecobank", "UBA"][ids.length % 4], numero_cnss: `CN${100200 + ids.length}`, dernier_conge: dernierConge(date_embauche, ids.length) });
  ids.push(r.id);
}
const now = new Date();
for (let k = 3; k >= 1; k--) {
  const d = new Date(now.getFullYear(), now.getMonth() - k, 1);
  const annee = d.getFullYear(), mois = d.getMonth() + 1;
  await call("/api/payroll", { action: "save", employeeId: ids[3], annee, mois, inputs: { joursPresents: 26, hs10: 0, hs25: 6, hs50: 0, hs100: 2, heuresDeduites: 0, acompte: 50000, avance: 0, pharmacie: 0, primeExceptionnelle: k === 1 ? 75000 : 0, bonCaisse: 0 } });
  await call("/api/payroll", { action: "generateAll", annee, mois });
  if (k > 1) {
    const dep = new Date(annee, mois, 12);
    const date_depot = `${dep.getFullYear()}-${String(dep.getMonth() + 1).padStart(2, "0")}-12`;
    await call("/api/declarations", { type: "CNSS", annee, mois, statut: "depose", montant: 0, date_depot, reference: `QT-${annee}-${mois}` }, "PUT");
  }
}
const iso = (dd) => dd.toISOString().slice(0, 10);
const plus = (n) => iso(new Date(Date.now() + n * 86400000));
await call("/api/contracts", { employee_id: ids[0], type: "CDI", nature: "initial", categorie: "cadre", date_debut: "2014-03-01" });
await call("/api/contracts", { employee_id: ids[4], type: "CDD", nature: "renouvellement", categorie: "ouvrier", date_debut: "2025-04-03", date_fin: plus(21) });
await call("/api/contracts", { employee_id: ids[7], type: "STAGE", nature: "initial", categorie: "stagiaire", date_debut: "2026-09-01", date_fin: plus(5) });
await call("/api/contracts", { employee_id: ids[5], type: "CDI", nature: "avenant", categorie: "cadre", date_debut: "2024-01-01", notes: "Revalorisation salariale" });
const l1 = await call("/api/leaves", { employee_id: ids[2], type: "annuel", date_debut: plus(3), date_fin: plus(12), notes: "Congés de fin d'année" });
await call("/api/leaves", { id: l1.id, statut: "valide" }, "PUT");
await call("/api/leaves", { employee_id: ids[6], type: "maladie", date_debut: plus(-10), date_fin: plus(-6), notes: "Certificat médical fourni" });
console.log("Démo créée.");
console.log(`Connexion : ${EMAIL} / ${PASSWORD}`);
