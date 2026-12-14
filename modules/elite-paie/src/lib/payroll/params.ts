/**
 * Paramètres de paie Congo-Brazzaville (valeurs par défaut).
 * Sources : manuel de la plateforme de référence (juillet 2026) et moteur Elite Paie existant.
 * Tous les taux sont modifiables par entreprise dans « Mon entreprise › Paramètres de paie ».
 * Ces valeurs ne constituent pas une garantie de conformité légale : à vérifier par l'utilisateur.
 */
export type Tranche = [limite: number, taux: number];

export interface PayrollParams {
  smig: number;
  joursMois: number;
  heuresMois: number;
  cnssSal: number;
  plafondCnss: number;
  cnssPension: number;
  pf: number;
  at: number;
  plafondPF: number;
  tus: number;
  abattement: number;
  camuSolidarite: number;
  seuilCamu: number;
  tol: number;
  forfaitIts: number;
  tranches: Tranche[];
  partsMax: number;
  majHs10: number;
  majHs25: number;
  majHs50: number;
  majHs100: number;
  /** Régime de TUS déclaré (voir TUS_REGIMES). */
  tusRegime: string;
  /** Cotisations à la caisse CAMU (distinctes de la contribution de solidarité) : 1 = activées. */
  camuCaisse: number;
  camuCaisseSal: number;
  camuCaissePat: number;
}

export const DEFAULT_PARAMS: PayrollParams = {
  smig: 70400,
  joursMois: 26,
  heuresMois: 173.33,
  cnssSal: 0.04,
  plafondCnss: 1200000,
  cnssPension: 0.08,
  pf: 0.1003,
  at: 0.0225,
  plafondPF: 600000,
  tus: 0.075,
  abattement: 0.2,
  camuSolidarite: 0.005,
  seuilCamu: 500000,
  tol: 1000,
  forfaitIts: 1200,
  // Barème annuel par part : [limite haute de la tranche, taux]. La 1re tranche (0 → 615 000) supporte le forfait.
  tranches: [
    [615000, 0],
    [1500000, 0.1],
    [3500000, 0.15],
    [5000000, 0.2],
    [Number.MAX_SAFE_INTEGER, 0.3],
  ],
  partsMax: 6.5,
  majHs10: 0.1,
  majHs25: 0.25,
  majHs50: 0.5,
  majHs100: 1,
  tusRegime: "droit_commun",
  camuCaisse: 0,
  camuCaisseSal: 0.0227,
  camuCaissePat: 0.0455,
};

export function mergeParams(over?: Partial<PayrollParams> | null): PayrollParams {
  const p = { ...DEFAULT_PARAMS, ...(over || {}) } as PayrollParams;
  if (!Array.isArray(p.tranches) || p.tranches.length < 2) p.tranches = DEFAULT_PARAMS.tranches;
  return p;
}

export const pct = (t: number) =>
  `${(Math.round(t * 10000) / 100).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} %`;

export type RubriqueBase = "brut" | "plafond_cnss" | "plafond_pf" | "salaire_base" | "net_imposable";

export interface RubriquePerso {
  id: string;
  nom: string;
  sens: "retenue" | "patronale";
  mode: "pct" | "fixe";
  valeur: number; // pourcentage (ex 2.27) ou montant FCFA
  base: RubriqueBase;
  actif: boolean;
}

export const BASE_LABELS: Record<RubriqueBase, string> = {
  brut: "Brut total",
  plafond_cnss: "Brut plafonné CNSS",
  plafond_pf: "Brut plafonné PF/AT",
  salaire_base: "Salaire de base",
  net_imposable: "Brut – CNSS salariale",
};

export { CONVENTIONS } from "../conventions";
import { baremePrimeConvention } from "../conventions";

/** Barème d'ancienneté : paliers [années minimum, taux %]. Défaut : celui de la convention (Commerce si aucune). */
export function defaultBaremeAnciennete(convention?: string | null): [number, number][] {
  return baremePrimeConvention(convention).paliers.map((p) => [p[0], p[1]] as [number, number]);
}

export function tauxAnciennete(annees: number, bareme: [number, number][]): number {
  let t = 0;
  for (const [min, taux] of [...bareme].sort((a, b) => a[0] - b[0])) if (annees >= min) t = taux;
  return t;
}

export function anneesService(dateEmbauche: string | null | undefined, ref: Date): number {
  if (!dateEmbauche) return 0;
  const d = new Date(dateEmbauche);
  if (isNaN(+d)) return 0;
  let y = ref.getFullYear() - d.getFullYear();
  if (ref.getMonth() < d.getMonth() || (ref.getMonth() === d.getMonth() && ref.getDate() < d.getDate())) y--;
  return Math.max(0, y);
}
