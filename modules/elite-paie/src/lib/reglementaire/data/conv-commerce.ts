import type { Avantage, Classification, Convention, Grille, TexteReglementaire } from "../types";
import { oarh, sgg, unicongo } from "./sources";

const C = "commerce";
const SRC_CC = [oarh("2021/06/CONVENTION-COLLECTIVE-DU-COMMERCE-1.pdf"), unicongo("2024/02/Convention-Collective-Commerce.pdf")];
const SRC_2024 = [unicongo("2025/11/Protocole-daccord-Grille-salariale-du-05-Avril-2024.pdf"), sgg("https://sgg.cg/JO/2024/congo-jo-2024-16.pdf")];

export const textes: TexteReglementaire[] = [
  {
    id: "cc-commerce-2011", titre: "Convention collective du Commerce de la République du Congo (révision du 3 août 2011)",
    nature: "convention_collective", emetteur: "Fédération du Commerce d'UNICONGO ; CSTC, CSC, COSYLAC, FESTRACOM",
    date_signature: "2011-08-03", date_effet: "2011-08-05", secteurs: ["commerce"], portee: "sectorielle", statut: "modifie",
    sources: SRC_CC,
    resume: "Convention révisée par la commission mixte paritaire (négociations du 18 mai au 3 août 2011). Déposée au greffe du tribunal du travail de Brazzaville le 4 août 2011 (n°06), applicable le lendemain du dépôt. Annexe I : classification (catégories 1 à 11). Annexe II : grille des salaires 2011 (hausses de 13 % pour les catégories 1 à 4, 12 % pour 5 à 7, 10 % au-delà).",
    articles: [
      { ref: "Art. 1-2", titre: "Champ d'application", contenu: "Entreprises exerçant une activité commerciale sur le territoire de la République du Congo ; l'activité principale détermine la convention applicable." },
      { ref: "Art. 15", titre: "Période d'essai", contenu: "1 mois (catégories 1 à 4), 2 mois (5 à 7), 3 mois (8 et plus) ; renouvellement compris, 6 mois au maximum." },
      { ref: "Art. 20", titre: "Préavis", contenu: "Mêmes durées que l'essai ; 2 jours par semaine pour chercher un emploi." },
      { ref: "Art. 41", titre: "Prime d'ancienneté", contenu: "2 % après 2 ans, +1 % par an à partir de la 3e année, plafonnée à 25 % jusqu'à 29 ans ; 30 % à partir de la 30e année." },
      { ref: "Art. 59", titre: "Avancement", contenu: "Avancement d'échelon possible tous les 2 ans." },
    ],
    modifie_par: ["pv-commerce-2024"], fiabilite: "verifie",
    a_verifier: ["Taux de majoration de la 2e tranche d'heures supplémentaires illisible sur le scan (art. 32)."],
  },
  {
    id: "pv-commerce-2024", titre: "Protocole d'accord de la commission mixte paritaire chargée de réviser la grille des salaires de la convention collective du Commerce du 3 août 2011 (16 octobre 2024)",
    numero: "Arrêté n°6191/MFPTSS-CAB du 5 avril 2024", nature: "accord", emetteur: "Commission mixte paritaire (UNICONGO ; COSYLAC, CSTC, CSC), présidée par le Directeur départemental du Travail de Brazzaville",
    date_signature: "2024-10-16", date_effet: "2025-01-01", secteurs: ["commerce"], portee: "sectorielle", statut: "en_vigueur",
    sources: SRC_2024,
    resume: "Réunie les 15 et 16 octobre 2024 en application de l'arrêté n°6191 du 5 avril 2024. Hausses : 12 % (catégories 1-2), 9 % (3-4), 7 % (5-7), 5 % (8-10). Prise d'effet : janvier 2025. Annexe III : nouvelle grille salariale.",
    articles: [{ ref: "Points 1 à 5", titre: "Décisions", contenu: "Augmentation de 12 % de la 1re à la 2e catégorie, 9 % de la 3e à la 4e, 7 % de la 5e à la 7e, 5 % de la 8e à la 10e ; prise d'effet janvier 2025." }],
    modifie: ["cc-commerce-2011"], fiabilite: "verifie",
  },
];

export const convention: Convention = {
  id: C, nom: "Commerce", intitule_officiel: "Convention collective du Commerce (3 août 2011)", secteurs: ["commerce"], texte_id: "cc-commerce-2011",
  date_signature: "2011-08-03", date_effet: "2011-08-05",
  champ_application: "Entreprises dont l'activité principale est commerciale, sur tout le territoire national (art. 1 et 2).",
  parties: ["Fédération du Commerce (UNICONGO)", "CSTC", "CSC", "COSYLAC", "FESTRACOM"], statut: "en_vigueur", convention_paie: "Commerce",
  structure: "11 catégories ; catégories 1 à 8 : un salaire de base de catégorie puis 4 échelons ; catégories 9 et 10 : montant unique ; catégorie 11 (directeur général) sans montant.",
  textes_lies: ["pv-commerce-2024", "arrete-6191-2024"],
  remarques: ["Grille 2011 : catégories 1 et 2 (base) inférieures au SMIG de 70 400 FCFA en vigueur depuis le 1er janvier 2025.", "Grille 2025 (protocole du 16 octobre 2024) : 1re catégorie à 71 000 FCFA."],
  fiabilite: "verifie",
};

const EMPLOIS: Record<number, { def: string; groupe: string; emplois: string[] }> = {
  1: { groupe: "Ouvriers et employés", def: "Manœuvre ordinaire.", emplois: ["Manœuvre ordinaire"] },
  2: { groupe: "Ouvriers et employés", def: "Travaux simples sans qualification.", emplois: ["Femme de ménage", "Coursier simple", "Gardiennage de jour / de nuit", "Technicien de surface", "Manœuvre de nettoyage, laveur de voiture", "Manœuvre de manutention", "Aides d'ouvriers"] },
  3: { groupe: "Ouvriers et employés", def: "Aides et agents d'exécution.", emplois: ["Gardiennage spécial (maître-chien)", "Manœuvre arrimeur / emballeur", "Agent d'entretien professionnel", "Aide employé de bureau", "Aide boucher / charcutier", "Aide vendeur", "Préparateur de commandes simples", "Pointeur", "Aide mécanicien / graisseur", "Aide professionnel électricien", "Agent de consigne"] },
  4: { groupe: "Ouvriers et employés", def: "Employés et aides professionnels.", emplois: ["Agent de sécurité chef d'équipe", "Accueil / standard / guichetier", "Chef manœuvre", "Aide frigoriste", "Vendeur simple", "Surveillant de magasin", "Employé d'entrepôt", "Aide magasinier", "Aide employé de bureau administratif ou comptable", "Réceptionniste / standardiste", "Archiviste simple", "Coursier / encaisseur", "Agent de transit / déclarant", "Chauffeur VL", "Aide traiteur / boucher (3 ans de pratique)", "Conducteur de machines de conditionnement", "Aide préparateur", "Peintre assistant", "Aide tôlier, aide sellier, aide soudeur, aide électricien", "Tourneur fraiseur débutant", "Ouvrier mécanographe", "Aide photographe, aide radiologue", "Aide carreleur, aide ascensoriste, aide plombier", "Jardinier simple", "Aide coiffeur"] },
  5: { groupe: "Ouvriers et employés", def: "Ouvriers et employés qualifiés.", emplois: ["Chef jardinier", "Chauffeur poids lourds (permis C/D)", "Chauffeur livreur", "Conducteur d'engin < 120 CV / cariste", "Vendeur qualifié", "Magasinier", "Pompiste", "Commis prospecteur", "Caissier", "Contremaître de transit", "Secrétaire bureautique", "Tôlier, sellier, soudeur, électricien", "Maintenance industrielle / frigoriste / ascensoriste", "Tourneur", "Maintenance informatique / électronicien", "Mécanicien / graisseur", "Photographe", "Plombier, carreleur", "Agent de sécurité incendie", "Jardinier paysagiste", "Coiffeur"] },
  6: { groupe: "Ouvriers et employés", def: "Ouvriers et employés spécialisés.", emplois: ["Vendeur spécialisé / chef de rayon qualifié", "Vendeur de pièces détachées", "Responsable de comptoir", "Boucher, traiteur, boulanger diplômé", "Gestionnaire de stock", "Responsable de boutique", "Prospecteur / attaché commercial", "Chef de ligne de caisse", "Guichetier caisse secondaire", "Agent marketing", "Employé transit / déclarant", "Assistant (comptable, de direction, RH)", "Secrétaire bilingue / de direction", "Agent de recouvrement", "Chauffeur porte-engin, grumier, grutier", "Ouvriers spécialisés (peintre, carrossier, sellier, soudeur, frigoriste, électricien auto ou général, tourneur, mécanicien confirmé)", "Menuisier", "Technicien de maintenance", "Couturier / tailleur", "Dessinateur", "Préparateur en pharmacie"] },
  7: { groupe: "Ouvriers et employés", def: "Chefs d'équipe et ouvriers hautement qualifiés.", emplois: ["Chef d'équipe / de chantier", "Chef magasinier", "Chef de rayon", "Responsable d'équipe de vente", "Chef boucher", "Chef de conditionnement / de cave", "Commercial", "Chef de guichet caisse principale", "Responsable de secrétariat", "Chef documentaliste", "Comptable adjoint", "Aide-soignant, aide laborantin, sage-femme assistante, délégué médical", "Transitaire", "Ouvriers hautement qualifiés", "Technicien supérieur de maintenance"] },
  8: { groupe: "Agents de maîtrise", def: "Agents de maîtrise et techniciens supérieurs.", emplois: ["Comptable", "Responsable administratif et financier", "Gestionnaire", "Responsable RH", "Responsable service commercial", "Chef de groupe / de secteur", "Responsable achats / stocks", "Contrôleur qualité HSE", "Chef d'atelier", "Ingénieur statisticien", "Technicien supérieur de laboratoire", "Radiologue, kinésithérapeute", "Infirmier diplômé d'État, sage-femme", "Technicien transit / logistique", "Ingénieurs maintenance / informaticiens, infographiste", "Chef de projet développement"] },
  9: { groupe: "Cadres", def: "Cadres.", emplois: ["Expert-comptable", "Chef ingénieur", "Chef d'agence / de centre / de base / de département", "Pharmacien", "Dentiste", "Médecin généraliste", "Contrôleur de gestion / auditeur"] },
  10: { groupe: "Cadres", def: "Directeurs de service, de secteur ou de filiale.", emplois: ["Directeur administratif et financier", "Directeur des ressources humaines", "Directeur des achats", "Directeur commercial", "Médecin spécialiste"] },
  11: { groupe: "Cadres", def: "Direction générale.", emplois: ["Directeur général"] },
};

const ECH = ["Base", "1er échelon", "2e échelon", "3e échelon", "4e échelon"];
const cid = (cat: number, e: number) => `${C}-c${cat}-${e === 0 ? "b" : "e" + e}`;

export const classifications: Classification[] = [];
for (let cat = 1; cat <= 11; cat++) {
  const n = cat <= 8 ? 5 : 1;
  for (let e = 0; e < n; e++) {
    const x = EMPLOIS[cat];
    classifications.push({
      id: cid(cat, e), convention_id: C, rang: cat * 10 + e, groupe: x.groupe, categorie: `${cat}e catégorie`.replace(/^1e/, "1re"),
      echelon: cat <= 8 ? ECH[e] : undefined, definition: x.def, emplois: x.emplois,
      conditions_acces: cat <= 8 && e > 0 ? "Avancement d'échelon possible tous les 2 ans (art. 59)." : undefined,
      source_ref: "Convention du 3 août 2011, Annexe I", fiabilite: "verifie",
    });
  }
}

/** Montants lus sur les scans (Annexe II 2011 ; Annexe III du protocole de 2024). Ordre : base, éch. 1 à 4. */
const G2011: Record<number, number[]> = {
  1: [63393, 64410, 65427, 66444, 67461], 2: [68478, 69676, 70874, 72071, 73269], 3: [74467, 75665, 76863, 78060, 79258],
  4: [80456, 84343, 88230, 92118, 96005], 5: [99008, 102189, 105370, 108550, 111194], 6: [114912, 118362, 121811, 125261, 128710],
  7: [132160, 139328, 146496, 153664, 160832], 8: [165000, 166320, 167640, 168920, 170280], 9: [171600], 10: [212300],
};
const G2025: Record<number, number[]> = {
  1: [71000, 72139, 73278, 74417, 75556], 2: [76695, 78037, 79379, 80720, 82061], 3: [81169, 82475, 83781, 85085, 86391],
  4: [87697, 91934, 96171, 100409, 104645], 5: [105939, 109342, 112746, 116149, 118978], 6: [122956, 126647, 130338, 134029, 137720],
  7: [141411, 149081, 156751, 164420, 172090], 8: [173250, 174636, 176022, 177366, 178794], 9: [180180], 10: [222915],
};
const lignes = (g: Record<number, number[]>) => [
  ...Object.entries(g).flatMap(([cat, v]) => v.map((m, e) => ({ classification_id: cid(Number(cat), e), montant: m, fiabilite: "verifie" as const }))),
  { classification_id: cid(11, 0), montant: null, fiabilite: "non_retrouve" as const, note: "Aucun montant fixé par la grille pour la 11e catégorie." },
];

export const grilles: Grille[] = [
  {
    id: "commerce-2011", convention_id: C, texte_id: "cc-commerce-2011", intitule: "Grille des salaires — Annexe II (2011)",
    date_effet: "2011-08-05", date_fin: "2024-12-31", statut: "modifie", mode: "montant", periodicite: "mensuel",
    source_ref: "Convention du 3 août 2011, Annexe II (pages 48-49 du scan)", lignes: lignes(G2011), fiabilite: "verifie",
    remarques: ["Remplacée à compter de janvier 2025 par la grille du protocole du 16 octobre 2024.", "Catégories 1 et 2 (base) inférieures au SMIG 2025."],
  },
  {
    id: "commerce-2025", convention_id: C, texte_id: "pv-commerce-2024", intitule: "Grille salariale — Annexe III du protocole du 16 octobre 2024",
    date_effet: "2025-01-01", statut: "en_vigueur", mode: "montant", periodicite: "mensuel",
    source_ref: "Protocole d'accord du 16 octobre 2024, Annexe III", lignes: lignes(G2025), fiabilite: "verifie",
    remarques: ["Prise d'effet indiquée : « Janvier 2025 ».", "Le protocole ne mentionne pas d'arrêté d'extension : vérifier son opposabilité aux entreprises non adhérentes."],
  },
];

const art = (a: string) => `Convention du 3 août 2011, art. ${a}`;
export const avantages: Avantage[] = [
  { id: "com-anc", convention_id: C, texte_id: "cc-commerce-2011", type: "anciennete", libelle: "Prime d'ancienneté", conditions: "Sur le salaire de base ; à partir de 2 ans de présence.", taux: "2 % après 2 ans, +1 %/an dès la 3e année, 25 % maximum jusqu'à 29 ans, 30 % à partir de 30 ans", bareme: [...Array.from({ length: 24 }, (_, i) => [i + 2, i + 2] as [number, number]), [30, 30]], unite_bareme: "%", article: art("41"), fiabilite: "verifie" },
  { id: "com-panier", convention_id: C, texte_id: "cc-commerce-2011", type: "panier", libelle: "Prime de panier", conditions: "Prolongation exceptionnelle de l'horaire empêchant le repas.", montant: 2000, article: art("42"), fiabilite: "verifie" },
  { id: "com-tenue", convention_id: C, texte_id: "cc-commerce-2011", type: "nature", libelle: "Indemnité d'entretien de tenue", conditions: "Port d'une tenue de travail.", montant: 1500, article: art("43"), fiabilite: "verifie", note: "Par mois." },
  { id: "com-caisse-p", convention_id: C, texte_id: "cc-commerce-2011", type: "responsabilite", libelle: "Prime de caisse principale", conditions: "Responsabilité d'une caisse principale.", montant: 30000, article: art("45"), fiabilite: "verifie", note: "Par mois." },
  { id: "com-caisse-s", convention_id: C, texte_id: "cc-commerce-2011", type: "responsabilite", libelle: "Prime de caisse secondaire", conditions: "Responsabilité d'une caisse secondaire.", montant: 15000, article: art("45"), fiabilite: "verifie", note: "Par mois." },
  { id: "com-fin", convention_id: C, texte_id: "cc-commerce-2011", type: "fin_annee", libelle: "Prime de fin d'année", conditions: "1 an de présence ; prorata en cas de départ.", taux: "1 mois de salaire de base", article: art("45"), fiabilite: "verifie" },
  { id: "com-velo", convention_id: C, texte_id: "cc-commerce-2011", type: "transport", libelle: "Indemnité d'utilisation de vélo", conditions: "Usage pour le service.", montant: 4000, article: art("45"), fiabilite: "verifie" },
  { id: "com-velomoteur", convention_id: C, texte_id: "cc-commerce-2011", type: "transport", libelle: "Indemnité d'utilisation de vélomoteur", conditions: "Usage pour le service.", montant: 10000, article: art("45"), fiabilite: "verifie" },
  { id: "com-vehicule", convention_id: C, texte_id: "cc-commerce-2011", type: "transport", libelle: "Indemnité d'utilisation de véhicule personnel", conditions: "Usage pour le service.", montant: 100000, article: art("45"), fiabilite: "verifie" },
  { id: "com-transport", convention_id: C, texte_id: "cc-commerce-2011", type: "transport", libelle: "Participation au transport", conditions: "Montant minimum mensuel.", montant: 25000, article: art("45"), fiabilite: "verifie" },
  { id: "com-logement", convention_id: C, texte_id: "cc-commerce-2011", type: "logement", libelle: "Indemnité de logement / commission", conditions: "Renvoi aux accords d'établissement.", montant: null, article: art("45"), fiabilite: "non_retrouve", note: "Aucun montant fixé par la convention." },
  { id: "com-depl", convention_id: C, texte_id: "cc-commerce-2011", type: "deplacement", libelle: "Indemnité de déplacement", conditions: "Déplacement de service.", taux: "5 × (1 repas), 9 × (2 repas), 12 × (2 repas + couchage) le salaire horaire minimum", article: art("45"), fiabilite: "verifie" },
  { id: "com-diplome", convention_id: C, texte_id: "cc-commerce-2011", type: "diplome", libelle: "Prime de diplôme", conditions: "BE à 1re partie du Bac / BEMT, BEP, BEPC, BET : 3 000 ; BAC : 4 500 ; DUT / BTS : 8 000 FCFA par mois.", taux: "3 000 / 4 500 / 8 000 FCFA", article: art("46"), fiabilite: "verifie" },
  { id: "com-langues", convention_id: C, texte_id: "cc-commerce-2011", type: "qualification", libelle: "Prime de langues étrangères", conditions: "Emploi exigeant une langue étrangère.", taux: "Traduction 5 000 ; rédaction 7 000 FCFA par langue et par mois", article: art("47"), fiabilite: "verifie" },
  { id: "com-hs", convention_id: C, texte_id: "cc-commerce-2011", type: "heures_sup", libelle: "Heures supplémentaires", conditions: "Au-delà de la durée légale.", taux: "10 % (5 premières heures de jour) ; taux de la tranche suivante illisible ; 50 % nuit ou jour de repos / férié ; 100 % nuit de repos / férié", article: art("32"), fiabilite: "non_verifie", note: "Un taux illisible sur le scan." },
  { id: "com-licenc", convention_id: C, texte_id: "cc-commerce-2011", type: "licenciement", libelle: "Indemnité de licenciement", conditions: "Après 18 mois de présence ; sur le salaire global mensuel moyen des 12 derniers mois.", taux: "Par année : 30 % (ans 1-6), 38 % (7-12), 44 % (13-20), 50 % (21 et plus)", article: art("21"), fiabilite: "verifie" },
  { id: "com-compression", convention_id: C, texte_id: "cc-commerce-2011", type: "licenciement", libelle: "Indemnité de licenciement pour compression", conditions: "Après 1 an de présence.", taux: "15 % du salaire global mensuel moyen par année", article: art("22"), fiabilite: "verifie" },
  { id: "com-retraite", convention_id: C, texte_id: "cc-commerce-2011", type: "depart_retraite", libelle: "Indemnité de départ à la retraite", conditions: "Selon l'ancienneté.", taux: "5 mois de salaire (< 10 ans) ; 7 mois (≥ 10 ans)", article: art("23"), fiabilite: "verifie" },
  { id: "com-maladie", convention_id: C, texte_id: "cc-commerce-2011", type: "maladie", libelle: "Indemnisation maladie", conditions: "Selon l'ancienneté ; suspension du contrat jusqu'à 6 mois.", taux: "< 12 mois : préavis ; 12 mois-5 ans : 1 mois plein ; 5-10 ans : 3 mois plein + 3 mois demi ; > 10 ans : 4 mois plein + 2 mois demi", article: art("24"), fiabilite: "verifie" },
  { id: "com-deces", convention_id: C, texte_id: "cc-commerce-2011", type: "deces", libelle: "Décès du travailleur", conditions: "Indemnité équivalente au licenciement si 1 an de présence ; frais funéraires pris en charge.", taux: "Cercueil 300 000 ; pompes funèbres 200 000 ; veillée 50 000 ; couronne 150 000 ; symbole religieux 35 000 ; assistance 100 000 FCFA", article: art("26"), fiabilite: "verifie" },
  { id: "com-maternite", convention_id: C, texte_id: "cc-commerce-2011", type: "maternite", libelle: "Congé de maternité", conditions: "15 semaines dont 9 après l'accouchement ; l'employeur verse la moitié du salaire ; 1 h d'allaitement par jour pendant 15 mois.", article: art("27"), fiabilite: "verifie" },
  { id: "com-perm", convention_id: C, texte_id: "cc-commerce-2011", type: "permissions", libelle: "Permissions exceptionnelles", conditions: "10 jours par an au maximum.", taux: "Mariage du salarié ou d'un enfant 4 j ; frère/sœur 3 j ; décès conjoint/descendant 10 j ; ascendant, frère, sœur 3 j ; accouchement de l'épouse 2 j ; déménagement 1 j", article: art("33"), fiabilite: "verifie" },
  { id: "com-conges-anc", convention_id: C, texte_id: "cc-commerce-2011", type: "conges_anciennete", libelle: "Congés supplémentaires d'ancienneté", conditions: "Jours ouvrables ajoutés au congé légal.", bareme: [[3, 3], [5, 5], [10, 6], [15, 8], [20, 9], [25, 10], [30, 15]], unite_bareme: "jours", article: art("35"), fiabilite: "verifie" },
  { id: "com-essai", convention_id: C, texte_id: "cc-commerce-2011", type: "essai", libelle: "Période d'essai", conditions: "Selon la catégorie.", taux: "1 mois (cat. 1-4), 2 mois (5-7), 3 mois (8 et +)", article: art("15"), fiabilite: "verifie" },
  { id: "com-preavis", convention_id: C, texte_id: "cc-commerce-2011", type: "preavis", libelle: "Préavis", conditions: "Durées identiques à l'essai ; 2 jours par semaine pour chercher un emploi.", article: art("20"), fiabilite: "verifie" },
  { id: "com-hospit", convention_id: C, texte_id: "cc-commerce-2011", type: "maladie", libelle: "Frais d'hospitalisation et de pharmacie", conditions: "Prise en charge par l'employeur.", taux: "Hospitalisation : 45 % salarié / 10 % ayants droit (1-50 salariés), 50 % / 15 % (> 50 salariés) ; pharmacie 35 %", article: art("52-53"), fiabilite: "verifie" },
];
