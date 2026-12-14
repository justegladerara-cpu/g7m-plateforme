import type { Avantage, Classification, Convention, Grille, LigneGrille, TexteReglementaire } from "../types";
import { oarh } from "./sources";

const C = "banques";
const T = "cc-banques-2011";
const POINT = 805;

export const textes: TexteReglementaire[] = [{
  id: T, titre: "Convention collective des travailleurs des banques, assurances et assureurs-conseils (juin 2011)",
  nature: "convention_collective", emetteur: "APEC, APSACO, AAC ; CSTC, CSC, COSYLAC, FESYTRABAC",
  date_signature: "2011-06", date_effet: "2011-06-01", secteurs: ["banque"], portee: "sectorielle", statut: "en_vigueur",
  sources: [oarh("2021/06/Convention-Collective-des-Banques-Congo-cLEAN.pdf")],
  resume: "Remplace la convention du 24 novembre 1990 (art. 3) ; entrée en vigueur le 1er juin 2011 (art. 4). Annexe I : classification (personnel de service, personnel de banque et d'assurance : travailleurs, gradés, cadres, hors classe). Annexe II : grille indiciaire ; la valeur du point passe de 700 à 805 FCFA (+15 %).",
  articles: [
    { ref: "Art. 37", titre: "Avancement", contenu: "Avancement d'échelon tous les 24 mois." },
    { ref: "Art. 50", titre: "Prime d'ancienneté", contenu: "7 % du minimum de la catégorie après 2 ans, +1 % par an jusqu'à 15 ans, +2 % par an à partir de la 16e année, 40 % au maximum." },
    { ref: "Annexe II", titre: "Grille", contenu: "Salaire minimum = indice × valeur du point (805 FCFA)." },
  ],
  fiabilite: "verifie",
  a_verifier: ["Date d'effet de la valeur du point de 805 FCFA non précisée dans l'annexe.", "Indices de la classe VIII (3e échelon), des classes IX, X et hors classe absents (page 27 vierge)."],
}];

export const convention: Convention = {
  id: C, nom: "Banques et assurances", intitule_officiel: "Convention collective des banques, assurances et assureurs-conseils (juin 2011)", secteurs: ["banque"], texte_id: T,
  date_signature: "2011-06", date_effet: "2011-06-01",
  champ_application: "Établissements de crédit, compagnies d'assurance et assureurs-conseils exerçant au Congo.",
  parties: ["APEC", "APSACO", "AAC", "CSTC", "CSC", "COSYLAC", "FESYTRABAC"], statut: "en_vigueur", convention_paie: "Banques et assurances",
  structure: "Grille indiciaire : catégories 3 à 9 (personnel de service et travailleurs de banque-assurance) puis classes I à X (gradés et cadres) et hors classe ; salaire = indice × valeur du point.",
  textes_lies: [], remarques: ["Valeur du point : 805 FCFA (ancien point : 700 FCFA)."], fiabilite: "verifie",
};

type Def = { groupe: string; categorie: string; classe?: string; def: string; emplois: string[]; indices: (number | null)[] };
const DEFS: Def[] = [
  { groupe: "Personnel de service", categorie: "Catégorie 3", def: "Personnel de service, catégorie 3.", emplois: ["Cuisinier", "Chauffeur", "Standardiste", "Téléphoniste", "Surveillant d'installation", "Gardien concierge"], indices: [95, 105] },
  { groupe: "Personnel de service", categorie: "Catégorie 4", def: "Personnel de service, catégorie 4.", emplois: ["Électricien", "Plombier", "Peintre", "Mécanicien", "Standardiste qualifié"], indices: [115, 125] },
  { groupe: "Personnel de service", categorie: "Catégorie 5", def: "Personnel de service, catégorie 5.", emplois: ["Chef de garage", "Maître d'hôtel", "Chef d'équipe"], indices: [135, 145] },
  { groupe: "Personnel de service", categorie: "Catégorie 6", def: "Personnel de service, catégorie 6.", emplois: ["Contremaître"], indices: [155, 165] },
  { groupe: "Personnel de service", categorie: "Catégorie 7", def: "Personnel de service, catégorie 7.", emplois: ["Titulaire du BEMT"], indices: [175, 185] },
  { groupe: "Personnel de service", categorie: "Catégorie 8", def: "Agents de maîtrise du personnel de service.", emplois: [], indices: [195, 205, 215, 225, 235] },
  { groupe: "Personnel de service", categorie: "Catégorie 9", def: "Définition non donnée par le texte.", emplois: [], indices: [245, 255, 265, 275, 285] },
  { groupe: "Banque-assurance — A. Travailleurs", categorie: "Catégorie 3", def: "Travailleurs de banque et d'assurance, catégorie 3.", emplois: [], indices: [95, 105] },
  { groupe: "Banque-assurance — A. Travailleurs", categorie: "Catégorie 4", def: "Travailleurs, catégorie 4.", emplois: ["Dactylographe", "Téléphoniste", "Standardiste", "Trieur / compteur de billets", "Guichetier", "Titulaire du CEPE"], indices: [115, 125] },
  { groupe: "Banque-assurance — A. Travailleurs", categorie: "Catégorie 5", def: "Travailleurs, catégorie 5.", emplois: ["Opérateur d'exploitation", "Sténodactylo sans diplôme", "Agent des archives / économat", "Contrôleur de tri de billets", "Opérateur sur ordinateur", "Aide vérificateur", "Aide tarificateur", "Mécanographe"], indices: [135, 145] },
  { groupe: "Banque-assurance — A. Travailleurs", categorie: "Catégorie 6", def: "Travailleurs, catégorie 6.", emplois: ["Sténodactylo / sténotypiste / télexiste", "Manipulateur payeur / guichetier payeur", "Dactylo de secrétariat", "Titulaire du BEMT / BEMG"], indices: [155, 165] },
  { groupe: "Banque-assurance — A. Travailleurs", categorie: "Catégorie 7", def: "Travailleurs, catégorie 7.", emplois: ["Sténodactylo titulaire du BEP secrétariat", "Manipulateur de très bonne classe"], indices: [175, 185] },
  { groupe: "Banque-assurance — B. Gradés", categorie: "Gradés", classe: "Classe I", def: "Gradés, classe I.", emplois: ["Secrétaire / technicien bureautique", "Titulaire du BEMT banque ou assurances", "Bachelier", "Rédacteur", "Vérificateur", "Tarificateur"], indices: [200, 215, 230] },
  { groupe: "Banque-assurance — B. Gradés", categorie: "Gradés", classe: "Classe II", def: "Gradés, classe II.", emplois: ["Pupitreur", "Encadrement de section", "Programmeur système"], indices: [245, 260, 275] },
  { groupe: "Banque-assurance — B. Gradés", categorie: "Gradés", classe: "Classe III", def: "Gradés, classe III.", emplois: ["Titulaire du BP banque / assurances (IIA, Tunis)", "DUT / BTS / DEUG"], indices: [290, 305, 320] },
  { groupe: "Banque-assurance — B. Gradés", categorie: "Gradés", classe: "Classe IV", def: "Gradés, classe IV.", emplois: ["Analyste-programmeur", "Technicien supérieur d'exploitation", "Diplômé de l'ENAS"], indices: [335, 350, 365] },
  { groupe: "Banque-assurance — B. Gradés", categorie: "Gradés", classe: "Classe V", def: "Gradés, classe V.", emplois: ["Licence / maîtrise", "ITB", "IIA", "3e cycle (DEA, DESS, doctorat, CHEA)"], indices: [380, 395, 410] },
  { groupe: "Banque-assurance — C. Cadres", categorie: "Cadres", classe: "Classe VI", def: "Cadres, classe VI.", emplois: ["Analyste concepteur"], indices: [425, 440, 455] },
  { groupe: "Banque-assurance — C. Cadres", categorie: "Cadres", classe: "Classe VII", def: "Cadres, classe VII.", emplois: ["Ingénieur système", "Fondé de pouvoir / inspecteur d'assurances", "Ingénieur concepteur"], indices: [470, 485, 500] },
  { groupe: "Banque-assurance — C. Cadres", categorie: "Cadres", classe: "Classe VIII", def: "Cadres, classe VIII.", emplois: ["Chef de projet"], indices: [515, 530, null] },
  { groupe: "Banque-assurance — C. Cadres", categorie: "Cadres", classe: "Classe IX", def: "Cadres dirigeants.", emplois: [], indices: [null] },
  { groupe: "Banque-assurance — C. Cadres", categorie: "Cadres", classe: "Classe X", def: "Cadres dirigeants.", emplois: [], indices: [null] },
  { groupe: "Banque-assurance — D. Hors classe", categorie: "Hors classe", def: "Hors classe (5 échelons).", emplois: [], indices: [null, null, null, null, null] },
];

const slug = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const classifications: Classification[] = [];
const lignes: LigneGrille[] = [];
DEFS.forEach((d, i) => {
  d.indices.forEach((ind, k) => {
    const id = `${C}-${slug(d.groupe.split(" — ")[0] + "-" + (d.classe || d.categorie))}-e${k + 1}`;
    classifications.push({
      id, convention_id: C, rang: i * 10 + k, groupe: d.groupe, categorie: d.categorie, classe: d.classe, echelon: `Échelon ${k + 1}`,
      indice: ind ?? undefined, definition: d.def, emplois: k === 0 ? d.emplois : [], conditions_acces: k > 0 ? "Avancement d'échelon tous les 24 mois (art. 37)." : undefined,
      source_ref: "Convention de juin 2011, Annexes I et II", fiabilite: ind == null ? "non_retrouve" : "verifie",
    });
    lignes.push(ind == null
      ? { classification_id: id, montant: null, fiabilite: "non_retrouve", note: "Indice absent du document." }
      : { classification_id: id, montant: ind * POINT, indice: ind, fiabilite: "verifie", note: `${ind} × ${POINT} FCFA (règle de l'annexe II)` });
  });
});

export const grilles: Grille[] = [{
  id: "banques-2011", convention_id: C, texte_id: T, intitule: "Grille indiciaire — Annexe II (point à 805 FCFA)",
  date_effet: undefined, statut: "en_vigueur", mode: "indice_point", valeur_point: POINT, periodicite: "mensuel",
  source_ref: "Convention de juin 2011, Annexe II", lignes, fiabilite: "verifie",
  remarques: ["Montant = indice × 805 FCFA, calcul prescrit par l'annexe (pas d'estimation).", "Date d'effet de la valeur du point non précisée : à confirmer.", "Catégorie 3 (95 × 805 = 76 475 FCFA) au-dessus du SMIG 2025."],
}];

const art = (a: string) => `Convention de juin 2011, art. ${a}`;
export const avantages: Avantage[] = [
  { id: "bq-anc", convention_id: C, texte_id: T, type: "anciennete", libelle: "Prime d'ancienneté", conditions: "Sur le minimum de la catégorie.", taux: "7 % après 2 ans, +1 %/an jusqu'à 15 ans, +2 %/an dès la 16e année, 40 % maximum", bareme: [...Array.from({ length: 14 }, (_, i) => [i + 2, i + 7] as [number, number]), ...Array.from({ length: 10 }, (_, i) => [i + 16, Math.min(40, 20 + 2 * (i + 1))] as [number, number])], unite_bareme: "%", article: art("50"), fiabilite: "verifie", note: "Paliers de 16 ans et plus déduits de la règle « +2 % par an » à partir de 20 % à 15 ans." },
  { id: "bq-diplome", convention_id: C, texte_id: T, type: "diplome", libelle: "Prime de diplôme", conditions: "Pas de cumul.", taux: "Cat. A (DEM) 8 500 ; B (études secondaires) 12 500 ; C (supérieur) 22 500 FCFA", article: art("52"), fiabilite: "verifie" },
  { id: "bq-logement", convention_id: C, texte_id: T, type: "logement", libelle: "Indemnité de logement", conditions: "Travailleur non logé.", taux: "20 % du salaire de base, minimum 40 000 FCFA", article: art("53"), fiabilite: "verifie" },
  { id: "bq-transport", convention_id: C, texte_id: T, type: "transport", libelle: "Indemnité de transport", conditions: "Minimum mensuel ; véhicule personnel 60 000 ; deux-roues 15 000.", montant: 35000, article: art("55"), fiabilite: "verifie" },
  { id: "bq-fin", convention_id: C, texte_id: T, type: "fin_annee", libelle: "Gratification de fin d'année", conditions: "1 an de présence ; prorata.", taux: "Au moins le dernier salaire mensuel brut", article: art("56"), fiabilite: "verifie" },
  { id: "bq-install", convention_id: C, texte_id: T, type: "autre", libelle: "Prime d'installation", conditions: "Selon les cas prévus.", taux: "2 mois de salaire brut", article: art("59"), fiabilite: "verifie" },
  { id: "bq-licenc", convention_id: C, texte_id: T, type: "licenciement", libelle: "Indemnité de licenciement", conditions: "Après 1 an ; salaire brut moyen des 12 derniers mois.", taux: "Par année : 1,5 mois (ans 1-3), 2,5 mois (4-10), 3,5 mois (11-15), 4,5 mois (> 15) ; 40 mois maximum", article: art("27"), fiabilite: "verifie" },
  { id: "bq-retraite", convention_id: C, texte_id: T, type: "depart_retraite", libelle: "Indemnité de fin de carrière", conditions: "Départ à la retraite ; bonification de 3 échelons 2 ans avant la retraite.", taux: "3 mois de brut par tranche de 5 ans de présence", article: art("29"), fiabilite: "verifie" },
  { id: "bq-deces", convention_id: C, texte_id: T, type: "deces", libelle: "Décès du travailleur", conditions: "Indemnité de licenciement si 1 an de présence.", taux: "+ 75 000 FCFA par enfant", article: art("31"), fiabilite: "verifie" },
  { id: "bq-salleforte", convention_id: C, texte_id: T, type: "risque", libelle: "Travail en sous-sol ou salle forte", conditions: "Sortie ½ h plus tôt et 1 mois de congé ; indemnité fixée par accord.", montant: null, article: art("39"), fiabilite: "non_retrouve", note: "Montant renvoyé à un accord." },
  { id: "bq-conges-anc", convention_id: C, texte_id: T, type: "conges_anciennete", libelle: "Congés supplémentaires d'ancienneté", conditions: "Jours ajoutés au congé légal.", bareme: [[5, 5], [10, 8], [15, 10], [20, 12], [25, 14], [30, 16]], unite_bareme: "jours", article: art("41"), fiabilite: "verifie" },
  { id: "bq-enfants", convention_id: C, texte_id: T, type: "permissions", libelle: "Congé pour enfants malades", conditions: "Par an.", taux: "9 jours (2 enfants) ; 12 jours (3 et plus)", article: art("43"), fiabilite: "verifie" },
  { id: "bq-perm", convention_id: C, texte_id: T, type: "permissions", libelle: "Permissions exceptionnelles", conditions: "20 jours par an au maximum.", taux: "Mariage 7 j ; mariage d'un enfant 3 j ; d'un frère 1 j ; décès conjoint/enfant 10 j ; père/mère 8 j ; autre parent 3 j ; accouchement 4 j ; baptême 2 j ; communion 1 j ; déménagement 3 j", article: art("44"), fiabilite: "verifie" },
  { id: "bq-sante", convention_id: C, texte_id: T, type: "maladie", libelle: "Frais médicaux et hospitalisation", conditions: "Travailleur et famille.", taux: "100 % travailleur ; 90 % famille (urgences) ; hospitalisation 100 %", article: art("46-47"), fiabilite: "verifie" },
  { id: "bq-hs", convention_id: C, texte_id: T, type: "heures_sup", libelle: "Heures supplémentaires", conditions: "Renvoi à la réglementation (décret n°78-360).", article: art("49"), fiabilite: "verifie" },
  { id: "bq-essai", convention_id: C, texte_id: T, type: "essai", libelle: "Rémunération pendant l'essai", conditions: "Salaire de la catégorie d'embauche.", article: "Convention de juin 2011", fiabilite: "verifie" },
];
