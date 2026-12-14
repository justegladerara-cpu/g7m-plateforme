import type { Avantage, TexteReglementaire } from "../types";
import { cleiss, presse, sgg } from "./sources";

const INDEX_SGG = "https://sgg.cg/textes-officiels";
const NON_TELECHARGEABLE = "Le PDF officiel du SGG refuse le téléchargement automatisé : texte à consulter manuellement sur sgg.cg.";

/** Textes législatifs et réglementaires de portée générale, et arrêtés liés aux conventions (index officiel sgg.cg). */
export const TEXTES_GENERAUX: TexteReglementaire[] = [
  // ——— Code du travail
  {
    id: "loi-45-75", titre: "Loi n°45-75 du 15 mars 1975 instituant un Code du travail de la République populaire du Congo",
    numero: "45-75", nature: "code", emetteur: "Parlement", date_signature: "1975-03-15",
    secteurs: [], portee: "generale", statut: "modifie",
    sources: [sgg("https://sgg.cg/textes-officiels/lois/1975/congo-loi-1975-45.pdf")],
    resume: "Code du travail : contrat de travail, salaire, durée du travail, congés, conventions collectives (négociation, extension, dépôt au greffe du tribunal du travail). Modifié et complété notamment par la loi n°6-96.",
    articles: [], modifie_par: ["loi-6-96"], fiabilite: "non_verifie",
    a_verifier: [NON_TELECHARGEABLE, "Version consolidée non retrouvée sur un site officiel."],
  },
  {
    id: "loi-6-96", titre: "Loi n°6-96 du 6 mars 1996 modifiant et complétant certaines dispositions de la loi n°45-75 du 15 mars 1975 instituant un Code du travail",
    numero: "6-96", nature: "loi", emetteur: "Parlement", date_signature: "1996-03-06",
    secteurs: [], portee: "generale", statut: "en_vigueur",
    sources: [sgg("https://sgg.cg/textes-officiels/lois/1996/congo-loi-1996-06.pdf")],
    resume: "Modification du Code du travail de 1975.", articles: [], modifie: ["loi-45-75"], fiabilite: "non_verifie",
    a_verifier: [NON_TELECHARGEABLE],
  },
  // ——— SMIG
  {
    id: "decret-2024-2762", titre: "Décret n°2024-2762 du 20 novembre 2024 fixant le montant du salaire minimum interprofessionnel garanti (SMIG)",
    numero: "2024-2762", nature: "decret", emetteur: "Président de la République", date_signature: "2024-11-20", date_effet: "2025-01-01",
    reference_jo: "JO 2024-51", secteurs: [], portee: "generale", statut: "en_vigueur",
    sources: [sgg("https://sgg.cg/JO/2024/congo-jo-2024-51.pdf"), sgg("https://sgg.cg/ccm/compte-rendu-cmd-2024-11-08.pdf")],
    resume: "Fixe le SMIG à 70 400 FCFA par mois à compter du 1er janvier 2025 (montant et date annoncés par le compte rendu officiel du Conseil des ministres du 8 novembre 2024). Abroge le décret n°2008-942.",
    articles: [{ ref: "—", titre: "Montant", contenu: "SMIG mensuel : 70 400 FCFA à compter du 1er janvier 2025 (selon le compte rendu du Conseil des ministres du 8 novembre 2024)." }],
    abroge: ["decret-2008-942"], fiabilite: "non_verifie",
    a_verifier: ["Montant lu dans le compte rendu du Conseil des ministres ; le texte du décret au JO 2024-51 n'a pas pu être téléchargé.", "Vérifier les dispositions éventuelles sur la mise à jour des grilles conventionnelles inférieures au SMIG."],
  },
  {
    id: "decret-2008-942", titre: "Décret n°2008-942 du 31 décembre 2008 fixant le montant du salaire minimum interprofessionnel garanti (SMIG)",
    numero: "2008-942", nature: "decret", emetteur: "Président de la République", date_signature: "2008-12-31",
    reference_jo: "JO 2009-04", secteurs: [], portee: "generale", statut: "abroge",
    sources: [sgg("https://sgg.cg/JO/2009/congo-jo-2009-04.pdf")],
    resume: "Ancien SMIG (50 400 FCFA selon les sources secondaires concordantes). Abrogé par le décret n°2024-2762.",
    articles: [], abroge_par: ["decret-2024-2762"], fiabilite: "non_verifie", a_verifier: ["Montant de 50 400 FCFA non relu sur le JO."],
  },
  // ——— Retraite
  {
    id: "loi-48-2024", titre: "Loi n°48-2024 du 30 décembre 2024 fixant l'âge d'admission à la retraite des travailleurs relevant du code du travail",
    numero: "48-2024", nature: "loi", emetteur: "Parlement", date_signature: "2024-12-30", reference_jo: "JO 2025-05",
    secteurs: [], portee: "generale", statut: "en_vigueur",
    sources: [sgg("https://sgg.cg/JO/2025/congo-jo-2025-5-volume-i-4.pdf")],
    resume: "Fixe l'âge d'admission à la retraite des travailleurs du secteur privé ; abroge la loi n°22-2010.",
    articles: [], abroge: ["loi-22-2010"], fiabilite: "non_verifie",
    a_verifier: ["Âge de retraite fixé : non retrouvé dans les documents téléchargés.", NON_TELECHARGEABLE],
  },
  {
    id: "loi-22-2010", titre: "Loi n°22-2010 du 30 décembre 2010 fixant l'âge d'admission à la retraite des travailleurs relevant du code du travail",
    numero: "22-2010", nature: "loi", emetteur: "Parlement", date_signature: "2010-12-30", reference_jo: "JO 2011-03",
    secteurs: [], portee: "generale", statut: "abroge",
    sources: [sgg("https://sgg.cg/textes-officiels/lois/2010/congo-loi-2010-22.pdf")],
    resume: "Ancien texte sur l'âge de la retraite, abrogé par la loi n°48-2024.", articles: [], abroge_par: ["loi-48-2024"], fiabilite: "non_verifie",
  },
  // ——— Durée du travail, heures supplémentaires, congés
  {
    id: "decret-78-360", titre: "Décret n°78-360 du 12 mai 1978 fixant pour les établissements non agricoles la durée du travail, la réglementation des heures supplémentaires et les modalités de leur rémunération",
    numero: "78-360", nature: "decret", emetteur: "Gouvernement", date_signature: "1978-05-12",
    secteurs: [], portee: "generale", statut: "a_verifier",
    sources: [sgg("https://sgg.cg/textes-officiels/decrets/1978/congo-decret-1978-360.pdf")],
    resume: "Durée du travail et majorations des heures supplémentaires (secteur non agricole). Les conventions collectives y renvoient pour les taux de majoration.",
    articles: [], fiabilite: "non_verifie", a_verifier: ["Taux de majoration légaux non relus sur le texte officiel.", NON_TELECHARGEABLE],
  },
  {
    id: "decret-78-361", titre: "Décret n°78-361 du 12 mai 1978 fixant pour les entreprises agricoles et assimilées la réglementation des heures supplémentaires et les modalités de leur rémunération",
    numero: "78-361", nature: "decret", emetteur: "Gouvernement", date_signature: "1978-05-12",
    secteurs: ["agriculture"], portee: "sectorielle", statut: "a_verifier",
    sources: [sgg("https://sgg.cg/textes-officiels/decrets/1978/congo-decret-1978-361.pdf")],
    resume: "Heures supplémentaires dans les entreprises agricoles et assimilées.", articles: [], fiabilite: "non_verifie", a_verifier: [NON_TELECHARGEABLE],
  },
  {
    id: "decret-66-48", titre: "Décret n°66-48 du 31 janvier 1966 fixant, en application de la loi n°10/64 du 25 juin 1964, le régime des congés payés des travailleurs",
    numero: "66-48", nature: "decret", emetteur: "Gouvernement", date_signature: "1966-01-31", reference_jo: "JO 1966-04",
    secteurs: [], portee: "generale", statut: "a_verifier",
    sources: [sgg("https://sgg.cg/JO/1966/congo-jo-1966-04.pdf")],
    resume: "Régime des congés payés (acquisition, allocation de congé).", articles: [], fiabilite: "non_verifie", a_verifier: [NON_TELECHARGEABLE],
  },
  // ——— Sécurité sociale
  {
    id: "loi-31-2011", titre: "Loi n°31-2011 du 15 juillet 2011 instituant le système de sécurité sociale",
    numero: "31-2011", nature: "loi", emetteur: "Parlement", date_signature: "2011-07-15",
    secteurs: [], portee: "generale", statut: "modifie",
    sources: [{ ...sgg(INDEX_SGG), nom: "Index des textes officiels (sgg.cg) — référence citée par la loi n°14-2023" }],
    resume: "Cadre du système de sécurité sociale. Modifiée et complétée par la loi n°14-2023 du 27 mai 2023.",
    articles: [], modifie_par: ["loi-14-2023"], fiabilite: "non_verifie", a_verifier: ["PDF du texte d'origine non localisé."],
  },
  {
    id: "loi-14-2023", titre: "Loi n°14-2023 du 27 mai 2023 modifiant et complétant certaines dispositions de la loi n°31-2011 du 15 juillet 2011 instituant le système de sécurité sociale",
    numero: "14-2023", nature: "loi", emetteur: "Parlement", date_signature: "2023-05-27", reference_jo: "JO 2023-23",
    secteurs: [], portee: "generale", statut: "en_vigueur",
    sources: [sgg("https://sgg.cg/textes-officiels/lois/2023/congo-loi-2023-14.pdf")],
    resume: "Modifie la loi n°31-2011 sur le système de sécurité sociale.", articles: [], modifie: ["loi-31-2011"], fiabilite: "non_verifie",
    a_verifier: [NON_TELECHARGEABLE],
  },
  {
    id: "decret-82-177", titre: "Décret n°82-177 du 17 février 1982 fixant le taux de la cotisation au titre du régime des prestations familiales",
    numero: "82-177", nature: "decret", emetteur: "Gouvernement", date_signature: "1982-02-17",
    secteurs: [], portee: "generale", statut: "a_verifier",
    sources: [sgg("https://sgg.cg/textes-officiels/decrets/1982/congo-decret-1982-177.pdf")],
    resume: "Taux de cotisation des prestations familiales (texte d'origine ; le taux actuel publié par les sources secondaires est 10,03 %).",
    articles: [], fiabilite: "non_verifie", a_verifier: ["Taux d'origine non relu ; vérifier les textes modificatifs ultérieurs.", NON_TELECHARGEABLE],
  },
  {
    id: "cnss-taux-cleiss", titre: "Taux de cotisation CNSS en vigueur (fiche Congo du CLEISS)",
    nature: "autre", emetteur: "CLEISS (organisme français de liaison)", date_effet: "2023-01-01",
    secteurs: [], portee: "generale", statut: "a_verifier",
    sources: [cleiss("https://www.cleiss.fr/docs/regimes/regime_congo.html")],
    resume: "Synthèse secondaire des taux CNSS : pensions 8 % employeur + 4 % salarié (plafond 1 200 000 FCFA) ; prestations familiales 10,03 % (plafond 600 000) ; accidents du travail 2,25 % (plafond 600 000).",
    articles: [], fiabilite: "non_verifie", a_verifier: ["Source secondaire : rapprocher des textes officiels CNSS."],
  },
  // ——— CAMU
  {
    id: "loi-37-2014", titre: "Loi n°37-2014 du 27 juin 2014 instituant le régime d'assurance maladie universelle",
    numero: "37-2014", nature: "loi", emetteur: "Parlement", date_signature: "2014-06-27",
    secteurs: [], portee: "generale", statut: "modifie",
    sources: [{ ...sgg(INDEX_SGG), nom: "Index des textes officiels (sgg.cg) — référence citée par la loi n°12-2023" }],
    resume: "Institue le régime d'assurance maladie universelle (RAMU). Modifiée par la loi n°12-2023.",
    articles: [], modifie_par: ["loi-12-2023"], fiabilite: "non_verifie",
  },
  {
    id: "loi-12-2023", titre: "Loi n°12-2023 du 10 mai 2023 modifiant et complétant certaines dispositions de la loi n°37-2014 du 27 juin 2014 instituant le régime d'assurance maladie universelle",
    numero: "12-2023", nature: "loi", emetteur: "Parlement", date_signature: "2023-05-10", reference_jo: "JO 2023-21",
    secteurs: [], portee: "generale", statut: "en_vigueur",
    sources: [sgg("https://sgg.cg/textes-officiels/lois/2023/congo-loi-2023-12.pdf")],
    resume: "Modifie la loi instituant le RAMU.", articles: [], modifie: ["loi-37-2014"], fiabilite: "non_verifie",
  },
  {
    id: "loi-19-2023", titre: "Loi n°19-2023 du 27 mai 2023 portant création de la caisse d'assurance maladie universelle (CAMU)",
    numero: "19-2023", nature: "loi", emetteur: "Parlement", date_signature: "2023-05-27", reference_jo: "JO 2023-23",
    secteurs: [], portee: "generale", statut: "en_vigueur",
    sources: [sgg("https://sgg.cg/textes-officiels/lois/2023/congo-loi-2023-19.pdf")],
    resume: "Crée la CAMU.", articles: [], fiabilite: "non_verifie",
  },
  ...([
    ["2024-131", "fixant les modalités de reversement des cotisations sociales à la caisse d'assurance maladie universelle"],
    ["2024-132", "fixant les modalités d'affiliation et d'immatriculation des assurés sociaux au régime d'assurance maladie universelle"],
    ["2024-133", "fixant les taux et montants de cotisation pour chaque catégorie d'assurés sociaux à la caisse d'assurance maladie universelle"],
    ["2024-134", "fixant les conditions d'ouverture, de maintien, de liquidation, de suspension et de fermeture du droit aux prestations du régime d'assurance maladie universelle"],
  ] as const).map(([n, objet]): TexteReglementaire => ({
    id: `decret-${n}`, titre: `Décret n°${n} du 27 mars 2024 ${objet}`, numero: n, nature: "decret", emetteur: "Gouvernement",
    date_signature: "2024-03-27", reference_jo: "JO 2024-20", secteurs: [], portee: "generale", statut: "en_vigueur",
    sources: n === "2024-133"
      ? [sgg("https://sgg.cg/JO/2024/congo-jo-2024-20.pdf"), cleiss("https://www.cleiss.fr/docs/regimes/regime_congo.html")]
      : [sgg("https://sgg.cg/JO/2024/congo-jo-2024-20.pdf")],
    resume: n === "2024-133"
      ? "Taux CAMU : 4,55 % à la charge de l'employeur et 2,27 % à la charge du salarié (taux repris par des sources secondaires concordantes ; plafond de 600 000 FCFA selon le CLEISS)."
      : `Décret d'application du régime d'assurance maladie universelle (${objet.replace(/^fixant /, "")}).`,
    articles: [], fiabilite: "non_verifie", a_verifier: [NON_TELECHARGEABLE, ...(n === "2024-133" ? ["Taux et plafond lus sur des sources secondaires."] : [])],
  })),
  {
    id: "arrete-31253-2024", titre: "Arrêté n°31253 du 30 décembre 2024 fixant l'assiette de cotisations pour chaque catégorie des travailleurs indépendants et des professions libérales au régime d'assurance maladie universelle",
    numero: "31253", nature: "arrete", emetteur: "Ministère en charge de la sécurité sociale", date_signature: "2024-12-30", reference_jo: "JO 2025-06",
    secteurs: [], portee: "generale", statut: "en_vigueur", sources: [sgg("https://sgg.cg/JO/2025/congo-jo-2025-06.pdf")],
    resume: "Assiette CAMU des travailleurs indépendants et professions libérales (hors salariés).", articles: [], fiabilite: "non_verifie",
  },
  // ——— Arrêtés de commissions mixtes paritaires (historique des négociations)
  ...([
    ["6191", "2024-04-05", "JO 2024-16", "https://sgg.cg/JO/2024/congo-jo-2024-16.pdf", "fixant la composition de la commission mixte paritaire chargée de réviser la grille salariale de la convention collective du commerce du 3 août 2011", ["commerce"]],
    ["4983", "2022-06-30", "JO 2022-28", "https://sgg.cg/JO/2022/congo-jo-2022-28.pdf", "portant composition de la commission chargée de réviser la grille salariale de la convention collective des entreprises des services pétroliers", ["petrole"]],
    ["4984", "2022-06-30", "JO 2022-28", "https://sgg.cg/JO/2022/congo-jo-2022-28.pdf", "portant composition de la commission chargée de réviser la grille salariale de la convention collective des entreprises de recherche et de production d'hydrocarbures", ["petrole"]],
    ["23162", "2024-10-22", "JO 2024-44", "https://sgg.cg/JO/2024/congo-jo-2024-44.pdf", "fixant la composition de la commission mixte paritaire chargée de réviser la grille salariale applicable au personnel des entreprises d'exploitation des hydrocarbures", ["petrole"]],
    ["23163", "2024-10-22", "JO 2024-44", "https://sgg.cg/JO/2024/congo-jo-2024-44.pdf", "fixant la composition de la commission mixte paritaire chargée de réviser la grille salariale applicable au personnel des entreprises des services pétroliers", ["petrole"]],
    ["23164", "2024-10-22", "JO 2024-44", "https://sgg.cg/JO/2024/congo-jo-2024-44.pdf", "fixant la composition de la commission mixte paritaire chargée de négocier la grille salariale applicable au personnel de la Société nouvelle des ciments du Congo (Sonocc)", ["industrie"]],
    ["22706", "2024-10-17", "JO 2024-44", "https://sgg.cg/JO/2024/congo-jo-2024-44.pdf", "fixant la composition de la commission mixte paritaire chargée de négocier la convention collective applicable au personnel du secteur médical privé", ["sante"]],
    ["6614", "2023-05-30", "JO 2023-23", "https://sgg.cg/textes-officiels/arretes/2023/congo-arrete-2023-6614.pdf", "portant composition de la commission mixte paritaire chargée de l'examen et de la conclusion d'une nouvelle convention collective des auxiliaires de transports, terminaux à containers et assimilés", ["transport"]],
    ["14531", "2023-11-14", "JO 2023-48", "https://sgg.cg/textes-officiels/arretes/2023/congo-arrete-2023-14531.pdf", "portant nomination des membres de la commission mixte chargée de la négociation de la convention collective spécifique aux sociétés de catering pétrolier", ["hotellerie", "petrole"]],
    ["14532", "2023-11-14", "JO 2023-48", "https://sgg.cg/textes-officiels/arretes/2023/congo-arrete-2023-14532.pdf", "portant nomination des membres de la commission mixte chargée de la révision de la grille salariale de la convention collective de la société de raffinage", ["petrole"]],
    ["62", "2025-01-29", "JO 2025-06", "https://sgg.cg/JO/2025/congo-jo-2025-06.pdf", "portant nomination des membres de la commission mixte paritaire chargée de la révision de la grille salariale de la société agricole de raffinage industriel du sucre du Congo (SARIS Congo)", ["agriculture"]],
    ["1278", "2025-05-23", "JO 2025-22", "https://sgg.cg/textes-officiels/arretes/2025/congo-arrete-2025-1278.pdf", "portant nomination des membres de la commission mixte paritaire chargée de l'élaboration de la convention collective des travailleurs de l'Agence nationale de l'aviation civile (ANAC)", ["transport"]],
    ["14401", "2014-09-09", "JO 2014-38", "https://sgg.cg/JO/2014/congo-jo-2014-38.pdf", "portant composition de la commission mixte paritaire chargée de réviser la convention collective sectorielle du bâtiment, des travaux publics et des activités connexes", ["btp"]],
    ["11746", "2014-07-29", "JO 2014-32", "https://sgg.cg/JO/2014/congo-jo-2014-32.pdf", "portant composition de la commission mixte paritaire chargée de réviser la convention collective des entreprises des services pétroliers", ["petrole"]],
  ] as const).map(([n, d, jo, url, objet, sect]): TexteReglementaire => ({
    id: `arrete-${n}-${d.slice(0, 4)}`, titre: `Arrêté n°${n} du ${new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })} ${objet}`,
    numero: n, nature: "arrete", emetteur: "Ministère en charge du Travail", date_signature: d, reference_jo: jo,
    secteurs: [...sect], portee: "sectorielle", statut: "en_vigueur", sources: [sgg(url)],
    resume: `Arrêté de procédure : ${objet}.`, articles: [], fiabilite: "verifie",
    a_verifier: ["Intitulé, date et référence JO relevés dans l'index officiel sgg.cg ; contenu du JO non téléchargeable."],
  })),
];

/** Dispositions légales générales applicables à toutes les entreprises. */
export const AVANTAGES_LEGAUX: Avantage[] = [
  {
    id: "legal-smig", convention_id: null, texte_id: "decret-2024-2762", type: "salaire_minimum", libelle: "SMIG mensuel",
    conditions: "Tout salarié relevant du Code du travail, à compter du 1er janvier 2025. Les minima conventionnels inférieurs doivent être relevés.",
    montant: 70400, article: "Décret n°2024-2762", fiabilite: "non_verifie",
    note: "Montant annoncé par le compte rendu officiel du Conseil des ministres du 8 novembre 2024 ; texte du décret au JO non relu.",
  },
  {
    id: "legal-cnss-pension", convention_id: null, texte_id: "cnss-taux-cleiss", type: "cotisation", libelle: "CNSS — pensions (vieillesse, invalidité, décès)",
    conditions: "Salaire brut plafonné.", taux: "8 % employeur + 4 % salarié", plafond: "1 200 000 FCFA / mois", article: "Fiche CLEISS", fiabilite: "non_verifie",
  },
  {
    id: "legal-cnss-pf", convention_id: null, texte_id: "cnss-taux-cleiss", type: "cotisation", libelle: "CNSS — prestations familiales",
    conditions: "Part patronale.", taux: "10,03 % employeur", plafond: "600 000 FCFA / mois", article: "Fiche CLEISS (taux d'origine : décret n°82-177)", fiabilite: "non_verifie",
  },
  {
    id: "legal-cnss-at", convention_id: null, texte_id: "cnss-taux-cleiss", type: "cotisation", libelle: "CNSS — accidents du travail et maladies professionnelles",
    conditions: "Part patronale.", taux: "2,25 % employeur", plafond: "600 000 FCFA / mois", article: "Fiche CLEISS", fiabilite: "non_verifie",
  },
  {
    id: "legal-camu", convention_id: null, texte_id: "decret-2024-133", type: "cotisation", libelle: "CAMU — assurance maladie universelle (salariés)",
    conditions: "Salariés du secteur privé.", taux: "4,55 % employeur + 2,27 % salarié", plafond: "600 000 FCFA / mois (selon le CLEISS)",
    article: "Décret n°2024-133", fiabilite: "non_verifie", note: "Taux repris de sources secondaires (presse économique, CLEISS) ; décret au JO 2024-20 non relu.",
  },
];

/** Sources secondaires utiles à l'historique (non utilisées pour des montants). */
export const TEXTES_SECONDAIRES: TexteReglementaire[] = [
  {
    id: "presse-enseignement-prive-2025", titre: "Appel de la Direction départementale du Travail de Brazzaville à l'élaboration d'une convention collective de l'enseignement privé (juin 2025)",
    nature: "autre", emetteur: "Presse (Panoramik Actu)", date_publication: "2025-06", secteurs: ["enseignement"], portee: "sectorielle", statut: "a_verifier",
    sources: [presse("Panoramik Actu", "https://panoramik-actu.com")], resume: "Constat : aucune convention collective propre à l'enseignement privé n'a été retrouvée ; l'administration du travail en appelle une.",
    articles: [], fiabilite: "non_verifie",
  },
];
