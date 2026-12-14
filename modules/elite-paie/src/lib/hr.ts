/** Règles RH : jours ouvrables, congés, périodes d'essai, alertes. Pur (client + serveur). */

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const toISO = iso;

export function parseISO(s: string): Date {
  const [y, m, d] = s.slice(0, 10).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function paques(y: number): Date {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, month - 1, day);
}

/** Jours fériés usuels en République du Congo (liste indicative, à vérifier chaque année). */
export function joursFeries(y: number): Map<string, string> {
  const m = new Map<string, string>();
  const add = (d: Date, n: string) => m.set(iso(d), n);
  add(new Date(y, 0, 1), "Jour de l'an");
  add(new Date(y, 4, 1), "Fête du travail");
  add(new Date(y, 5, 10), "Fête de la réconciliation");
  add(new Date(y, 7, 15), "Fête nationale");
  add(new Date(y, 10, 1), "Toussaint");
  add(new Date(y, 10, 28), "Proclamation de la République");
  add(new Date(y, 11, 25), "Noël");
  const p = paques(y);
  const plus = (n: number) => new Date(p.getFullYear(), p.getMonth(), p.getDate() + n);
  add(plus(1), "Lundi de Pâques");
  add(plus(39), "Ascension");
  add(plus(50), "Lundi de Pentecôte");
  return m;
}

/** Jours ouvrables (lundi → samedi, hors jours fériés) entre deux dates incluses. */
export function joursOuvrables(debut: string, fin: string): number {
  const a = parseISO(debut), b = parseISO(fin);
  if (b < a) return 0;
  let n = 0;
  const cache = new Map<number, Map<string, string>>();
  for (let d = new Date(a); d <= b; d.setDate(d.getDate() + 1)) {
    if (d.getDay() === 0) continue;
    const y = d.getFullYear();
    if (!cache.has(y)) cache.set(y, joursFeries(y));
    if (cache.get(y)!.has(iso(d))) continue;
    n++;
  }
  return n;
}

/** Partie d'une période comprise dans un mois donné (mois 1-12). */
export function intersectionMois(debut: string, fin: string, annee: number, mois: number): [string, string] | null {
  const m0 = iso(new Date(annee, mois - 1, 1));
  const m1 = iso(new Date(annee, mois, 0));
  const a = debut > m0 ? debut : m0;
  const b = fin < m1 ? fin : m1;
  return a <= b ? [a, b] : null;
}

export const LEAVE_TYPES = {
  annuel: "Congé annuel",
  maladie: "Maladie",
  maternite: "Maternité",
  sans_solde: "Sans solde",
} as const;
export type LeaveType = keyof typeof LEAVE_TYPES;

/** Jours à retirer des jours présents pour un congé validé, dans un mois donné. */
export function joursARetirer(type: LeaveType, debut: string, fin: string, annee: number, mois: number): number {
  const it = intersectionMois(debut, fin, annee, mois);
  if (!it) return 0;
  const j = joursOuvrables(it[0], it[1]);
  if (type === "sans_solde") return j;
  if (type === "maternite") return Math.round(j / 2);
  return 0;
}

/** Mois entiers écoulés entre deux dates. */
export function moisEntiers(a: Date, b: Date): number {
  if (b < a) return 0;
  let m = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  if (b.getDate() < a.getDate()) m--;
  return Math.max(0, m);
}

export const PRESCRIPTION_CONGES_MOIS = 36;

/**
 * Droits à congé annuel acquis à une date.
 * Droit annuel : 26 jours ouvrables + jours d'ancienneté du barème. Les jours s'acquièrent
 * chaque mois depuis le dernier congé (ou l'embauche), sur 3 ans au plus (prescription).
 */
export function droitsConges(opts: {
  dateEmbauche: string | null;
  dernierConge?: string | null;
  ref: Date;
  majoration?: [number, number][];
  joursAn?: number;
}) {
  const { ref } = opts;
  const joursAn = opts.joursAn ?? 26;
  const depuisBrut = opts.dernierConge || opts.dateEmbauche;
  const limite = new Date(ref.getFullYear(), ref.getMonth() - PRESCRIPTION_CONGES_MOIS, ref.getDate());
  let depuis = depuisBrut ? parseISO(depuisBrut) : new Date(ref.getFullYear(), 0, 1);
  const prescrit = depuis < limite;
  if (prescrit) depuis = limite;
  const ans = opts.dateEmbauche ? moisEntiers(parseISO(opts.dateEmbauche), ref) / 12 : 0;
  let bonus = 0;
  for (const [min, j] of [...(opts.majoration || [])].sort((a, b) => a[0] - b[0])) if (Math.floor(ans) >= min) bonus = j;
  const droitAnnuel = joursAn + bonus;
  const mois = moisEntiers(depuis, ref);
  return {
    depuis: iso(depuis),
    prescrit,
    mois,
    droitAnnuel,
    bonus,
    acquis: Math.round(((mois * droitAnnuel) / 12) * 100) / 100,
  };
}

export const CONTRACT_TYPES = { CDI: "CDI", CDD: "CDD", STAGE: "Stage" } as const;
export const CONTRACT_NATURES = { initial: "Initial", avenant: "Avenant", renouvellement: "Renouvellement", rupture: "Rupture" } as const;
export const CONTRACT_CATEGORIES = {
  ouvrier: "Catégories 1 à 4 : ouvriers et employés",
  maitrise: "Catégories 5 à 7 : agents de maîtrise",
  cadre: "Catégorie 8 et plus : cadres",
  stagiaire: "Stagiaire",
} as const;
export type ContractCategorie = keyof typeof CONTRACT_CATEGORIES;

/** Durée de l'essai en mois selon la catégorie (convention du Commerce par défaut). */
export const MOIS_ESSAI: Record<ContractCategorie, number> = { ouvrier: 1, maitrise: 2, cadre: 3, stagiaire: 1 };

const addMonths = (d: Date, m: number) => new Date(d.getFullYear(), d.getMonth() + m, d.getDate() - 1);

/**
 * Fin de la période d'essai.
 * - Durée selon la catégorie ; doublée si l'essai est renouvelé, 6 mois au plus renouvellement compris.
 * - CDD : 15 jours au plus si le contrat dure 6 mois ou moins, 1 mois au plus sinon.
 */
export function finPeriodeEssai(
  debut: string,
  categorie: ContractCategorie,
  opts: { type?: string; dateFin?: string | null; renouvele?: boolean } = {},
): string {
  const d = parseISO(debut);
  const mois = Math.min(6, (MOIS_ESSAI[categorie] ?? 1) * (opts.renouvele ? 2 : 1));
  let fin = addMonths(d, mois);
  if (opts.type === "CDD" && opts.dateFin) {
    const court = parseISO(opts.dateFin) <= addMonths(d, 6);
    const max = court ? new Date(d.getFullYear(), d.getMonth(), d.getDate() + 14) : addMonths(d, 1);
    if (max < fin) fin = max;
  }
  return iso(fin);
}

export function descriptionEssai(categorie: ContractCategorie, type: string, renouvele: boolean): string {
  const m = Math.min(6, (MOIS_ESSAI[categorie] ?? 1) * (renouvele ? 2 : 1));
  const base = `${m} mois${renouvele ? " (renouvelé)" : ", renouvelable une fois"}`;
  return type === "CDD" ? `${base}, limité pour un CDD à 15 jours (contrat de 6 mois ou moins) ou 1 mois` : base;
}

export function joursRestants(date: string | null | undefined, ref = new Date()): number | null {
  if (!date) return null;
  const a = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());
  return Math.round((+parseISO(date) - +a) / 86400000);
}

export type Alerte = "ok" | "attention" | "proche" | "urgent" | "expire";

/** Badges contrats CDD : J-30 orange, J-7 rouge. */
export function alerteContrat(dateFin: string | null, ref = new Date()): Alerte {
  const j = joursRestants(dateFin, ref);
  if (j === null) return "ok";
  if (j < 0) return "expire";
  if (j <= 7) return "urgent";
  if (j <= 30) return "proche";
  return "ok";
}

/** Badges documents : > 60 j vert, ≤ 60 orange, ≤ 30 orange renforcé, ≤ 7 ou expiré rouge. */
export function alerteDocument(dateExp: string | null, ref = new Date()): Alerte {
  const j = joursRestants(dateExp, ref);
  if (j === null) return "ok";
  if (j < 0) return "expire";
  if (j <= 7) return "urgent";
  if (j <= 30) return "proche";
  if (j <= 60) return "attention";
  return "ok";
}

export function statutContrat(c: { statut: string; date_fin: string | null }, ref = new Date()): string {
  if (c.statut === "resilie") return "resilie";
  if (c.date_fin && joursRestants(c.date_fin, ref)! < 0) return "termine";
  return "actif";
}

export const DOC_TYPES = {
  cni: "Pièce d'identité (CNI)",
  passeport: "Passeport",
  permis_travail: "Permis de travail",
  visa: "Visa",
  certificat_mariage: "Certificat de mariage",
  certificat_naissance: "Certificat de naissance",
  contrat_signe: "Contrat signé",
  avenant: "Avenant",
  autre: "Autre",
} as const;

/** Échéance de dépôt d'une déclaration mensuelle (CNSS, solidarité) : le 15 du mois suivant. */
export const echeanceDeclaration = (annee: number, mois: number) => iso(new Date(annee, mois, 15));

export const MOIS = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre",
];
