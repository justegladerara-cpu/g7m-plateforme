// Photographies du site : banque Pexels (licence Pexels, usage libre). Chaque photo a été regardée avant d'être retenue.
// Les fichiers sont dans public/photos/<nom>-800.webp et <nom>-1600.webp ; credits.json garde la source de chacune.
// Une photo absente du dossier est ignorée au moment de la génération : aucune image cassée n'est publiée.

export const PHOTOS = {
  'reunion-direction': { alt: 'Un dirigeant en costume anime une réunion de travail avec son équipe autour d\'une table' },
  'erp-tableaux-de-bord': { alt: 'Un responsable présente des tableaux de bord de gestion sur un grand écran à ses collègues' },
  'partenariat-costumes': { alt: 'Deux cadres en costume échangent devant un immeuble de bureaux' },
  'formation-atelier': { alt: 'Des participantes écoutent une intervenante lors d\'une séance de travail en salle de réunion' },
  'electricite-armoire': { alt: 'Une technicienne câble une armoire électrique de commande' },
  'm365-collaboration': { alt: 'Deux professionnels en cravate travaillent ensemble sur leurs ordinateurs portables' },
  'equipe-corporate': { alt: 'Trois professionnels souriants, en tenue de ville et badge, lors d\'un événement d\'entreprise' },
  'informatique-equipe': { alt: 'Une équipe échange autour d\'un ordinateur portable dans un bureau' },
  'levage-grue': { alt: 'Un ouvrier casqué en hauteur sur un chantier, sous un ciel dégagé' },
  'rh-documents': { alt: 'Deux professionnelles examinent des dossiers dans un bureau' },
  'rh-entretien': { alt: 'Un entretien entre un homme et une femme dans un bureau' },
  'ingenieure-terrain': { alt: 'Une ingénieure en casque de chantier sur le terrain' },
  'qhse-equipe-epi': { alt: 'Deux professionnelles en casque et gilet de sécurité' },
  'ingenieur-chantier': { alt: 'Un professionnel en gilet haute visibilité, casque à la main, au bord d\'une route en chantier' },
  'soudure-protection': { alt: 'Un soudeur protégé par son masque et ses gants pendant une soudure' },
  'informatique-serveurs': { alt: 'Une technicienne informatique devant des serveurs' },
  'informatique-reseau': { alt: 'Un technicien intervient sur une baie réseau' },
  'videaste-evenement': { alt: 'Un vidéaste filme avec une caméra stabilisée' },
  'graphiste-ordinateur': { alt: 'Une graphiste travaille sur une création à son écran' },
  'offshore-installation': { alt: 'Une installation pétrolière en mer' },
  'offshore-coucher-soleil': { alt: 'Une plateforme en mer au coucher du soleil' },
  'transport-chauffeur': { alt: 'Un chauffeur devant son camion' },
  'materiel-tubes-entrepot': { alt: 'Des tubes d\'acier stockés dans un entrepôt' },
  'materiel-magasinier': { alt: 'Un magasinier contrôle le stock avec une tablette et un lecteur' },
};

// Photos par famille de prestations (la première disponible illustre la famille ; les fiches de la famille alternent entre elles).
export const PHOTOS_FAMILLE = {
  'mise-a-disposition-de-personnel': ['ingenieur-chantier', 'electricite-armoire', 'ingenieure-terrain'],
  'travaux-et-maintenance': ['soudure-protection', 'electricite-armoire', 'levage-grue', 'ingenieur-chantier'],
  'prestations-offshore-et-onshore': ['offshore-installation', 'offshore-coucher-soleil', 'ingenieure-terrain'],
  'formation-professionnelle': ['formation-atelier', 'electricite-armoire'],
  'fourniture-et-location-de-materiels': ['materiel-tubes-entrepot', 'materiel-magasinier', 'transport-chauffeur'],
  'services-aux-entreprises': ['qhse-equipe-epi', 'equipe-corporate'],
  'recrutement-et-placement': ['rh-entretien', 'rh-documents'],
  'externalisation-et-accompagnement-rh': ['rh-documents', 'reunion-direction'],
  'services-informatiques': ['informatique-equipe', 'informatique-reseau'],
  'systemes-et-reseaux': ['informatique-reseau', 'informatique-serveurs'],
  'cybersecurite': ['informatique-serveurs', 'informatique-reseau'],
  'cloud-et-donnees': ['informatique-serveurs', 'erp-tableaux-de-bord'],
  'erp-et-solutions-de-gestion': ['erp-tableaux-de-bord', 'reunion-direction'],
  'microsoft-365': ['m365-collaboration', 'equipe-corporate'],
  'agence-web': ['graphiste-ordinateur', 'm365-collaboration'],
  'communication-digitale': ['reunion-direction', 'equipe-corporate'],
  'creation-graphique': ['graphiste-ordinateur', 'formation-atelier'],
  'production-audiovisuelle': ['videaste-evenement', 'graphiste-ordinateur'],
};

export const PHOTOS_POLE = {
  industrie: ['ingenieure-terrain', 'soudure-protection'],
  technologies: ['informatique-serveurs', 'informatique-equipe'],
  communication: ['videaste-evenement', 'graphiste-ordinateur'],
};

// Pages institutionnelles.
export const PHOTOS_PAGE = {
  '/le-groupe/': ['reunion-direction'],
  '/le-groupe/vision-mission-valeurs/': ['partenariat-costumes'],
  '/le-groupe/organisation/': ['equipe-corporate'],
  '/le-groupe/approche-operationnelle/': ['ingenieur-chantier', 'ingenieure-terrain'],
  '/le-groupe/qualite-securite-conformite/': ['qhse-equipe-epi', 'ingenieure-terrain'],
  '/le-groupe/qhse/': ['qhse-equipe-epi', 'ingenieure-terrain'],
  '/le-groupe/secteurs/': ['offshore-coucher-soleil', 'levage-grue'],
  '/le-groupe/references/': ['partenariat-costumes'],
  '/carrieres/': ['ingenieur-chantier', 'electricite-armoire'],
  '/carrieres/nos-metiers/': ['soudure-protection'],
  '/carrieres/processus-de-recrutement/': ['rh-entretien', 'rh-documents'],
  '/entreprises/': ['partenariat-costumes', 'reunion-direction'],
  '/entreprises/simulateurs/': ['erp-tableaux-de-bord'],
  '/contact/': ['partenariat-costumes'],
  '/services/': ['ingenieure-terrain'],
};
