/**
 * Conventions collectives du Congo-Brazzaville : barèmes de prime d'ancienneté et de
 * jours de congé supplémentaires liés à l'ancienneté.
 * Valeurs par défaut indicatives, à vérifier avec le texte de la convention applicable.
 * Chaque entreprise peut remplacer ces barèmes par le sien (Mon entreprise › Paramètres de paie).
 */
export type Palier = [ans: number, valeur: number];

/** Paliers de x en x : `taux0` % à `debut` ans, puis `pas` % par an, jusqu'à `max` % (ou `jusqua` ans). */
function progression(debut: number, taux0: number, pas: number, max: number, jusqua = 50): Palier[] {
  const out: Palier[] = [];
  for (let a = debut; a <= jusqua; a++) {
    const t = Math.min(max, taux0 + pas * (a - debut));
    if (out.length && out[out.length - 1][1] === t) break;
    out.push([a, t]);
  }
  return out;
}

export interface BaremePrime { id: string; nom: string; regle: string; paliers: Palier[] }
export interface BaremeConges { id: string; nom: string; paliers: Palier[] }

export const BAREMES_PRIME: BaremePrime[] = [
  { id: "commerce", nom: "Commerce (2011, art. 41)", regle: "2 % à 2 ans, +1 % par an jusqu'à 25 %, puis 30 % dès 30 ans", paliers: [...progression(2, 2, 1, 25), [30, 30]] },
  { id: "petrolier", nom: "Services pétroliers 1997 (art. 51), NTIC (art. 64), transports aériens (art. 48)", regle: "2 % à 2 ans, +1 % par an, 25 % au plus", paliers: progression(2, 2, 1, 25) },
  { id: "hydrocarbures", nom: "Recherche et production d'hydrocarbures (2009, art. 61)", regle: "2 % à 2 ans, +1 % par an, 32 % au plus", paliers: progression(2, 2, 1, 32) },
  { id: "hotellerie", nom: "Hôtellerie et assimilés (2010, art. 55)", regle: "5 % à 2 ans, +1 % par an, 30 % au plus", paliers: progression(2, 5, 1, 30) },
  { id: "industrie", nom: "Industrie et métallurgie (2010, art. 40)", regle: "3 % à 3 ans, +1 % par an, 25 % au plus", paliers: progression(3, 3, 1, 25) },
  { id: "banques", nom: "Banques et assurances (2011, art. 50)", regle: "7 % à 2 ans, +1 % par an jusqu'à 15 ans, puis +2 % par an, 40 % au plus", paliers: [...progression(2, 7, 1, 20, 15), ...progression(16, 22, 2, 40)] },
  { id: "btp", nom: "Bâtiment et travaux publics (art. 51)", regle: "2 % à 2 ans, +1 % par an, 28 % au plus", paliers: progression(2, 2, 1, 28) },
  { id: "peche", nom: "Pêche maritime industrielle (marins)", regle: "3 % à 3 ans, +1 % par an, 15 % au plus", paliers: progression(3, 3, 1, 15) },
  { id: "forestieres", nom: "Entreprises forestières (2014, art. 76)", regle: "3 % à 3 ans, +1 % par an, sans plafond", paliers: progression(3, 3, 1, 1e9, 50) },
];

const cg = (...p: Palier[]) => p;
export const BAREMES_CONGES: BaremeConges[] = [
  { id: "commerce", nom: "Commerce (art. 35)", paliers: cg([3, 3], [5, 5], [10, 6], [15, 8], [20, 9], [25, 10], [30, 15]) },
  { id: "hydrocarbures", nom: "Hydrocarbures (art. 51)", paliers: cg([5, 2], [10, 4], [15, 9], [20, 11], [25, 13], [30, 15], [35, 17]) },
  { id: "petrolier", nom: "Services pétroliers 1997 (art. 41)", paliers: cg([5, 3], [10, 5], [15, 7], [20, 8], [25, 9]) },
  { id: "banques", nom: "Banques et assurances (art. 41)", paliers: cg([5, 5], [10, 8], [15, 10], [20, 12], [25, 14], [30, 16]) },
  { id: "hotellerie", nom: "Hôtellerie et catering (art. 48)", paliers: cg([3, 2], [5, 4], [10, 7], [15, 9], [20, 11], [25, 13]) },
  { id: "industrie", nom: "Industrie et métallurgie (art. 47)", paliers: cg([3, 2], [5, 4], [10, 5], [15, 7], [20, 8], [25, 10]) },
  { id: "btp", nom: "Bâtiment et travaux publics (art. 41)", paliers: cg([2, 3], [5, 6], [10, 7], [15, 8], [20, 9], [25, 10]) },
  { id: "forestieres", nom: "Entreprises forestières (art. 62)", paliers: cg([3, 2], [5, 4], [10, 5], [15, 7], [20, 8], [25, 9]) },
  { id: "ntic", nom: "Télécommunications et NTIC (art. 88)", paliers: cg([5, 5], [10, 8], [15, 10], [20, 12], [25, 14]) },
  { id: "aerien", nom: "Transports aériens (art. 42)", paliers: cg([3, 2], [5, 4], [10, 6], [15, 8], [20, 10], [25, 12]) },
  { id: "pharmacie", nom: "Officines de pharmacie (art. 29)", paliers: cg([3, 3], [5, 5], [10, 7], [15, 8], [20, 9], [25, 10]) },
];

/** Convention → barèmes appliqués par défaut (null : barème Commerce pour la prime, aucun jour pour les congés). */
export const CONVENTION_LIST = [
  { nom: "Commerce", prime: "commerce", conges: "commerce" },
  { nom: "Recherche et production d'hydrocarbures", prime: "hydrocarbures", conges: "hydrocarbures" },
  { nom: "Services pétroliers (1997)", prime: "petrolier", conges: "petrolier" },
  { nom: "Banques et assurances", prime: "banques", conges: "banques" },
  { nom: "Hôtellerie et catering", prime: "hotellerie", conges: "hotellerie" },
  { nom: "Industrie et métallurgie", prime: "industrie", conges: "industrie" },
  { nom: "Bâtiment et travaux publics", prime: "btp", conges: "btp" },
  { nom: "Entreprises forestières", prime: "forestieres", conges: "forestieres" },
  { nom: "Télécommunications et NTIC", prime: "petrolier", conges: "ntic" },
  { nom: "Transports aériens", prime: "petrolier", conges: "aerien" },
  { nom: "Officines de pharmacie", prime: null, conges: "pharmacie" },
  { nom: "Pêche maritime industrielle", prime: "peche", conges: null },
  { nom: "Générale", prime: null, conges: null },
] as const;

export const CONVENTIONS = CONVENTION_LIST.map((c) => c.nom) as unknown as readonly [string, ...string[]];

/** Anciens libellés (versions précédentes d'Elite Paie) → libellés actuels. */
export const LEGACY_CONVENTIONS: Record<string, string> = {
  "Pétrole & Gaz": "Recherche et production d'hydrocarbures",
  BTP: "Bâtiment et travaux publics",
  Banques: "Banques et assurances",
  Transport: "Transports aériens",
  Hôtellerie: "Hôtellerie et catering",
};

export const normalizeConvention = (c: string | null | undefined) => {
  const v = LEGACY_CONVENTIONS[c || ""] || c || "Commerce";
  return CONVENTION_LIST.some((x) => x.nom === v) ? v : "Commerce";
};

const conv = (c: string | null | undefined) => CONVENTION_LIST.find((x) => x.nom === normalizeConvention(c))!;

export function baremePrimeConvention(c: string | null | undefined): BaremePrime {
  const id = conv(c).prime || "commerce";
  return BAREMES_PRIME.find((b) => b.id === id)!;
}
export function baremeCongesConvention(c: string | null | undefined): BaremeConges | null {
  const id = conv(c).conges;
  return id ? BAREMES_CONGES.find((b) => b.id === id) || null : null;
}

export const samePaliers = (a: Palier[] | undefined, b: Palier[] | undefined) =>
  JSON.stringify(a || []) === JSON.stringify(b || []);

/** Régimes de TUS (taxe unique sur les salaires). */
export const TUS_REGIMES = [
  { id: "droit_commun", nom: "Droit commun", taux: 0.075 },
  { id: "petrolier", nom: "Société pétrolière", taux: 0.025 },
  { id: "zvim", nom: "Zone de valorisation des infrastructures immobilières marchandes", taux: 0.025 },
  { id: "zes_exo", nom: "Zone économique spéciale, exonération", taux: 0 },
  { id: "zes_50", nom: "Zone économique spéciale, réduction de 50 %", taux: 0.0375 },
  { id: "exoneration", nom: "Exonération légale (État, collectivités, missions diplomatiques, agriculture, élevage…)", taux: 0 },
  { id: "convention", nom: "Taux fixé par une convention ou un contrat", taux: null },
] as const;
export type TusRegime = (typeof TUS_REGIMES)[number]["id"];
