// Réglages métier de la plateforme G7M.

// Pièces du module caisse. « requis » = nombre de validations distinctes de la Direction.
export const TYPES = {
  DD: { nom: 'Demande de décaissement / état de besoin', court: 'Demande de décaissement', requis: (m, p) => (m >= p.seuil_double_signature ? 2 : 1), execution: true },
  PJM: { nom: 'Bon de pièce justificative manquante', court: 'Pièce manquante', requis: () => 1 },
  ARR: { nom: "Fiche d'arrêté de caisse", court: 'Arrêté de caisse', requis: () => 1 },
  RBQ: { nom: 'Bordereau de remise en banque (Ecobank)', court: 'Remise en banque', requis: () => 1, execution: true },
  RCL: { nom: 'Reçu de paiement client', court: 'Reçu client', requis: () => 0 },
  BTC: { nom: 'Bordereau de transmission de pièces au comptable externe', court: 'Transmission au comptable', requis: () => 0 },
};

// Comptes SYSCOHADA proposés pour les sorties (demandes de décaissement).
export const COMPTES_SORTIE = [
  ['6055', 'Fournitures de bureau'],
  ['6042', 'Carburant et lubrifiants'],
  ['6051', 'Eau et électricité'],
  ['6047', 'Petit matériel et outillage'],
  ['6181', 'Transport et déplacements'],
  ['6241', 'Entretien et réparations'],
  ['6281', 'Téléphone et internet'],
  ['6324', 'Honoraires'],
  ['6384', 'Missions et réceptions'],
  ['6388', 'Autres frais divers'],
  ['641', 'Impôts et taxes'],
  ['661', 'Salaires et primes du personnel'],
  ['421', 'Avance au personnel'],
  ['401', 'Règlement fournisseur'],
];

// Origines possibles d'une entrée en caisse saisie directement.
export const COMPTES_ENTREE = [
  ['585', 'Approvisionnement depuis la banque (Ecobank)'],
  ['421', "Remboursement d'avance par un employé"],
  ['4621', "Apport de l'associé"],
  ['758', 'Produits divers'],
];

export const DROITS = {
  admin: 'Administrateur (comptes et paramètres)',
  valider: 'Direction (DG / DGA) : valide et signe les pièces',
  coordination: 'Coordonnateur administratif : consultation et contrôle de caisse',
  'compta.saisie': 'Comptabilité : saisie (comptable)',
  'compta.lecture': 'Comptabilité : consultation seule (comptable externe, contrôle)',
};
// Anciens noms de droits, convertis automatiquement.
export const DROITS_ANCIENS = { 'caisse.saisie': 'compta.saisie', 'caisse.lecture': 'compta.lecture' };

export const DEPARTEMENTS = [
  'Direction générale',
  'Direction générale adjointe',
  'Service Comptabilité',
  'Assistante de Direction',
  'Coordination administrative',
  'Opérations et chantiers',
  'Comptable externe',
];
