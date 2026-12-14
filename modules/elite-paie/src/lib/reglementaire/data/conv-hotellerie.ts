import type { Avantage, Classification, Convention, Grille, TexteReglementaire } from "../types";
import { oarh, unicongo } from "./sources";

const C = "hotellerie";
const T = "cc-hotellerie-2010";

export const textes: TexteReglementaire[] = [
  {
    id: T, titre: "Convention collective de l'Hôtellerie, du Catering pétrolier et assimilés (révision du 1er mars 2010)",
    nature: "convention_collective", emetteur: "UNICONGO ; syndicats de l'hôtellerie (FESYTRHAT-CSC, SPTH…), commission présidée par le Directeur départemental du Travail",
    date_signature: "2010-03-01", date_publication: "2010-03-30", date_effet: "2010-03-31", secteurs: ["hotellerie"], portee: "sectorielle", statut: "en_vigueur",
    sources: [oarh("2022/11/Convention-Collective-de-lHotellerie-et-Assimiles.pdf"), unicongo("2024/02/Convention-Collective-Hotellerie-et-Catering.pdf")],
    resume: "Révision de l'édition n°01-1990 (dépôt du 18 octobre 1990, dénoncée en 2009). Signée à Pointe-Noire le 1er mars 2010, déposée au greffe du tribunal du travail de Pointe-Noire le 30 mars 2010 (n°04/TT-2010) et applicable à toute la branche à partir du 31 mars 2010 (art. 3). Annexe I : barème des salaires ; Annexe II : classification professionnelle (12 catégories, 3 échelons).",
    articles: [
      { ref: "Art. 52", titre: "Détermination du salaire", contenu: "Le salaire de chaque catégorie et échelon est fixé ou modifié par une commission mixte paritaire, par avenants." },
      { ref: "Art. 53", titre: "Jeunes travailleurs", contenu: "Abattement de 15 % (16-17 ans) et 10 % (17-18 ans), sans descendre sous le SMIG ; pas d'abattement pour les titulaires du BET, BEPE ou plus." },
      { ref: "Art. 72", titre: "Catering on shore / off shore", contenu: "Primes minimales propres au catering (mer, roulement, risque, éloignement, plate-forme, rendement, compensation, transport, nuit, responsabilité…)." },
    ],
    fiabilite: "verifie",
    a_verifier: ["Annexe III spécifique au catering pétrolier et gazier (UNICONGO) non encore exploitée.", "Montants de la prime de traduction (art. 65) et des petits diplômes (art. 64) illisibles sur le scan."],
  },
];

export const convention: Convention = {
  id: C, nom: "Hôtellerie et catering", intitule_officiel: "Convention collective de l'Hôtellerie et assimilés (1er mars 2010)", secteurs: ["hotellerie"], texte_id: T,
  date_signature: "2010-03-01", date_effet: "2010-03-31",
  champ_application: "Toute la branche de l'hôtellerie, de la restauration, du catering pétrolier et des activités assimilées.",
  parties: ["UNICONGO", "FESYTRHAT-CSC", "Syndicat professionnel des travailleurs de l'hôtellerie (SPTH)"], statut: "en_vigueur",
  convention_paie: "Hôtellerie et catering",
  structure: "Collèges exécution (cat. 1-5), maîtrise (6-7), cadres (8-11), hors classe (12) ; 3 échelons : à l'embauche, après 2 ans de service, après 5 ans dans la catégorie.",
  textes_lies: ["arrete-14531-2023"],
  remarques: ["Grille de 2010 : catégories 1 à 4 entièrement et 5 (éch. 1) inférieures au SMIG de 70 400 FCFA en vigueur depuis 2025 — le SMIG s'applique.", "Aucun avenant de grille postérieur à 2010 n'a été retrouvé."],
  fiabilite: "verifie",
};

const CATS: { groupe: string; def: string; e1: string[] }[] = [
  { groupe: "Exécution", def: "Manœuvres ordinaires", e1: ["Apprenti nouvellement recruté", "Manœuvre exerçant une activité manuelle (2e échelon)"] },
  { groupe: "Exécution", def: "Manœuvres spécialisés", e1: ["Gardien", "Veilleur de nuit", "Manœuvre"] },
  { groupe: "Exécution", def: "Aides professionnels", e1: ["Plongeur", "Bagagiste", "Employé buanderie, lingerie, pressing", "Valet", "Femme de chambre", "Commis bar-restaurant", "Planton", "Cabinier", "Jardinier", "Commis cuisinier", "Commis room service", "Commis pâtissier", "Liftier"] },
  { groupe: "Exécution", def: "Travailleurs spécialisés", e1: ["Opérateur de saisie informatique", "Chauffeur", "Barman", "Réceptionniste marchandises", "Magasinier", "Aide contrôleur", "Repasseur", "Piscinier", "Sommelier", "Voiturier", "Caviste", "Réceptionniste ne parlant pas anglais", "Aide-soignante", "Standardiste", "Caissier", "Buandier", "Électricien", "Chef de rang"] },
  { groupe: "Exécution", def: "Travailleurs qualifiés", e1: ["Secrétaire informatique", "Agent qualifié caissier point de vente", "Aide-comptable", "Maître-nageur", "Disquaire", "Chauffeur mécanicien", "Sous-chef de partie", "Chef buandier", "Chef pressing", "Réceptionniste parlant anglais", "Maître d'hôtel point de vente", "Chef cabinier", "Responsable blanchisserie", "Cuisinier junior", "Gérant point de vente", "Agent technique de santé", "Cuisinier", "Boulanger", "Pâtissier", "Buandier catering"] },
  { groupe: "Maîtrise", def: "Travailleurs hautement qualifiés — agents de maîtrise", e1: ["Adjoint au chef d'entretien", "Chef standardiste", "Responsable buanderie, pressing, lingerie", "Cuisinier senior responsable d'une cuisine annexe", "Assistant maître d'hôtel", "Acheteur", "Chef de brigade réception", "Assistante gouvernante", "Boulanger pâtissier", "Transitaire", "Cuisinier pâtissier"] },
  { groupe: "Maîtrise", def: "Travailleurs techniques supérieurs", e1: ["Économe", "Chef d'entretien", "Contrôleur des coûts", "Contrôleur des recettes", "Chef pâtissier", "Chef des bars", "Chef de sécurité", "Chef de réservation", "Chef de réception", "Responsable room service", "Infirmière diplômée d'État", "Informaticien", "Chef de partie", "Assistant comptable"] },
  { groupe: "Cadres", def: "Cadres", e1: ["Gouvernante", "Caissier principal", "Secrétaire de direction", "Comptable", "Second chef de cuisine", "Cuisinier gérant", "Cadre informaticien", "Maître d'hôtel"] },
  { groupe: "Cadres", def: "Cadres de conception", e1: ["Chef comptable", "Chef de réception bilingue", "Responsable de vente", "Chef de cuisine", "Chef du personnel", "Camp boss", "Chef d'entretien ou de maintenance", "Gouvernante générale"] },
  { groupe: "Cadres", def: "Cadres supérieurs", e1: ["Directeur adjoint (hébergement, restauration, financier, administration et personnel, technique, commercial)", "Médecin"] },
  { groupe: "Cadres", def: "Cadres de direction", e1: ["Directeur (hébergement, restauration, financier, administration et personnel, technique, commercial)"] },
  { groupe: "Hors classe", def: "Hors classe", e1: ["Secrétaire général", "Directeur d'exploitation", "Directeur général adjoint"] },
];
const ROMAIN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
const NB_ECH = (cat: number) => (cat === 12 ? 1 : cat === 11 ? 2 : 3);
const ECH = ["1er échelon (embauche)", "2e échelon (2 ans de service)", "3e échelon (5 ans dans la catégorie)"];
const cid = (cat: number, e: number) => `${C}-c${cat}-e${e}`;

export const classifications: Classification[] = CATS.flatMap((x, i) => {
  const cat = i + 1;
  return Array.from({ length: NB_ECH(cat) }, (_, k): Classification => ({
    id: cid(cat, k + 1), convention_id: C, rang: cat * 10 + k, groupe: x.groupe, categorie: `Catégorie ${ROMAIN[i]} — ${x.def}`,
    echelon: cat === 12 ? undefined : ECH[k], definition: k === 0 ? x.def : `${x.def} : ${ECH[k]}.`, emplois: k === 0 ? x.e1 : [],
    conditions_acces: k === 1 ? "Expérience de 2 ans de service." : k === 2 ? "5 ans d'ancienneté dans la catégorie." : undefined,
    source_ref: "Convention du 1er mars 2010, Annexe II", fiabilite: "verifie",
  }));
});

/** Annexe I (page 36 du scan), lu visuellement. */
const G: number[][] = [
  [54936, 56026, 57116], [58206, 60604, 63874], [61476, 64746, 66381], [68016, 71613, 74937],
  [77826, 83712, 85674], [87636, 90906, 95811], [102024, 106602, 109218], [112488, 117066, 122952],
  [128838, 134724, 138321], [141918, 143989, 146060], [148131, 158758], [169386],
];

export const grilles: Grille[] = [{
  id: "hotellerie-2010", convention_id: C, texte_id: T, intitule: "Barème des salaires — Annexe I (2010)",
  date_effet: "2010-03-31", statut: "en_vigueur", mode: "montant", periodicite: "mensuel",
  source_ref: "Convention du 1er mars 2010, Annexe I", fiabilite: "verifie",
  lignes: G.flatMap((v, i) => v.map((m, k) => ({ classification_id: cid(i + 1, k + 1), montant: m, fiabilite: "verifie" as const }))),
  remarques: ["Plusieurs montants sont inférieurs au SMIG 2025 (70 400 FCFA) : le SMIG prévaut.", "La catégorie XI n'a que 2 échelons et la catégorie XII un seul montant."],
}];

const art = (a: string) => `Convention du 1er mars 2010, art. ${a}`;
export const avantages: Avantage[] = [
  { id: "hot-anc", convention_id: C, texte_id: T, type: "anciennete", libelle: "Prime d'ancienneté", conditions: "Majoration du salaire de la catégorie et de l'échelon.", taux: "5 % après 2 ans, +1 % par an dès la 3e année, 30 % maximum", bareme: Array.from({ length: 26 }, (_, i) => [i + 2, i + 5] as [number, number]), unite_bareme: "%", article: art("55"), fiabilite: "verifie", note: "Lecture : 5 % à 2 ans puis +1 point par année, soit 30 % atteint à 27 ans." },
  { id: "hot-panier", convention_id: C, texte_id: T, type: "panier", libelle: "Prime de panier", conditions: "Prolongation exceptionnelle de l'horaire empêchant le repas ; remplaçable par un repas.", montant: 2000, article: art("56"), fiabilite: "verifie", note: "Par jour, minimum." },
  { id: "hot-repas", convention_id: C, texte_id: T, type: "nature", libelle: "Prime de repas", conditions: "Due à tout travailleur ; remplaçable par un repas fourni.", montant: 12000, article: art("57"), fiabilite: "verifie", note: "Par mois." },
  { id: "hot-transport", convention_id: C, texte_id: T, type: "transport", libelle: "Prime de transport", conditions: "Non due si l'employeur assure le transport ; transport assuré après 22 h.", montant: 15000, article: art("58"), fiabilite: "verifie", note: "Par mois." },
  { id: "hot-caisse-p", convention_id: C, texte_id: T, type: "responsabilite", libelle: "Prime de caisse principale", conditions: "Responsabilité de caisse.", montant: 15000, article: art("60"), fiabilite: "verifie" },
  { id: "hot-caisse-s", convention_id: C, texte_id: T, type: "responsabilite", libelle: "Prime de caisse secondaire", conditions: "Responsabilité de caisse.", montant: 10000, article: art("60"), fiabilite: "verifie" },
  { id: "hot-velomoteur", convention_id: C, texte_id: T, type: "transport", libelle: "Prime d'utilisation de vélomoteur personnel (planton)", conditions: "Selon l'emploi.", montant: 15000, article: art("61"), fiabilite: "verifie" },
  { id: "hot-voiture", convention_id: C, texte_id: T, type: "transport", libelle: "Prime d'utilisation de voiture personnelle", conditions: "Service commandé.", montant: 50000, article: art("61"), fiabilite: "verifie" },
  { id: "hot-risque", convention_id: C, texte_id: T, type: "risque", libelle: "Prime de risque", conditions: "Travailleurs des services techniques.", montant: 10000, article: art("61"), fiabilite: "verifie" },
  { id: "hot-fin", convention_id: C, texte_id: T, type: "fin_annee", libelle: "Prime de fin d'année", conditions: "1 an de service continu et présent au 31 décembre ; prorata en cas de licenciement économique ; réductible en cas de sanction.", taux: "1 mois de salaire de base", article: art("62"), fiabilite: "verifie" },
  { id: "hot-depl", convention_id: C, texte_id: T, type: "deplacement", libelle: "Indemnité de déplacement", conditions: "Déplacement de service sans mutation.", taux: "5 × (1 repas), 7 × (2 repas), 10 × (2 repas + couchage) le salaire horaire de la catégorie", article: art("63"), fiabilite: "verifie" },
  { id: "hot-langues", convention_id: C, texte_id: T, type: "qualification", libelle: "Majoration pour langues étrangères", conditions: "Emploi exigeant une langue étrangère.", taux: "Rédaction 12 000 FCFA par langue et par mois ; traduction : montant illisible", article: art("65"), fiabilite: "non_verifie" },
  { id: "hot-diplome", convention_id: C, texte_id: T, type: "diplome", libelle: "Majoration pour diplômes", conditions: "Petits diplômes (BET, BEP, BEPC, BTH) et diplômes supérieurs ; pas de cumul.", montant: null, article: art("64"), fiabilite: "non_retrouve", note: "Montants illisibles sur le scan." },
  { id: "hot-hs", convention_id: C, texte_id: T, type: "heures_sup", libelle: "Heures supplémentaires", conditions: "Au-delà de la durée légale ; non payées aux cadres qui les font librement.", taux: "25 % jour ; 50 % nuit, repos hebdomadaire ou férié ; 100 % nuit du repos hebdomadaire ou férié", article: art("42"), fiabilite: "verifie" },
  { id: "hot-ferie", convention_id: C, texte_id: T, type: "heures_sup", libelle: "Heures normales des jours fériés", conditions: "Travail un jour férié.", taux: "25 % de jour ; 50 % de nuit", article: art("43"), fiabilite: "verifie" },
  { id: "hot-licenc", convention_id: C, texte_id: T, type: "licenciement", libelle: "Indemnité de licenciement", conditions: "2 ans de service continu ; salaire global mensuel moyen des 12 derniers mois.", taux: "Par année : 50 % (ans 1-5), 60 % (6-10), 70 % (au-delà de 10)", article: art("30"), fiabilite: "verifie" },
  { id: "hot-compression", convention_id: C, texte_id: T, type: "licenciement", libelle: "Licenciement pour compression", conditions: "Après 1 an de présence.", taux: "55 % du salaire global mensuel moyen par année", article: art("30"), fiabilite: "verifie" },
  { id: "hot-retraite", convention_id: C, texte_id: T, type: "depart_retraite", libelle: "Indemnité de cessation d'activité (retraite)", conditions: "Selon l'ancienneté dans l'entreprise.", taux: "4 mois de brut (5-10 ans), 6 (10-15), 8 (15-20), +1 mois tous les 2 ans au-delà de 20 ans", article: art("32"), fiabilite: "verifie" },
  { id: "hot-conges-anc", convention_id: C, texte_id: T, type: "conges_anciennete", libelle: "Congés supplémentaires d'ancienneté", conditions: "Jours ouvrables ajoutés au congé légal.", bareme: [[3, 2], [5, 4], [10, 7], [15, 9], [20, 11], [25, 13]], unite_bareme: "jours", article: art("48"), fiabilite: "non_verifie", note: "Le palier de 5 ans (4 jours) est partiellement lisible." },
  { id: "hot-perm", convention_id: C, texte_id: T, type: "permissions", libelle: "Permissions exceptionnelles", conditions: "15 jours par an au maximum.", taux: "Accouchement de l'épouse 4 j ; retrait de deuil 4 j ; décès descendant/ascendant direct 3 j ; baptême 2 j ; déménagement du fait de l'employeur 3 j ; autres durées illisibles", article: art("46"), fiabilite: "non_verifie" },
  { id: "hot-sante", convention_id: C, texte_id: T, type: "maladie", libelle: "Hospitalisation et frais pharmaceutiques", conditions: "En attendant un régime national d'assurance maladie.", taux: "50 % des frais d'hospitalisation du travailleur ; 50 % des frais pharmaceutiques", article: art("68-69"), fiabilite: "verifie" },
  { id: "hot-catering", convention_id: C, texte_id: T, type: "autre", libelle: "Primes communes du catering on shore / off shore (minimums mensuels)", conditions: "Travailleurs du catering.", taux: "Mer ou chantier 15 000 ; roulement 15 000 ; risque 8 000 ; éloignement/isolement 9 000 ; plate-forme 9 000 ; rendement 4 000 ; compensation 14 000 ; transport 5 000 FCFA", article: art("72"), fiabilite: "verifie" },
  { id: "hot-catering-spec", convention_id: C, texte_id: T, type: "responsabilite", libelle: "Primes spécifiques du catering", conditions: "Selon le poste.", taux: "Forfait HS 0 à 50 000/mois ; expatriation 2 500/jour ; nuit 6 000/mois ; responsabilité chef de cuisine 50 000 et camp boss 75 000/mois ; objectif 0 à 150 000/mois", article: art("72"), fiabilite: "verifie" },
];
