// Identité de la société : source unique, reprise par toutes les pages, le pied de page et les données structurées.
export const SOCIETE = {
  nom: 'Groupe 7M Services',
  raison: 'GROUPE 7M SERVICES',
  forme: 'SARL',
  capital: '1 000 000 FCFA',
  creation: '2016-02-04',
  rccm: 'CG-PNR-01-2016-B12-00884',
  niu: 'M2016110000159132',
  gerant: 'KIBELO MAZONGA Guy Blaise',
  adresse: 'Avenue Marien NGOUABI, Immeuble le KANGOUROU',
  quartier: 'Quartier Entrée KM4, Arrondissement 1 Émery Patrice LUMUMBA',
  ville: 'Pointe-Noire',
  pays: 'République du Congo',
  tel1: '+242 06 566 74 16',
  tel2: '+242 05 696 37 99',
  telHref: '+242065667416',
  tel2Href: '+242056963799',
  whatsapp: '242065667416',
  email: 'Contact@groupe7m.site',
  site: 'https://groupe7m.site',
  maps: 'https://maps.app.goo.gl/QiPvq5w4p8cz7hdG8',
  gps: { lat: -4.797082, lng: 11.868286 },
};

// Menu principal : chaque entrée ouvre un méga-menu (ordinateur) ou un accordéon (mobile).
export const MENU = [
  { t: 'Le groupe', href: '/le-groupe/', cols: [
    { t: 'Qui sommes-nous', l: [
      ['Présentation et histoire', '/le-groupe/'],
      ['Vision, mission et valeurs', '/le-groupe/vision-mission-valeurs/'],
      ['Organisation', '/le-groupe/organisation/'],
    ] },
    { t: 'Notre façon de travailler', l: [
      ['Approche opérationnelle', '/le-groupe/approche-operationnelle/'],
      ['Qualité, sécurité et conformité', '/le-groupe/qualite-securite-conformite/'],
      ['Démarche QHSE', '/le-groupe/qhse/'],
      ['Secteurs d\'intervention', '/le-groupe/secteurs/'],
      ['Références', '/le-groupe/references/'],
    ] },
  ] },
  { t: 'Nos services', href: '/services/', mega: 'services' },
  { t: 'Carrières', href: '/carrieres/', cols: [
    { t: 'Trouver un emploi', l: [
      ['Nos offres d\'emploi', '/carrieres/offres/'],
      ['Candidature spontanée', '/carrieres/candidature-spontanee/'],
      ['Déposer son CV', '/carrieres/deposer-cv/'],
      ['Suivre ma candidature', '/carrieres/suivi/'],
    ] },
    { t: 'Nous connaître', l: [
      ['Nos métiers', '/carrieres/nos-metiers/'],
      ['Notre processus de recrutement', '/carrieres/processus-de-recrutement/'],
      ['Conseils aux candidats', '/actualites/?cat=conseils-candidats'],
    ] },
  ] },
  { t: 'Espace entreprises', href: '/entreprises/', cols: [
    { t: 'Faire une demande', l: [
      ['Demander un devis', '/entreprises/devis/'],
      ['Demander du personnel', '/entreprises/mise-a-disposition/'],
      ['Soumettre un besoin en recrutement', '/entreprises/besoin-recrutement/'],
      ['Demander une prestation', '/entreprises/demande-prestation/'],
    ] },
    { t: 'Être accompagné', l: [
      ['Être accompagné par nos équipes', '/entreprises/accompagnement/'],
      ['Être rappelé', '/entreprises/rappel/'],
      ['Suivre ma demande', '/entreprises/suivi/'],
      ['Questions fréquentes', '/faq/'],
    ] },
    { t: 'Outils en ligne', l: [
      ['Configurateur de devis', '/entreprises/configurateur/'],
      ['Simulateurs', '/entreprises/simulateurs/'],
      ['Comparateur de prestations', '/services/comparateur/'],
    ] },
  ] },
  { t: 'Actualités', href: '/actualites/', cols: [
    { t: 'Rubriques', l: [
      ['Actualités du groupe', '/actualites/?cat=groupe'],
      ['Actualités RH et emploi', '/actualites/?cat=rh'],
      ['Communiqués', '/actualites/?cat=communiques'],
    ] },
    { t: 'Ressources', l: [
      ['Conseils aux entreprises', '/actualites/?cat=conseils-entreprises'],
      ['Conseils aux candidats', '/actualites/?cat=conseils-candidats'],
      ['Toutes les publications', '/actualites/'],
    ] },
  ] },
  { t: 'Contact', href: '/contact/' },
];

export const CATEGORIES_ARTICLES = {
  groupe: 'Actualités du groupe',
  rh: 'Actualités RH et emploi',
  'conseils-entreprises': 'Conseils aux entreprises',
  'conseils-candidats': 'Conseils aux candidats',
  communiques: 'Communiqués',
};
