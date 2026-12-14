import type { Avantage, Classification, Convention, Grille, TexteReglementaire } from "../types";
import { oarh, unicongo } from "./sources";

const C = "services-petroliers";
const T = "cc-services-petroliers-2010";
const PV2010 = "pv-services-petroliers-2010";
const PV2017 = "pv-services-petroliers-2017";
const PV2022 = "pv-services-petroliers-2022";
const SRC = unicongo("2024/02/Cc-Para-Petrole-2022-1.pdf");
const SRC2 = oarh("2022/10/Convention-collective-des-entreprises-de-services-petroliers.pdf");

export const textes: TexteReglementaire[] = [
  {
    id: T, titre: "Convention collective des entreprises de services pétroliers (signée à Pointe-Noire le 5 février 2010)",
    nature: "convention_collective", emetteur: "UNICONGO ; organisations syndicales du secteur des services pétroliers",
    date_signature: "2010-02-05", secteurs: ["petrole"], portee: "sectorielle", statut: "modifie",
    sources: [SRC, SRC2],
    resume: "Convention des entreprises de services pétroliers dont les métiers sont directement liés à la recherche et à la production d'hydrocarbures. Elle remplace la convention d'octobre 1997. Annexes : I grille salariale, II description des emplois-types, III classification des emplois. Applicable le lendemain de son dépôt au greffe du tribunal du travail (date de dépôt non retrouvée).",
    articles: [
      { ref: "Art. 1", titre: "Champ d'application", contenu: "Entreprises de services pétroliers exerçant au Congo, dont les métiers sont directement liés aux activités de recherche et de production d'hydrocarbures." },
      { ref: "Art. 2", titre: "Convention antérieure", contenu: "Remplace la convention collective des entreprises des services pétroliers d'octobre 1997 et ses annexes." },
      { ref: "Art. 20", titre: "Classement", contenu: "Salariés classés en groupes d'emplois, catégories et échelons définis en annexe ; à chaque emploi correspond une classification minimum." },
      { ref: "Art. 58", titre: "Salaire conventionnel", contenu: "Déterminé par le classement de l'emploi dans la grille ; fixé ou modifié par une commission mixte paritaire." },
    ],
    modifie_par: [PV2010, PV2017, PV2022], fiabilite: "non_verifie",
    a_verifier: ["Texte lu par OCR sur la copie UNICONGO : articles à confronter à l'original.", "Date de dépôt au greffe non retrouvée."],
  },
  {
    id: PV2010, titre: "Protocole d'accord du 8 décembre 2010 : augmentation générale de 2 % de la grille au 1er décembre 2010",
    nature: "proces_verbal", emetteur: "Commission mixte paritaire des services pétroliers (arrêté n°8863/MTESS-CAB du 9 novembre 2010)",
    date_signature: "2010-12-08", date_effet: "2010-12-01", secteurs: ["petrole"], portee: "sectorielle", statut: "modifie",
    sources: [SRC], resume: "Augmentation générale de 2 % ; la grille est ensuite renégociée à partir du 2 novembre de chaque année pour effet au 1er janvier suivant.",
    articles: [], modifie: [T], fiabilite: "non_verifie", a_verifier: ["Lu par OCR ; grille chiffrée de 2010 non saisie."],
  },
  {
    id: PV2017, titre: "Procès-verbal du 7 décembre 2017 : +0,5 % au 1er janvier 2018 et +0,5 % au 1er juillet 2018",
    nature: "proces_verbal", emetteur: "Commission mixte paritaire des services pétroliers (arrêté n°11746/MTSS/CAB du 29 juillet 2014)",
    date_signature: "2017-12-07", date_effet: "2018-01-01", secteurs: ["petrole"], portee: "sectorielle", statut: "modifie",
    sources: [SRC], resume: "Augmentation graduelle de 1 % de la grille (0,5 % au 1er janvier 2018, 0,5 % au 1er juillet 2018).",
    articles: [], modifie: [T], fiabilite: "non_verifie", a_verifier: ["Lu par OCR ; grilles 2018 non saisies."],
  },
  {
    id: PV2022, titre: "Procès-verbal du 18 octobre 2022 : +1,5 % au 1er janvier 2023 et +0,5 % au 1er juillet 2023",
    nature: "proces_verbal", emetteur: "Commission mixte paritaire des services pétroliers (arrêté n°4983/MFPTSS-CAB du 30 juin 2022)",
    date_signature: "2022-10-18", date_effet: "2023-01-01", secteurs: ["petrole"], portee: "sectorielle", statut: "en_vigueur",
    sources: [SRC],
    resume: "Augmentation de 1,5 % au 1er janvier 2023 et de 0,5 % au 1er juillet 2023. Barèmes signés pour chacune des deux dates. Prochaine révision prévue en octobre 2024 pour application au 1er novembre 2024.",
    articles: [], modifie: [T], fiabilite: "verifie",
    a_verifier: ["Révision prévue au 1er novembre 2024 : aucun barème postérieur retrouvé."],
  },
];

export const convention: Convention = {
  id: C, nom: "Services pétroliers", intitule_officiel: "Convention collective des entreprises de services pétroliers",
  secteurs: ["petrole"], texte_id: T, date_signature: "2010-02-05",
  champ_application: "Entreprises de services pétroliers dont les métiers sont directement liés à la recherche et à la production d'hydrocarbures (parapétrolier).",
  parties: ["UNICONGO", "Organisations syndicales du secteur"], statut: "en_vigueur",
  structure: "13 catégories en trois collèges : exécution (1 à 8), maîtrise (9 et 10), cadres (11 à 13) ; 4 à 6 échelons selon la catégorie. La catégorie 13 n'a qu'un échelon chiffré, les suivants sont « HC » (hors catégorie).",
  textes_lies: [PV2010, PV2017, PV2022, "arrete-4983-2022", "arrete-11746-2014"],
  remarques: ["Les cases « 0 » du barème correspondent à des échelons inexistants : ils ne sont pas créés ici.", "Aucun paramétrage de paie Elite Paie ne correspond encore à cette convention."],
  fiabilite: "verifie",
};

const COL = (n: number) => (n <= 8 ? "Exécution" : n <= 10 ? "Maîtrise" : "Cadres");
/** Barèmes signés (pages 85 et 86 de la copie UNICONGO), échelons 1 à 6 ; 0 = échelon inexistant, null = « HC ». */
const JAN23: (number | null)[][] = [
  [129949, 137385, 144823, 151003], [155715, 161163, 165406, 169650], [177437, 184408, 191957, 206833], [220412, 229304, 238196, 243642],
  [248851, 258288, 270179, 280844, 289048], [299938, 309331, 317621, 325060], [334203, 348137, 361273, 374807, 388342],
  [399234, 413169, 425851, 441063, 456273], [471149, 482800, 509664, 523093, 536525, 563386], [631042, 646164, 689415, 747786],
  [753471, 811843, 873745, 951560, 1071823, 1130194], [1188566, 1206259, 1284066, 1400789, 1439709, 1556466], [1634269, null, null, null, null, null],
];
const JUL23: (number | null)[][] = [
  [130589, 138062, 145536, 151746], [156482, 161957, 166221, 170486], [178311, 185316, 192903, 207852], [221498, 230433, 239369, 244842],
  [250077, 259560, 271510, 282227, 290472], [301416, 310855, 319186, 326661], [335849, 349852, 363053, 376653, 390255],
  [401201, 415205, 427949, 443235, 458520], [473470, 485178, 512174, 525670, 539168, 566161], [634151, 649347, 692812, 751470],
  [757183, 815842, 878049, 956247, 1077103, 1135762], [1194421, 1212201, 1290391, 1407689, 1446802, 1564133], [1642319, null, null, null, null, null],
];
const cid = (cat: number, e: number) => `${C}-c${cat}-e${e}`;

export const classifications: Classification[] = JUL23.flatMap((row, i) => row.map((_, k): Classification => ({
  id: cid(i + 1, k + 1), convention_id: C, rang: i * 10 + k, groupe: COL(i + 1), categorie: `Catégorie ${i + 1}`,
  echelon: row[k] === null ? `Échelon ${k + 1} (HC)` : `Échelon ${k + 1}`,
  definition: "Emplois-types décrits aux annexes II et III de la convention (saisie détaillée à faire).",
  emplois: [], source_ref: "Barème des salaires, annexe I (révision du 18 octobre 2022)", fiabilite: "verifie",
})));

const lignes = (g: (number | null)[][], date: string) => g.flatMap((row, i) => row.map((v, k) => v === null
  ? { classification_id: cid(i + 1, k + 1), montant: null, fiabilite: "non_retrouve" as const, note: "« HC » (hors catégorie) : aucun montant fixé par le barème." }
  : { classification_id: cid(i + 1, k + 1), montant: v, fiabilite: "verifie" as const, note: `Barème du ${date}, lecture visuelle du scan signé` }));

export const grilles: Grille[] = [
  {
    id: "services-petroliers-2023-01", convention_id: C, texte_id: PV2022, intitule: "Barème des salaires au 1er janvier 2023 (+1,5 %)",
    date_effet: "2023-01-01", date_fin: "2023-06-30", statut: "modifie", mode: "montant", periodicite: "mensuel",
    source_ref: "Barème signé, date d'effet 1er janvier 2023", fiabilite: "verifie", lignes: lignes(JAN23, "1er janvier 2023"),
    remarques: ["Remplacé par le barème du 1er juillet 2023."],
  },
  {
    id: "services-petroliers-2023-07", convention_id: C, texte_id: PV2022, intitule: "Barème des salaires au 1er juillet 2023 (+0,5 %)",
    date_effet: "2023-07-01", statut: "en_vigueur", mode: "montant", periodicite: "mensuel",
    source_ref: "Barème signé, date d'effet 1er juillet 2023", fiabilite: "verifie", lignes: lignes(JUL23, "1er juillet 2023"),
    remarques: ["Dernier barème retrouvé ; la révision prévue au 1er novembre 2024 n'a pas été retrouvée."],
  },
];

const A = (id: string, type: Avantage["type"], libelle: string, article: string, conditions: string, extra: Partial<Avantage> = {}): Avantage => ({
  id: `sp-${id}`, convention_id: C, texte_id: T, type, libelle, article, conditions, fiabilite: "non_verifie", note: "Lu par OCR sur la copie UNICONGO.", ...extra,
});

export const avantages: Avantage[] = [
  A("essai", "essai", "Période d'essai", "Art. 18", "1 mois (exécution), 2 mois (maîtrise), 3 mois (cadres) ; renouvellement compris, 6 mois au maximum. Salaire au moins égal au minimum de la catégorie du poste."),
  A("maladie", "maladie", "Indemnisation en cas de maladie non professionnelle", "Art. 28", "Suspension du contrat limitée à 6 mois. Moins de 12 mois d'ancienneté : indemnité de préavis ; 1-5 ans : 3 mois de salaire + 1 mois de demi-salaire ; 5-10 ans : 4 + 2 ; 10-15 ans : 5 + 3 ; 15-20 ans : 6 + 4 ; 20-30 ans : 7 + 5 ; plus de 30 ans : 8 mois + 6 mois de demi-salaire."),
  A("licenciement", "licenciement", "Indemnité de licenciement", "Art. 34", "Après 2 ans de présence, hors faute lourde. Par année de présence, en % du salaire global mensuel moyen des 12 derniers mois : 45 % (années 1-5), 50 % (6-10), 60 % (11-15), 65 % (16-20), 70 % (20-30), 85 % au-delà de 30 ans ; fractions d'année au prorata.", { taux: "45 % à 85 % par année" }),
  A("deces", "deces", "Allocation de décès", "Art. 37", "Double de la rémunération mensuelle brute, versée aux ayants droit ; plus, après 1 an d'ancienneté, une indemnité égale à l'indemnité de licenciement. Prise en charge des principaux frais d'obsèques.", { taux: "2 mois de rémunération brute" }),
  A("retraite", "depart_retraite", "Indemnité de départ à la retraite", "Art. 38", "4 mois de salaire brut (1 à 7 ans de présence), 8 mois (8 à 15 ans), 10 mois (16 à 20 ans), 12,5 mois (20 ans et plus), plus une indemnité forfaitaire de transport égale à l'indemnité de voyage de congé.", { bareme: [[1, 4], [8, 8], [16, 10], [20, 12.5]], unite_bareme: "mois" }),
  A("hs", "heures_sup", "Majoration des heures supplémentaires", "Art. 42", "+35 % pour les 5 premières heures au-delà de la durée légale ; +45 % pour les heures suivantes de jour ; +70 % la nuit (jours ouvrables) ou le jour de repos/férié ; +115 % la nuit du jour de repos ou férié. Forfait possible au taux unique de 55 % là où l'usage existe.", { taux: "35 % / 45 % / 70 % / 115 %" }),
  A("conges", "conges_anciennete", "Congés supplémentaires d'ancienneté", "Art. 49", "Congé légal d'au moins 26 jours ouvrables par an, augmenté de jours ouvrables selon l'ancienneté.", { bareme: [[5, 4], [10, 7], [15, 10], [20, 12], [25, 14], [30, 16]], unite_bareme: "jours" }),
  A("permissions", "permissions", "Permissions exceptionnelles", "Art. 51", "Dans la limite de 22 jours par an : mariage du salarié 4 j ; mariage d'un enfant, frère ou sœur 2 j ; décès du conjoint ou d'un enfant 6 j ; décès d'un frère, d'une sœur ou d'un ascendant direct 5 j ; retrait de deuil 2 j ; accouchement de l'épouse 3 j."),
  A("anciennete", "anciennete", "Prime d'ancienneté", "Art. 59", "2 % du salaire conventionnel de base après 2 ans de présence, +1 % par année de la 3e à la 25e année, +2 % par an au-delà de la 25e année, avec un maximum de 30 %.", { plafond: "30 %", bareme: [...Array.from({ length: 24 }, (_, i) => [i + 2, i + 2] as [number, number]), [26, 27], [27, 29], [28, 30]], unite_bareme: "%" }),
  A("fin-annee", "fin_annee", "Prime de fin d'année", "Art. 60", "Un mois de salaire de base augmenté de la prime d'ancienneté, pour une présence du 1er janvier au 31 décembre ; au prorata en cas de licenciement économique après 1 an d'ancienneté. Peut être réduite en cas de sanction.", { taux: "1 mois de salaire de base + ancienneté" }),
  A("diplome", "diplome", "Majoration pour diplôme", "Art. 61 a)", "Diplôme correspondant à l'emploi : 4 000 FCFA (secondaire 1er degré : BEPC, BEMT, BEP…), 7 000 FCFA (baccalauréat ou équivalent), 10 000 FCFA (supérieur). Pas de cumul.", { montant: null, taux: "4 000 / 7 000 / 10 000 FCFA par mois" }),
  A("langue", "qualification", "Majoration pour langue étrangère", "Art. 61 b)", "Lorsque l'usage d'une ou plusieurs langues étrangères est une exigence de l'emploi.", { montant: 5000, taux: "5 000 FCFA par mois" }),
  A("transport", "transport", "Indemnité de transport", "Art. 62", "Due si l'entreprise n'assure pas le transport domicile-travail. Montant fixé par accord direction/syndicats : non fixé par la convention.", { montant: null }),
  A("logement", "logement", "Indemnité de logement", "Art. 47 et 63", "Due lorsque l'entreprise ne loge pas le salarié. Montant déterminé avec les syndicats de l'entreprise : non fixé par la convention.", { montant: null }),
  A("chantier", "risque", "Primes de chantier mer (offshore) et terre (onshore)", "Art. 64", "Dues pour chaque journée passée en mer ou sur un site pétrolier à terre. Montant fixé par accord d'entreprise : non fixé par la convention.", { montant: null }),
  A("panier", "panier", "Prime de panier", "Art. 65", "Due quand une prolongation exceptionnelle de la séance empêche le repas à l'heure habituelle. Égale à trois fois le salaire horaire de la catégorie 1, échelon 1 de la grille en vigueur.", { taux: "3 × salaire horaire cat. 1 éch. 1" }),
  A("specifiques", "risque", "Primes spécifiques (pénibilité, risque, H2S, hauteur, quart, astreinte, radioactivité…)", "Art. 68", "Liste non exhaustive ; montants déterminés en concertation dans chaque entreprise.", { montant: null }),
  A("sainte-barbe", "autre", "Allocation de la Sainte-Barbe (4 décembre)", "Art. 70", "Montant fixé par accord entre la direction et les syndicats de l'entreprise.", { montant: null }),
];
