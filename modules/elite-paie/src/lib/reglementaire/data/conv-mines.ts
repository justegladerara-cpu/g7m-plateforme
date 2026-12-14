import type { Avantage, Classification, Convention, Grille, TexteReglementaire } from "../types";
import { unicongo } from "./sources";

const C = "mines";
const T = "cc-mines-2013";
const SRC = unicongo("2024/02/Convention-dexploitation-Miniere.pdf");

export const textes: TexteReglementaire[] = [{
  id: T, titre: "Convention collective des entreprises de prospection, de recherche et d'exploitation minières (signée à Pointe-Noire le 22 février 2013)",
  nature: "convention_collective", emetteur: "UNICONGO (FEDMINES) ; FESYMEPS/CSTC, FETRAMIP/CSC",
  date_signature: "2013-02-22", secteurs: ["mines"], portee: "sectorielle", statut: "en_vigueur", sources: [SRC],
  resume: "Négociée du 22 novembre 2012 au 21 février 2013 par la commission mixte paritaire instituée par l'arrêté n°9829/MTSS-CAB du 22 août 2012. Met fin à toute autre convention appliquée dans le secteur minier. Annexe 1 : classification professionnelle ; annexe 2 : grille salariale en milliers de FCFA. Applicable le jour ouvrable suivant son dépôt au greffe du tribunal du travail de Pointe-Noire (date de dépôt non retrouvée).",
  articles: [
    { ref: "Art. 1", titre: "Champ d'application", contenu: "Entreprises de prospection, de recherche et d'exploitation minière exerçant au Congo ; met fin à toute autre convention collective appliquée dans le secteur minier." },
    { ref: "Art. 73", titre: "Salaire conventionnel", contenu: "Salaire mensuel fixé selon la catégorie de l'emploi occupé (valeurs minimales en annexe 2)." },
    { ref: "Annexe 2", titre: "Révision de la grille", contenu: "Révision en commission mixte paritaire deux ans après le dépôt au greffe ; base de discussion : taux d'inflation publié par le CNSEE." },
  ],
  fiabilite: "non_verifie",
  a_verifier: ["Articles lus par OCR : à confronter à l'original.", "Date de dépôt au greffe non retrouvée.", "Aucune révision de grille postérieure à 2013 retrouvée."],
}];

export const convention: Convention = {
  id: C, nom: "Mines", intitule_officiel: "Convention collective des entreprises de prospection, de recherche et d'exploitation minières",
  secteurs: ["mines"], texte_id: T, date_signature: "2013-02-22",
  champ_application: "Entreprises de prospection, de recherche et d'exploitation minière exerçant sur le territoire de la République du Congo.",
  parties: ["UNICONGO / FEDMINES", "FESYMEPS / CSTC", "FETRAMIP / CSC"], statut: "en_vigueur",
  structure: "21 catégories : exécution E1 à E9 (catégories 1 à 9), maîtrise M1 à M5 (10 à 14), cadres C1 à C7 (15 à 21), plus une colonne HC sans montant. 3 échelons pour les catégories 1 à 3, 6 échelons ensuite.",
  textes_lies: [], remarques: ["Grille de 2013 en milliers de FCFA, convertie en FCFA (× 1 000).", "La catégorie 1 (68 000 FCFA) est inférieure au SMIG de 70 400 FCFA en vigueur depuis le 1er janvier 2025 : le SMIG s'applique."],
  fiabilite: "verifie",
};

const CODES = ["E1", "E2", "E3", "E4", "E5", "E6", "E7", "E8", "E9", "M1", "M2", "M3", "M4", "M5", "C1", "C2", "C3", "C4", "C5", "C6", "C7"];
/** Annexe 2 (page 51), milliers de FCFA ; lecture visuelle d'un scan net. */
const G: number[][] = [
  [68, 74, 79], [75, 81, 87], [83, 89, 96], [92, 99, 106, 114, 121, 129], [106, 114, 122, 131, 139, 148], [121, 131, 141, 151, 160, 170],
  [140, 151, 162, 173, 184, 195], [161, 173, 186, 199, 212, 225], [185, 199, 214, 229, 244, 258], [212, 229, 246, 263, 280, 297],
  [244, 264, 283, 303, 322, 342], [281, 303, 326, 348, 371, 393], [337, 364, 391, 418, 445, 472], [404, 437, 469, 501, 534, 566],
  [485, 524, 563, 602, 641, 679], [582, 629, 675, 722, 769, 815], [699, 755, 811, 866, 922, 978], [839, 906, 973, 1040, 1107, 1174],
  [1048, 1132, 1216, 1300, 1384, 1467], [1310, 1415, 1520, 1625, 1729, 1834], [1638, 1769, 1900, 2031, 2162, 2293],
];
const COL = (i: number) => (i < 9 ? "Agents d'exécution" : i < 14 ? "Agents de maîtrise" : "Cadres");
const cid = (cat: number, e: number) => `${C}-c${cat}-e${e}`;

export const classifications: Classification[] = G.flatMap((row, i) => row.map((_, k): Classification => ({
  id: cid(i + 1, k + 1), convention_id: C, rang: i * 10 + k, groupe: COL(i), categorie: `Catégorie ${i + 1} (${CODES[i]})`, echelon: `Échelon ${k + 1}`,
  definition: "Définition des emplois : annexe 1 de la convention (pages numérisées de travers, saisie à faire).",
  emplois: [], source_ref: "Annexe 2 : grille salariale (2013)", fiabilite: "verifie",
})));

export const grilles: Grille[] = [{
  id: "mines-2013", convention_id: C, texte_id: T, intitule: "Grille salariale de la convention de 2013 (annexe 2)",
  statut: "en_vigueur", mode: "montant", periodicite: "mensuel", source_ref: "Annexe 2, page 51 de la copie UNICONGO", fiabilite: "verifie",
  conditions: "Applicable à compter du dépôt de la convention au greffe (date non retrouvée).",
  lignes: G.flatMap((row, i) => row.map((v, k) => ({ classification_id: cid(i + 1, k + 1), montant: v * 1000, fiabilite: "verifie" as const, note: `${v} milliers de FCFA` }))),
  remarques: ["Montants en milliers de FCFA dans l'original.", "Colonne HC (hors catégorie) : aucun montant.", "Date d'effet exacte non retrouvée (dépôt au greffe postérieur au 22 février 2013)."],
}];

const A = (id: string, type: Avantage["type"], libelle: string, article: string, conditions: string, extra: Partial<Avantage> = {}): Avantage => ({
  id: `mines-${id}`, convention_id: C, texte_id: T, type, libelle, article, conditions, fiabilite: "non_verifie", note: "Lu par OCR sur la copie UNICONGO.", ...extra,
});

export const avantages: Avantage[] = [
  A("essai", "essai", "Période d'essai", "Art. 23", "CDI : 1 mois (exécution), 2 mois (maîtrise), 3 mois (cadres), renouvelable une fois, 6 mois au maximum. CDD : 15 jours (contrat de 6 mois au plus), 1 mois sinon."),
  A("maladie", "maladie", "Maladie ou accident non professionnel", "Art. 33", "Suspension du contrat limitée à 6 mois ; pendant 6 mois au plus, indemnité mensuelle égale au salaire minimum de la catégorie majoré des primes non liées à l'exercice de la fonction."),
  A("licenciement", "licenciement", "Indemnité de licenciement", "Art. 43", "Par année de présence, en % du salaire moyen mensuel des 12 derniers mois : 30 % (années 1-5), 37 % (6-10), 55 % (11-15), 65 % (jusqu'à la 20e), 75 % (21-25), 85 % (26-30), 100 % à partir de la 31e ; fractions d'année comprises. Non due en cas de faute lourde.", { taux: "30 % à 100 % par année", note: "Lu par OCR : la tranche à 65 % est lue « 18e à 20e année » (probablement 16e) ; à vérifier sur l'original." }),
  A("deces", "deces", "Allocation de décès", "Art. 47", "Rémunération mensuelle brute versée aux ayants droit, plus, après 2 ans d'ancienneté, une indemnité égale à l'indemnité de licenciement. Cercueil et couronne pris en charge ; allocation forfaitaire fixée par accord d'entreprise.", { taux: "1 mois de rémunération brute" }),
  A("retraite", "depart_retraite", "Indemnité de départ à la retraite", "Art. 48", "Deux mois du dernier salaire moyen mensuel (moyenne des 12 derniers mois).", { taux: "2 mois de salaire moyen" }),
  A("hs", "heures_sup", "Majoration des heures supplémentaires", "Art. 55", "+15 % pour les 5 premières heures de jour ; +30 % pour les suivantes de jour ; +60 % la nuit ou le jour de repos/férié ; +110 % la nuit du jour de repos ou férié. Heures des cadres non majorées sauf accord de l'employeur.", { taux: "15 % / 30 % / 60 % / 110 %" }),
  A("conges", "conges_anciennete", "Congés supplémentaires d'ancienneté", "Art. 63", "Congé d'au moins 26 jours ouvrables par an, augmenté selon l'ancienneté.", { bareme: [[5, 2], [10, 4], [15, 8], [20, 10], [25, 12], [30, 14]], unite_bareme: "jours" }),
  A("permissions", "permissions", "Permissions exceptionnelles", "Art. 65", "Dans la limite de 10 jours par an : décès du conjoint 7 j ; décès d'un descendant, ascendant, frère ou sœur 3 j ; retrait de deuil 1 j ; mariage d'un enfant, frère ou sœur et accouchement de l'épouse : durées non lisibles dans la copie.", { note: "Lu par OCR ; certaines durées illisibles (non retrouvées)." }),
  A("anciennete", "anciennete", "Prime d'ancienneté", "Art. 74", "Après 2 ans de présence effective, 1 % du salaire de base par année de présence, jusqu'à la 30e année.", { plafond: "30 %", bareme: Array.from({ length: 29 }, (_, i) => [i + 2, i + 2] as [number, number]), unite_bareme: "%" }),
  A("fin-annee", "fin_annee", "Prime de fin d'année", "Art. 75", "Un mois de salaire de base augmenté de la prime d'ancienneté, pour une présence du 1er janvier au 31 décembre ; prorata en cas de licenciement économique après 1 an. Peut être différée ou révisée par accord en cas de baisse d'activité.", { taux: "1 mois de salaire de base + ancienneté" }),
  A("transport", "transport", "Indemnité de transport", "Art. 76", "Indemnité forfaitaire mensuelle due si l'employeur n'organise pas le transport ni ne rembourse les frais de véhicule personnel.", { montant: 30000, taux: "30 000 FCFA par mois au minimum" }),
  A("panier", "panier", "Prime de panier", "Art. 77", "Pause repas inférieure à 2 heures ou déplacement hors zone, sauf repas fourni. Non cumulable avec l'indemnité de repas des équipes 24 h/24 (montant fixé en interne).", { montant: 1200, taux: "1 200 FCFA au minimum" }),
  A("autres", "autre", "Autres primes négociables (caisse, risque, chantier, astreinte, Sainte-Barbe, arbre de Noël…)", "Art. 78", "Négociées par accord d'établissement : montants non fixés par la convention.", { montant: null }),
];
