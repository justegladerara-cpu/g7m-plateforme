/**
 * Générateur de salariés fictifs (noms congolais) pour les démonstrations et les tests.
 * Aucune donnée réelle : noms combinés au hasard, numéros et adresses e-mail factices (domaine .test).
 */

const NOMS = [
  "MOUKALA", "NGOMA", "MAKAYA", "MBEMBA", "LOEMBA", "BOUKAKA", "MILANDOU", "TCHICAYA", "MASSAMBA", "NKOUNKOU",
  "MABIALA", "OKEMBA", "ONDONGO", "IBARA", "ITOUA", "OBA", "MOUNGALLA", "BAKALA", "SAMBA", "NZAOU",
  "KIMBEMBE", "MOUANDA", "LOUBAKI", "MAVOUNGOU", "PEMBA", "MALONGA", "NDINGA", "ELENGA", "OKOMBI", "GANGA",
  "MPASSI", "MBOUNGOU", "KOUBEMBA", "NGANGA", "BOUANGA", "MAKOSSO", "BATANTOU", "KIBANGOU", "NSONDE", "MAMPOUYA",
  "OYANDZI", "EBALE", "AKOLI", "NGOLO", "MOUYABI", "TATY", "BIYOUDI", "GOMA", "LOUZOLO", "MIENANDI",
  "NKOUKA", "BANZOUZI", "DZON", "OPANGAULT", "MANTSOUNGA", "KOUNKOU", "YOMBI", "MIAMBANZILA", "SITA", "NTSIBA",
];

const PRENOMS_F = [
  "Grâce", "Merveille", "Ornella", "Divine", "Chancelvie", "Prisca", "Nadège", "Estelle", "Christelle", "Clarisse",
  "Bénédicte", "Félicité", "Sylvie", "Mireille", "Sandrine", "Victoire", "Gloria", "Exaucée", "Rosine", "Pétronille",
  "Arlette", "Florence", "Joëlle", "Princilia", "Bénie", "Laure", "Nelly", "Raïssa",
];
const PRENOMS_H = [
  "Patrick", "Christ", "Destin", "Exaucé", "Prince", "Bienvenu", "Dieudonné", "Junior", "Gloire", "Rodrigue",
  "Ghislain", "Arsène", "Brice", "Josué", "Fiacre", "Aimé", "Parfait", "Rufin", "Hermann", "Landry",
  "Darcy", "Juvénal", "Serge", "Fortuné", "Clément", "Davy", "Médard", "Trésor",
];

/** Postes par département : [« masculin|féminin » (ou forme unique), salaire de base minimum, maximum, catégorie]. */
const POSTES: Record<string, [string, number, number, "ouvrier" | "maitrise" | "cadre"][]> = {
  Direction: [["Directeur général adjoint|Directrice générale adjointe", 1800000, 3200000, "cadre"], ["Directeur administratif et financier|Directrice administrative et financière", 1400000, 2400000, "cadre"], ["Assistant de direction|Assistante de direction", 280000, 450000, "maitrise"]],
  Finance: [["Chef comptable", 650000, 1100000, "cadre"], ["Comptable", 300000, 520000, "maitrise"], ["Trésorier|Trésorière", 380000, 600000, "maitrise"], ["Aide-comptable", 160000, 260000, "ouvrier"]],
  "Ressources humaines": [["Responsable RH", 600000, 1000000, "cadre"], ["Chargé de paie|Chargée de paie", 300000, 480000, "maitrise"], ["Assistant RH|Assistante RH", 200000, 320000, "ouvrier"]],
  Ventes: [["Directeur commercial|Directrice commerciale", 900000, 1600000, "cadre"], ["Commercial terrain|Commerciale terrain", 220000, 400000, "maitrise"], ["Caissier|Caissière", 110000, 180000, "ouvrier"], ["Vendeur|Vendeuse", 95000, 160000, "ouvrier"]],
  Production: [["Chef d'atelier", 450000, 750000, "maitrise"], ["Technicien de maintenance|Technicienne de maintenance", 250000, 420000, "maitrise"], ["Opérateur machine|Opératrice machine", 120000, 200000, "ouvrier"], ["Magasinier|Magasinière", 100000, 170000, "ouvrier"]],
  Logistique: [["Responsable logistique", 500000, 850000, "cadre"], ["Chauffeur|Chauffeuse", 110000, 190000, "ouvrier"], ["Agent de sécurité|Agente de sécurité", 90000, 140000, "ouvrier"], ["Coursier|Coursière", 80000, 120000, "ouvrier"]],
  Informatique: [["Responsable informatique", 700000, 1300000, "cadre"], ["Développeur|Développeuse", 380000, 750000, "maitrise"], ["Technicien support|Technicienne support", 180000, 320000, "ouvrier"]],
};

const BANQUES = ["BGFI Bank", "LCB Bank", "Ecobank", "UBA", "Société Générale Congo", "BSCA Bank", "CDCO"];
const QUARTIERS = ["Poto-Poto", "Bacongo", "Moungali", "Ouenzé", "Talangaï", "Makélékélé", "Mfilou", "Djiri", "Tié-Tié", "Loandjili", "Mpita", "Mvoumvou"];

export interface Rng { (): number }
/** Générateur pseudo-aléatoire reproductible (mulberry32). */
export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T,>(r: Rng, a: readonly T[]) => a[Math.floor(r() * a.length)];
const between = (r: Rng, min: number, max: number) => min + Math.floor(r() * (max - min + 1));
const pad = (n: number) => String(n).padStart(2, "0");
const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const slug = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]+/g, "");

export interface SalarieFictif {
  nom: string; prenom: string; sexe: "M" | "F"; date_naissance: string; telephone: string; email: string; adresse: string;
  poste: string; departement: string; personnel: "national" | "non_national"; type_contrat: "CDI" | "CDD" | "STAGE";
  date_embauche: string; situation: "celibataire" | "marie"; enfants: number;
  salaire_base: number; sursalaire: number; prime_rentabilite: number; prime_diplome: number; prime_logement: number;
  indem_transport: number; indem_representation: number; banque: string; numero_cnss: string; dernier_conge: string | null;
  categorie: "ouvrier" | "maitrise" | "cadre" | "stagiaire"; date_fin_contrat: string | null;
}

/**
 * Génère `n` salariés fictifs variés. `exclus` : noms complets déjà présents (« NOM Prénom ») à ne pas répéter.
 * Les salaires respectent le SMIG fourni et sont arrondis au millier.
 */
export function genererSalaries(n: number, opts: { ref?: Date; smig?: number; rng?: Rng; exclus?: Set<string> } = {}): SalarieFictif[] {
  const r = opts.rng || Math.random;
  const ref = opts.ref || new Date();
  const smig = opts.smig ?? 70400;
  const vus = new Set(opts.exclus || []);
  const out: SalarieFictif[] = [];
  const depts = Object.keys(POSTES);
  for (let i = 0; i < n; i++) {
    const sexe: "M" | "F" = r() < 0.5 ? "F" : "M";
    let nom = "", prenom = "";
    for (let k = 0; k < 50; k++) {
      nom = pick(r, NOMS);
      prenom = pick(r, sexe === "F" ? PRENOMS_F : PRENOMS_H);
      if (!vus.has(`${nom} ${prenom}`)) break;
    }
    vus.add(`${nom} ${prenom}`);

    // Un stagiaire environ une fois sur dix ; sinon un poste au hasard.
    const stagiaire = r() < 0.1;
    const departement = pick(r, depts);
    const [poste0, min, max, cat] = pick(r, POSTES[departement]);
    const [masc, fem] = poste0.split("|");
    const poste = stagiaire ? `Stagiaire ${departement === "Ressources humaines" ? "RH" : departement.toLowerCase()}` : sexe === "F" ? fem || masc : masc;
    const base = stagiaire ? between(r, 60, 120) * 1000 : Math.max(Math.ceil(smig / 1000) * 1000, Math.round(between(r, min, max) / 1000) * 1000);

    const age = stagiaire ? between(r, 20, 26) : between(r, 23, 58);
    const naissance = new Date(ref.getFullYear() - age, between(r, 0, 11), between(r, 1, 28));
    const ancienneteMax = Math.max(0, Math.min(age - 20, 30));
    const ans = stagiaire ? 0 : Math.min(ancienneteMax, Math.floor(r() ** 1.6 * (ancienneteMax + 1)));
    const embauche = stagiaire
      ? new Date(ref.getFullYear(), ref.getMonth() - between(r, 0, 4), 1)
      : new Date(ref.getFullYear() - ans, between(r, 0, 11), between(r, 1, 28));
    if (embauche > ref) embauche.setFullYear(embauche.getFullYear() - 1);

    const type: SalarieFictif["type_contrat"] = stagiaire ? "STAGE" : ans <= 3 && r() < 0.45 ? "CDD" : "CDI";
    let finContrat: string | null = null;
    if (type === "STAGE") finContrat = isoDate(new Date(embauche.getFullYear(), embauche.getMonth() + 6, 0));
    if (type === "CDD") finContrat = isoDate(new Date(ref.getFullYear(), ref.getMonth() + between(r, 0, 10), between(r, 5, 28)));

    const marie = !stagiaire && age > 26 && r() < 0.6;
    const enfants = stagiaire ? 0 : marie ? between(r, 0, 5) : r() < 0.3 ? between(r, 1, 2) : 0;
    const cadre = cat === "cadre" && !stagiaire;
    const expatrie = cadre && r() < 0.15;
    const dernier = !stagiaire && ans >= 1 ? new Date(ref.getFullYear(), ref.getMonth() - between(r, 1, 11), between(r, 1, 28)) : null;

    out.push({
      nom, prenom, sexe, date_naissance: isoDate(naissance),
      telephone: `+242 0${pick(r, [4, 5, 6])} ${between(r, 100, 999)} ${pad(between(r, 0, 99))} ${pad(between(r, 0, 99))}`,
      email: `${slug(prenom)}.${slug(nom)}@exemple.test`,
      adresse: `${between(r, 1, 250)}, rue ${pick(r, NOMS).charAt(0) + pick(r, NOMS).slice(1).toLowerCase()}, ${pick(r, QUARTIERS)}`,
      poste, departement, personnel: expatrie ? "non_national" : "national", type_contrat: type,
      date_embauche: isoDate(embauche), situation: marie ? "marie" : "celibataire", enfants,
      salaire_base: base,
      sursalaire: !stagiaire && r() < 0.25 ? Math.round(base * 0.1 / 1000) * 1000 : 0,
      prime_rentabilite: !stagiaire && r() < 0.3 ? between(r, 1, 6) * 10000 : 0,
      prime_diplome: !stagiaire && cat !== "ouvrier" && r() < 0.3 ? between(r, 1, 4) * 10000 : 0,
      prime_logement: cadre ? Math.round(base * 0.15 / 5000) * 5000 : 0,
      indem_transport: stagiaire ? 15000 : between(r, 3, 10) * 5000,
      indem_representation: cadre ? between(r, 2, 10) * 10000 : 0,
      banque: stagiaire ? "" : pick(r, BANQUES),
      numero_cnss: stagiaire ? "" : `CN${between(r, 100000, 999999)}`,
      dernier_conge: dernier && dernier > embauche ? isoDate(dernier) : null,
      categorie: stagiaire ? "stagiaire" : cat,
      date_fin_contrat: finContrat,
    });
  }
  return out;
}
