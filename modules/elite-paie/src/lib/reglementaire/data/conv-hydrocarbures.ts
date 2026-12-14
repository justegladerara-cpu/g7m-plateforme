import type { Avantage, Classification, Convention, Grille, TexteReglementaire } from "../types";
import { oarh, unicongo } from "./sources";

const C = "hydrocarbures";
const T = "cc-hydrocarbures";
const TG = "grille-hydrocarbures-2023";

export const textes: TexteReglementaire[] = [
  {
    id: T, titre: "Convention collective des entreprises de recherche et de production d'hydrocarbures (dernière version diffusée par UNICONGO, PV du 1er janvier 2019)",
    nature: "convention_collective", emetteur: "UNICONGO (Chambre syndicale des entreprises pétrolières) ; organisations syndicales du secteur",
    date_effet: "2019-01-01", secteurs: ["petrole"], portee: "sectorielle", statut: "en_vigueur",
    sources: [unicongo("2024/02/Convention-Collective-Petrole-derniere-version.pdf"), oarh("2022/11/Convention-collective-des-dhydrocarbures.pdf")],
    resume: "Convention de la branche amont pétrolière (recherche et production). Classification en 20 catégories réparties en collèges exécution (1-10), maîtrise (11-15) et cadres (16J-20), avec 7 échelons (8 pour la catégorie 16J).",
    articles: [], modifie_par: [TG], fiabilite: "non_verifie",
    a_verifier: ["Texte en cours d'extraction (scan) : articles, primes et définitions des catégories à saisir."],
  },
  {
    id: TG, titre: "Grille salariale de la convention collective des entreprises de recherche et de production d'hydrocarbures applicable à compter du 1er janvier 2023 (signée le 23 février 2023)",
    nature: "grille", emetteur: "Commission mixte paritaire du secteur des hydrocarbures", date_signature: "2023-02-23", date_effet: "2023-01-01",
    secteurs: ["petrole"], portee: "sectorielle", statut: "en_vigueur",
    sources: [unicongo("2024/02/Grille-salariale-Petrole-signee-le-23-fevrier-2023-3.pdf")],
    resume: "Annexe I : grille en milliers de FCFA, augmentation de 3 % conformément au protocole d'accord signé le 13 décembre 2022. La catégorie 16J est celle des ingénieurs débutants (5 ans maximum, avancement automatique annuel). Les directions et syndicats se réunissent chaque année dans les 2 mois suivant la date anniversaire du dépôt pour examiner la révision des salaires. Aucun accord d'établissement ne peut prévaloir sur la grille.",
    articles: [{ ref: "NB", titre: "Révision annuelle", contenu: "Réunion annuelle dans les deux mois suivant la date anniversaire du dépôt de la convention ; à défaut, saisine de la commission mixte paritaire." }],
    modifie: [T], fiabilite: "non_verifie",
    a_verifier: ["Montants lus sur un scan pivoté de faible résolution : contrôler chaque valeur sur l'original.", "Une révision a été ouverte par l'arrêté n°23162 du 22 octobre 2024 : grille plus récente non retrouvée."],
  },
];

export const convention: Convention = {
  id: C, nom: "Hydrocarbures (recherche et production)", intitule_officiel: "Convention collective des entreprises de recherche et de production d'hydrocarbures",
  secteurs: ["petrole"], texte_id: T, date_effet: "2019-01-01",
  champ_application: "Entreprises de recherche et de production d'hydrocarbures (amont pétrolier et gazier).",
  parties: ["UNICONGO", "Organisations syndicales du secteur pétrolier"], statut: "en_vigueur", convention_paie: "Recherche et production d'hydrocarbures",
  structure: "20 catégories (plus 16J pour les ingénieurs débutants) × 7 échelons ; un « indice d'ouverture » par catégorie figure sous la grille.",
  textes_lies: [TG, "arrete-4984-2022", "arrete-23162-2024"],
  remarques: ["Grille du 1er janvier 2023 exprimée en milliers de FCFA : les montants ci-dessous sont convertis en FCFA (× 1 000)."],
  fiabilite: "non_verifie",
};

const COL = (cat: string) => { const n = parseInt(cat); return cat === "16J" || n >= 16 ? "Cadres" : n >= 11 ? "Maîtrise" : "Exécution"; };
/** Grille 2023 en milliers de FCFA, échelons 1 à 7 (8 pour 16J) ; dernier nombre = indice d'ouverture. */
const G: [string, number[], number][] = [
  ["1", [241, 267, 293, 312, 330, 350], 1.63], ["2", [293, 317, 346, 371, 398, 420], 1.63], ["3", [330, 361, 391, 421, 449, 476], 1.63],
  ["4", [398, 434, 469, 503, 539, 571], 1.63], ["5", [465, 502, 539, 577, 614, 655], 1.59], ["6", [579, 622, 665, 699, 734, 764, 797], 1.55],
  ["7", [663, 702, 741, 784, 824, 863, 900], 1.52], ["8", [740, 797, 850, 908, 949, 988, 1028], 1.57], ["9", [782, 844, 904, 959, 1010, 1062, 1111], 1.59],
  ["10", [773, 836, 890, 950, 1003, 1048, 1092], 1.59], ["11", [875, 950, 1020, 1097, 1173, 1226, 1274], 1.65], ["12", [1097, 1173, 1237, 1295, 1352, 1414, 1461], 1.5],
  ["13", [1261, 1352, 1440, 1521, 1588, 1654, 1719], 1.53], ["14", [1452, 1568, 1677, 1782, 1870, 1955, 2035], 1.58], ["15", [1352, 1461, 1568, 1658, 1734, 1814, 1896], 1.58],
  ["16J", [1352, 1410, 1461, 1517, 1568, 1614, 1658, 1697], 1.41], ["16", [1589, 1708, 1819, 1921, 2027, 2132, 2223], 1.58], ["17", [1996, 2132, 2257, 2374, 2479, 2587, 2683], 1.51],
  ["18", [2365, 2579, 2790, 2946, 3081, 3196, 3311], 1.58], ["19", [2738, 2932, 3122, 3277, 3413, 3548, 3697], 1.52], ["20", [3197, 3425, 3624, 3826, 4007, 4164, 4315], 1.52],
];
const cid = (cat: string, e: number) => `${C}-c${cat.toLowerCase()}-e${e}`;

export const classifications: Classification[] = G.flatMap(([cat, v, io], i) =>
  Array.from({ length: Math.max(7, v.length) }, (_, k): Classification => ({
    id: cid(cat, k + 1), convention_id: C, rang: i * 10 + k, groupe: COL(cat), categorie: `Catégorie ${cat}`, echelon: `Échelon ${k + 1}`,
    coefficient: k === 0 ? io : undefined,
    definition: cat === "16J" ? "Ingénieurs débutants : 5 ans au maximum dans la catégorie, avancement automatique d'un échelon par an." : "Définition des emplois : à saisir depuis la convention (extraction en cours).",
    emplois: cat === "16J" && k === 0 ? ["Ingénieur débutant"] : [],
    source_ref: "Grille du 1er janvier 2023 (Annexe I)", fiabilite: "non_verifie",
  })));

export const grilles: Grille[] = [{
  id: "hydrocarbures-2023", convention_id: C, texte_id: TG, intitule: "Grille salariale au 1er janvier 2023 (+3 %)",
  date_effet: "2023-01-01", statut: "en_vigueur", mode: "montant", periodicite: "mensuel",
  source_ref: "Annexe I signée le 23 février 2023", fiabilite: "non_verifie",
  lignes: G.flatMap(([cat, v]) => Array.from({ length: Math.max(7, v.length) }, (_, k) => v[k] != null
    ? { classification_id: cid(cat, k + 1), montant: v[k] * 1000, fiabilite: "non_verifie" as const, note: `${v[k]} milliers de FCFA (lecture d'un scan pivoté)` }
    : { classification_id: cid(cat, k + 1), montant: null, fiabilite: "non_retrouve" as const, note: "Case vide (« - ») dans la grille." })),
  remarques: ["Montants en milliers de FCFA dans l'original.", "Les catégories 1 à 5 n'ont pas de 7e échelon (case « - »).", "Indice d'ouverture indiqué en coefficient sur l'échelon 1."],
}];

export const avantages: Avantage[] = [];
