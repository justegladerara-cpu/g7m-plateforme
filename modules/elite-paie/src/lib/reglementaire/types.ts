/**
 * Base réglementaire et salariale du Congo : types partagés client / serveur.
 * Règle de saisie : aucune valeur n'est estimée. Une donnée absente des sources est « non_retrouve »,
 * une donnée lue sur une source fragile (scan, OCR, site secondaire) reste « non_verifie » tant
 * qu'un humain ne l'a pas contrôlée sur l'original.
 */

/** Statut juridique d'un texte. */
export type StatutTexte = "en_vigueur" | "modifie" | "abroge" | "a_verifier";
/** Fiabilité d'une donnée extraite. */
export type Fiabilite = "verifie" | "non_verifie" | "non_retrouve";
/** Officiel : JO, SGG, administration, texte signé et déposé. Secondaire : presse, blog, éditeur privé, OCR d'un site tiers. */
export type TypeSource = "officiel" | "secondaire";

export type NatureTexte =
  | "loi" | "ordonnance" | "decret" | "arrete" | "circulaire" | "code"
  | "convention_collective" | "avenant" | "accord" | "proces_verbal" | "grille" | "autre";

export interface Source {
  /** Organisme ou site qui diffuse le document. */
  nom: string;
  type: TypeSource;
  url?: string;
  /** Fichier PDF conservé dans la bibliothèque locale (dossier bibliotheque/pdf). */
  fichier?: string;
  /** Date de consultation (AAAA-MM-JJ). */
  consulte_le?: string;
}

export interface Article {
  ref: string;
  titre: string;
  /** Résumé fidèle ou citation courte ; jamais de chiffre absent du texte. */
  contenu: string;
}

export interface Secteur {
  id: string;
  nom: string;
  description: string;
  /** Conventions identifiées pour ce secteur (ids). */
  conventions: string[];
  /** Constat de la recherche (convention non retrouvée, négociation en cours…). */
  constat?: string;
}

export interface TexteReglementaire {
  id: string;
  titre: string;
  numero?: string;
  nature: NatureTexte;
  emetteur: string;
  date_signature?: string;
  date_publication?: string;
  date_effet?: string;
  /** Référence de publication, ex. « JO 2024-51 ». */
  reference_jo?: string;
  secteurs: string[];
  /** "tous" = texte de portée générale. */
  portee: "generale" | "sectorielle" | "entreprise";
  statut: StatutTexte;
  sources: Source[];
  resume: string;
  articles: Article[];
  /** Textes que celui-ci modifie, abroge ou complète (ids). */
  modifie?: string[];
  abroge?: string[];
  /** Textes qui modifient ou abrogent celui-ci (ids). */
  modifie_par?: string[];
  abroge_par?: string[];
  fiabilite: Fiabilite;
  /** Points à contrôler sur l'original. */
  a_verifier?: string[];
}

export interface Convention {
  id: string;
  nom: string;
  intitule_officiel: string;
  secteurs: string[];
  /** Texte (TexteReglementaire) de la convention. */
  texte_id: string;
  date_signature?: string;
  date_effet?: string;
  champ_application: string;
  parties: string[];
  statut: StatutTexte;
  /** Nom de la convention dans les paramètres de paie d'Elite Paie (src/lib/conventions.ts), si elle y existe. */
  convention_paie?: string;
  /** Hiérarchie : comment se lit la classification. */
  structure: string;
  /** Avenants, PV de grille, arrêtés liés (ids de textes). */
  textes_lies: string[];
  remarques: string[];
  fiabilite: Fiabilite;
}

export interface Classification {
  id: string;
  convention_id: string;
  /** Ordre d'affichage dans la hiérarchie (croissant = plus élevé). */
  rang: number;
  /** Filière / collège : ouvriers et employés, maîtrise, cadres, personnel de service… */
  groupe: string;
  categorie: string;
  classe?: string;
  niveau?: string;
  echelon?: string;
  coefficient?: number;
  indice?: number;
  /** Définition de la catégorie (qualification). */
  definition: string;
  /** Emplois et métiers cités par le texte. */
  emplois: string[];
  conditions_acces?: string;
  source_ref: string;
  fiabilite: Fiabilite;
}

export interface LigneGrille {
  classification_id: string;
  /** Montant mensuel en FCFA, null si non retrouvé. */
  montant: number | null;
  indice?: number;
  fiabilite: Fiabilite;
  note?: string;
}

export interface Grille {
  id: string;
  convention_id: string;
  texte_id: string;
  intitule: string;
  date_effet?: string;
  date_fin?: string;
  statut: StatutTexte;
  /** montant : la source donne les montants ; indice_point : salaire = indice × valeur du point fixée par le texte. */
  mode: "montant" | "indice_point";
  valeur_point?: number;
  periodicite: "mensuel" | "horaire";
  source_ref: string;
  conditions?: string;
  lignes: LigneGrille[];
  fiabilite: Fiabilite;
  remarques: string[];
}

export type TypeAvantage =
  | "anciennete" | "logement" | "transport" | "deplacement" | "risque" | "responsabilite" | "rendement"
  | "qualification" | "diplome" | "heures_sup" | "licenciement" | "depart_retraite" | "preavis" | "conges"
  | "conges_anciennete" | "permissions" | "nature" | "fin_annee" | "panier" | "deces" | "maladie" | "maternite"
  | "essai" | "salaire_minimum" | "cotisation" | "impot" | "autre";

export interface Avantage {
  id: string;
  /** null = disposition légale ou réglementaire de portée générale. */
  convention_id: string | null;
  texte_id: string;
  type: TypeAvantage;
  libelle: string;
  conditions: string;
  taux?: string;
  montant?: number | null;
  plafond?: string;
  /** Paliers [années, valeur] quand le texte fixe un barème. */
  bareme?: [number, number][];
  unite_bareme?: "%" | "jours" | "mois";
  article: string;
  fiabilite: Fiabilite;
  note?: string;
}

export const STATUT_LABEL: Record<StatutTexte, string> = {
  en_vigueur: "En vigueur", modifie: "Modifié", abroge: "Abrogé", a_verifier: "À vérifier",
};
export const FIABILITE_LABEL: Record<Fiabilite, string> = {
  verifie: "Vérifié", non_verifie: "Non vérifié", non_retrouve: "Non retrouvé",
};
export const NATURE_LABEL: Record<NatureTexte, string> = {
  loi: "Loi", ordonnance: "Ordonnance", decret: "Décret", arrete: "Arrêté", circulaire: "Circulaire", code: "Code",
  convention_collective: "Convention collective", avenant: "Avenant", accord: "Accord", proces_verbal: "Procès-verbal",
  grille: "Grille salariale", autre: "Autre",
};
export const TYPE_AVANTAGE_LABEL: Record<TypeAvantage, string> = {
  anciennete: "Prime d'ancienneté", logement: "Prime / indemnité de logement", transport: "Indemnité de transport",
  deplacement: "Indemnité de déplacement", risque: "Prime de risque", responsabilite: "Prime de responsabilité",
  rendement: "Prime de rendement", qualification: "Prime de qualification", diplome: "Prime de diplôme",
  heures_sup: "Heures supplémentaires", licenciement: "Indemnité de licenciement", depart_retraite: "Indemnité de départ à la retraite",
  preavis: "Préavis", conges: "Congés payés", conges_anciennete: "Congés supplémentaires d'ancienneté",
  permissions: "Permissions exceptionnelles", nature: "Avantages en nature", fin_annee: "Gratification / prime de fin d'année",
  panier: "Prime de panier", deces: "Décès", maladie: "Maladie", maternite: "Maternité", essai: "Période d'essai",
  salaire_minimum: "Salaire minimum", cotisation: "Cotisations sociales", impot: "Impôts et taxes sur salaires", autre: "Autre avantage",
};
