// Plan de comptes SYSCOHADA révisé (Acte uniforme OHADA relatif au droit comptable, 2017) : comptes utilisés par G7M.
// La liste est complétable dans Paramètres > Plan de comptes (sous-comptes à 6 chiffres et plus).
export const PLAN = [
  // Classe 1 : ressources durables
  ['101', 'Capital social'], ['1013', 'Capital souscrit, appelé, versé, non amorti'], ['111', 'Réserve légale'],
  ['118', 'Autres réserves'], ['121', 'Report à nouveau créditeur'], ['129', 'Report à nouveau débiteur'],
  ['131', 'Résultat net : bénéfice'], ['139', 'Résultat net : perte'], ['162', 'Emprunts auprès des établissements de crédit'],
  ['165', 'Dépôts et cautionnements reçus'], ['166', 'Intérêts courus'], ['168', 'Autres emprunts et dettes'],
  // Classe 2 : actif immobilisé
  ['211', 'Frais de développement'], ['213', 'Logiciels et sites internet'], ['222', 'Terrains nus'],
  ['231', 'Bâtiments industriels, agricoles, administratifs et commerciaux'], ['234', 'Aménagements, agencements et installations'],
  ['241', 'Matériel et outillage industriel et commercial'], ['2441', 'Matériel de bureau'], ['2444', 'Mobilier de bureau'],
  ['2442', 'Matériel informatique'], ['245', 'Matériel de transport'], ['248', 'Autres matériels et mobiliers'],
  ['275', 'Dépôts et cautionnements versés'],
  ['2813', 'Amortissements des logiciels et sites internet'], ['2831', 'Amortissements des bâtiments'],
  ['2834', 'Amortissements des aménagements et installations'], ['2841', 'Amortissements du matériel et outillage'],
  ['28441', 'Amortissements du matériel de bureau'], ['28442', 'Amortissements du matériel informatique'],
  ['28444', 'Amortissements du mobilier de bureau'], ['2845', 'Amortissements du matériel de transport'],
  ['2848', 'Amortissements des autres matériels'],
  // Classe 3 : stocks
  ['311', 'Marchandises'], ['321', 'Matières premières'], ['331', 'Matières consommables'], ['335', 'Emballages'],
  // Classe 4 : tiers
  ['401', 'Fournisseurs, dettes en compte'], ['4011', 'Fournisseurs'], ['408', 'Fournisseurs, factures non parvenues'],
  ['409', 'Fournisseurs débiteurs (avances et acomptes versés)'],
  ['411', 'Clients'], ['4111', 'Clients'], ['416', 'Créances clients litigieuses ou douteuses'], ['418', 'Clients, produits à recevoir'],
  ['419', 'Clients créditeurs (avances et acomptes reçus)'],
  ['421', 'Personnel, avances et acomptes'], ['422', 'Personnel, rémunérations dues'], ['425', 'Représentants du personnel'],
  ['428', 'Personnel, charges à payer et produits à recevoir'],
  ['431', 'Sécurité sociale (CNSS)'], ['438', 'Organismes sociaux, charges à payer'],
  ['441', 'État, impôt sur les bénéfices'], ['442', 'État, autres impôts et taxes'], ['4431', 'TVA facturée sur ventes'],
  ['4432', 'TVA facturée sur prestations de services'], ['444', 'État, TVA due ou crédit de TVA'], ['4441', 'État, TVA due'],
  ['4449', 'État, crédit de TVA à reporter'], ['4452', 'TVA récupérable sur achats'], ['4454', 'TVA récupérable sur services extérieurs'],
  ['447', 'État, impôts retenus à la source (ITS, retenues)'], ['449', 'État, créances et dettes diverses'],
  ['462', 'Associés, comptes courants'], ['4621', 'Associés, comptes courants'], ['471', 'Débiteurs et créditeurs divers'],
  ['476', 'Charges constatées d’avance'], ['477', 'Produits constatés d’avance'],
  ['481', 'Fournisseurs d’investissements'],
  // Classe 5 : trésorerie
  ['513', 'Chèques à encaisser'], ['514', 'Chèques à l’encaissement'], ['521', 'Banques locales'], ['5211', 'Ecobank Congo'],
  ['531', 'Établissements financiers et assimilés (Mobile Money)'], ['571', 'Caisse siège social'], ['585', 'Virements de fonds'],
  ['588', 'Autres virements internes'],
  // Classe 6 : charges des activités ordinaires
  ['601', 'Achats de marchandises'], ['602', 'Achats de matières premières'], ['604', 'Achats stockés de matières et fournitures consommables'],
  ['6042', 'Matières combustibles (carburant, lubrifiants)'], ['6047', 'Fournitures d’atelier et petit outillage'],
  ['605', 'Autres achats'], ['6051', 'Fournitures non stockables : eau'], ['6052', 'Fournitures non stockables : électricité'],
  ['6053', 'Fournitures non stockables : autres énergies'], ['6054', 'Fournitures d’entretien non stockables'],
  ['6055', 'Fournitures de bureau non stockables'], ['6056', 'Achats de petit matériel et outillage'],
  ['6057', 'Achats d’études et prestations de services'], ['608', 'Achats d’emballages'],
  ['611', 'Transports sur achats'], ['612', 'Transports sur ventes'], ['613', 'Transports pour le compte de tiers'],
  ['614', 'Transports du personnel'], ['618', 'Autres frais de transport'], ['6181', 'Voyages et déplacements'],
  ['621', 'Sous-traitance générale'], ['622', 'Locations et charges locatives'], ['6222', 'Locations de bâtiments'],
  ['6223', 'Locations de matériels et outillages'], ['624', 'Entretien, réparations et maintenance'],
  ['6241', 'Entretien et réparations des biens immobiliers'], ['6242', 'Entretien et réparations des biens mobiliers'],
  ['625', 'Primes d’assurance'], ['626', 'Études, recherches et documentation'], ['627', 'Publicité, publications, relations publiques'],
  ['628', 'Frais de télécommunications'], ['6281', 'Frais de téléphone'], ['6283', 'Frais d’internet'],
  ['631', 'Frais bancaires'], ['6311', 'Frais sur titres'], ['6313', 'Locations de coffres'], ['6318', 'Autres frais bancaires'],
  ['632', 'Rémunérations d’intermédiaires et de conseils'], ['6324', 'Honoraires'], ['6325', 'Frais d’actes et de contentieux'],
  ['633', 'Frais de formation du personnel'], ['637', 'Rémunérations de personnel extérieur à l’entité'],
  ['638', 'Autres charges externes'], ['6381', 'Frais de recrutement du personnel'], ['6383', 'Réceptions'],
  ['6388', 'Autres charges externes diverses'], ['6384', 'Missions'], ['641', 'Impôts et taxes directs'], ['6411', 'Impôts fonciers et taxes annexes'],
  ['6412', 'Patentes, licences et taxes annexes'], ['6413', 'Taxes sur appointements et salaires (TUS)'],
  ['645', 'Impôts et taxes indirects'], ['646', 'Droits d’enregistrement'], ['647', 'Pénalités et amendes fiscales'],
  ['648', 'Autres impôts et taxes'], ['658', 'Charges diverses'],
  ['661', 'Rémunérations directes versées au personnel national'], ['6611', 'Appointements, salaires et commissions'],
  ['6612', 'Primes et gratifications'], ['6613', 'Congés payés'], ['663', 'Indemnités forfaitaires versées au personnel'],
  ['664', 'Charges sociales'], ['6641', 'Charges sociales sur rémunération du personnel national (CNSS)'],
  ['668', 'Autres charges sociales'], ['671', 'Intérêts des emprunts'], ['674', 'Autres intérêts'],
  ['681', 'Dotations aux amortissements d’exploitation'], ['6812', 'Dotations aux amortissements des immobilisations incorporelles'],
  ['6813', 'Dotations aux amortissements des immobilisations corporelles'],
  ['691', 'Dotations aux provisions d’exploitation'],
  // Classe 7 : produits des activités ordinaires
  ['701', 'Ventes de marchandises'], ['705', 'Travaux facturés'], ['706', 'Services vendus'], ['7061', 'Prestations de services'],
  ['7062', 'Location de personnel'], ['7063', 'Location de véhicules et matériels'], ['707', 'Produits accessoires'],
  ['754', 'Produits des cessions d’immobilisations'], ['758', 'Produits divers'], ['771', 'Intérêts de prêts'],
  ['781', 'Transferts de charges d’exploitation'], ['791', 'Reprises de provisions d’exploitation'],
  // Classe 8 : autres charges et produits (hors activités ordinaires)
  ['812', 'Valeurs comptables des cessions d’immobilisations corporelles'], ['822', 'Produits des cessions d’immobilisations corporelles'],
  ['831', 'Charges hors activités ordinaires'], ['841', 'Produits hors activités ordinaires'],
  ['891', 'Impôts sur les bénéfices de l’exercice'],
];

export const JOURNAUX = [
  ['CA', 'Caisse siège (Direction)', 'caisse', '571'],
  ['BQ1', 'Ecobank Congo, agence Lumumba', 'banque', '5211'],
  ['VT', 'Ventes', 'ventes', null],
  ['AC', 'Achats', 'achats', null],
  ['OD', 'Opérations diverses', 'od', null],
  ['AN', 'À-nouveaux', 'an', null],
];

export const MODES_PAIEMENT = [
  ['especes', 'Espèces'], ['cheque', 'Chèque'], ['virement', 'Virement bancaire'],
  ['mobile_money', 'Mobile Money'], ['carte', 'Carte bancaire'], ['autre', 'Autre'],
];

// Circuits de validation par défaut : reprennent exactement les règles déjà en place (note de service sur la caisse).
// n = nombre de validations distinctes de la Direction (DG / DGA) ; coord = visa préalable du Coordonnateur administratif.
export const CIRCUITS_DEFAUT = {
  DD: { paliers: [{ min: 0, n: 1 }, { min: 50000, n: 2 }], coord: false },
  PJM: { paliers: [{ min: 0, n: 1 }], coord: false },
  ARR: { paliers: [{ min: 0, n: 1 }], coord: false },
  RBQ: { paliers: [{ min: 0, n: 1 }], coord: false },
  RCL: { paliers: [{ min: 0, n: 0 }], coord: false },
  BTC: { paliers: [{ min: 0, n: 0 }], coord: false },
  FAC: { paliers: [{ min: 0, n: 1 }], coord: false },
  FF: { paliers: [{ min: 0, n: 1 }, { min: 50000, n: 2 }], coord: false },
  OD: { paliers: [{ min: 0, n: 0 }], coord: false },
};
export const NOMS_CIRCUITS = {
  DD: 'Demande de décaissement', PJM: 'Pièce justificative manquante', ARR: 'Arrêté de caisse', RBQ: 'Remise en banque',
  RCL: 'Reçu de paiement', BTC: 'Bordereau de transmission', FAC: 'Facture client (émission)', FF: 'Facture fournisseur',
  OD: 'Écriture manuelle (opération diverse)',
};
