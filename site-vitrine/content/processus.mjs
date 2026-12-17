// Processus métiers présentés en animation interactive (page d'accueil et fiches).
// Les étapes décrivent la méthode de travail ; elles ne promettent ni délai ni résultat chiffré.

export const PROCESSUS = [
  { slug: 'mise-a-disposition', titre: 'Mise à disposition du personnel', icone: 'users', lien: '/services/mise-a-disposition-de-personnel/', etapes: [
    ['Demande', 'Vous décrivez le poste, l\'effectif, le site, la durée et les exigences HSE, par formulaire, téléphone ou WhatsApp.'],
    ['Étude du besoin', 'Nous précisons avec vous les compétences, les horaires, la rotation et les documents d\'accès au site.'],
    ['Identification des profils', 'Nous recherchons dans notre vivier les agents qui correspondent au poste et à l\'environnement de travail.'],
    ['Sélection', 'Vérification des qualifications, des attestations et des aptitudes, puis proposition des profils retenus.'],
    ['Mise à disposition', 'Contrats, équipements de protection et accueil sur site : les agents sont présentés à votre responsable.'],
    ['Suivi', 'Pointages, remplacements et points réguliers avec vous pendant toute la mission.'],
  ] },
  { slug: 'recrutement', titre: 'Recrutement', icone: 'search', lien: '/carrieres/processus-de-recrutement/', etapes: [
    ['Expression du besoin', 'Définition du poste, des missions, du profil et des conditions proposées.'],
    ['Analyse du profil', 'Étude des CV reçus et du vivier au regard des compétences demandées.'],
    ['Sélection', 'Présélection des candidats et vérification des diplômes et attestations.'],
    ['Entretien', 'Entretiens individuels et, selon le poste, évaluation des compétences techniques.'],
    ['Validation', 'Présentation des candidats retenus et validation finale avec vous.'],
    ['Intégration', 'Accueil, documents administratifs et prise de poste accompagnée.'],
  ] },
  { slug: 'intervention', titre: 'Intervention industrielle', icone: 'hard', lien: '/services/travaux-et-maintenance/', etapes: [
    ['Demande', 'Vous exposez le besoin : nature des travaux, lieu, contraintes d\'accès et délai souhaité.'],
    ['Étude technique', 'Visite ou étude des plans, analyse des risques et définition du mode opératoire.'],
    ['Préparation', 'Équipe, matériel, consommables, permis de travail et documents de sécurité.'],
    ['Intervention', 'Réalisation des travaux par une équipe encadrée, dans le respect des règles du site.'],
    ['Contrôle', 'Vérifications, essais et levée des réserves avec votre responsable.'],
    ['Livraison', 'Remise de l\'ouvrage, du rapport d\'intervention et des documents de fin de travaux.'],
  ] },
  { slug: 'projet-informatique', titre: 'Projet informatique', icone: 'code', lien: '/services/services-informatiques/', etapes: [
    ['Analyse', 'Recueil des besoins, des usages et de l\'existant, avec les personnes concernées.'],
    ['Conception', 'Architecture, maquettes et plan de projet validés avec vous.'],
    ['Développement', 'Réalisation ou paramétrage par étapes, avec des points d\'avancement.'],
    ['Tests', 'Recette avec vos utilisateurs et corrections avant la mise en service.'],
    ['Déploiement', 'Mise en production, reprise des données et documentation.'],
    ['Accompagnement', 'Formation des utilisateurs, assistance et évolutions.'],
  ] },
  { slug: 'microsoft-365', titre: 'Microsoft 365', icone: 'cloud', lien: '/services/microsoft-365/', etapes: [
    ['Évaluation', 'Inventaire des comptes, de la messagerie, des fichiers et des besoins de chaque service.'],
    ['Planification', 'Choix des licences, calendrier de bascule et règles de sécurité.'],
    ['Migration', 'Transfert des boîtes aux lettres et des documents, sans interrompre l\'activité.'],
    ['Déploiement', 'Configuration de Teams, OneDrive, SharePoint et des postes de travail.'],
    ['Formation', 'Prise en main par les utilisateurs et guides pratiques.'],
  ] },
];

// Icône d'une étape d'après son intitulé.
const MOTS = [
  [/demande|besoin|expression|brief|recueil/i, 'doc'], [/étude|analyse|diagnostic|évaluation|audit|inventaire/i, 'search'],
  [/identification|profil|candidat/i, 'users'], [/sélection|choix/i, 'filter'], [/entretien|échange|rencontre/i, 'handshake'],
  [/validation|contrôle|test|recette|vérif/i, 'check'], [/intégration|accueil|mobilisation|mise à disposition/i, 'team'],
  [/suivi|accompagnement|assistance|maintenance/i, 'eye'], [/préparation|planification|conception|plan/i, 'calendar'],
  [/intervention|réalisation|travaux|exécution/i, 'hard'], [/livraison|remise|clôture|bilan/i, 'box'],
  [/développement|paramétrage/i, 'code'], [/déploiement|mise en (service|production|ligne)/i, 'spark'],
  [/migration|transfert/i, 'cloud'], [/formation/i, 'cap'], [/proposition|devis|offre/i, 'file'], [/facturation|paiement/i, 'calc'],
];
export const iconeEtape = (t) => (MOTS.find(([re]) => re.test(t)) || [, 'check'])[1];
