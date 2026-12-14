/**
 * Glossaire affiché dans les infobulles et le panneau d'aide.
 * Définitions volontairement générales : les taux et plafonds applicables sont ceux saisis
 * dans Mon entreprise › Paramètres de paie, jamais codés ici.
 */
export const GLOSSAIRE = {
  masse: { terme: "Masse salariale", def: "Total des salaires bruts versés sur la période, primes et indemnités imposables comprises." },
  cout: { terme: "Coût employeur", def: "Salaire brut augmenté des charges patronales (CNSS employeur, TUS, autres contributions). C'est ce que le salarié coûte réellement à l'entreprise." },
  brut: { terme: "Salaire brut", def: "Rémunération avant retenues : salaire de base, sursalaire, primes, heures supplémentaires et avantages imposables." },
  net: { terme: "Net à payer", def: "Montant versé au salarié : brut moins les retenues sociales et fiscales, les avances et les acomptes, plus les indemnités non imposables." },
  imposable: { terme: "Brut imposable", def: "Part du brut soumise à l'ITS, après les abattements prévus par les paramètres de paie." },
  base: { terme: "Salaire de base", def: "Salaire fixé au contrat pour la durée normale de travail, avant primes. Il ne peut être inférieur au minimum de la catégorie ni au SMIG." },
  coefficient: { terme: "Coefficient", def: "Indice attribué à un emploi dans la grille de la convention collective. Il détermine, avec la valeur du point, le salaire minimum de l'emploi." },
  categorie: { terme: "Catégorie professionnelle", def: "Niveau de classification de l'emploi dans la convention collective (ouvriers et employés, agents de maîtrise, cadres). Elle conditionne notamment la durée de la période d'essai." },
  echelon: { terme: "Échelon", def: "Subdivision d'une catégorie, généralement liée à l'expérience ou à l'ancienneté, qui fait progresser le salaire minimum." },
  its: { terme: "ITS", def: "Impôt sur les traitements et salaires. Retenu à la source sur le salaire imposable selon un barème progressif par tranches, calculé par part (situation familiale et enfants à charge)." },
  cnss: { terme: "CNSS", def: "Caisse nationale de sécurité sociale. Elle reçoit les cotisations salariales et patronales (pensions, prestations familiales, risques professionnels), déclarées et payées chaque mois." },
  camu: { terme: "CAMU", def: "Caisse d'assurance maladie universelle. La contribution de solidarité s'applique au-delà d'un seuil ; les cotisations à la caisse ne s'ajoutent que si l'entreprise est immatriculée." },
  tus: { terme: "TUS", def: "Taxe unique sur les salaires, à la charge de l'employeur. Son taux dépend du régime fiscal de l'entreprise (droit commun, secteur pétrolier, zone économique spéciale…)." },
  tol: { terme: "TOL", def: "Taxe d'occupation des locaux, retenue sur le salaire selon un forfait mensuel défini dans les paramètres." },
  anciennete: { terme: "Prime d'ancienneté", def: "Pourcentage du salaire de base qui augmente avec les années de service, selon le barème de la convention collective appliquée." },
  parts: { terme: "Parts fiscales", def: "Quotient familial utilisé pour l'ITS : il dépend de la situation matrimoniale et du nombre d'enfants à charge, dans la limite du plafond paramétré." },
  essai: { terme: "Période d'essai", def: "Période au début du contrat pendant laquelle chaque partie peut rompre librement. Sa durée dépend de la catégorie et de la convention ; elle peut être renouvelée une fois par écrit." },
  ohada: { terme: "Comptabilité OHADA", def: "Écritures de paie établies selon le plan comptable SYSCOHADA (comptes 42 personnel, 43 organismes sociaux, 44 État, 66 charges de personnel)." },
  das: { terme: "DAS", def: "Déclaration annuelle des salaires : récapitulatif, par salarié, des rémunérations et retenues de l'année." },
} as const;

export type TermeId = keyof typeof GLOSSAIRE;
