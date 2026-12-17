// Catalogue des services : cœur du site. Chaque famille a sa page, chaque prestation sa fiche détaillée.
// statut 'actif'     : prestation réellement assurée aujourd'hui, publiée par défaut.
// statut 'a_valider' : prestation complémentaire préparée, masquée au public tant que la direction ne l'a pas
//                      publiée depuis l'espace d'administration (Prestations).

import { SERVICES_PLAQUETTE, FAMILLES_PLAQUETTE, POLES, ORDRE_FAMILLES } from './services-plaquette.mjs';
export { POLES };

export const FAMILLES = [
  {
    slug: 'mise-a-disposition-de-personnel', pole: 'industrie', icone: 'team', court: 'RH et mise à disposition',
    titre: 'Ressources humaines et mise à disposition de personnel',
    accroche: 'Des agents qualifiés, déclarés et encadrés, mobilisés sur vos sites onshore et offshore, pour quelques jours ou pour plusieurs années.',
    intro: [
      'La mise à disposition de personnel est le premier métier de Groupe 7M Services. Nous recrutons, employons et encadrons des agents techniques que nous détachons auprès de vos équipes. Vous dirigez le travail sur le terrain ; nous restons l\'employeur et prenons en charge toute la gestion administrative, sociale et fiscale.',
      'Cette formule vous permet d\'ajuster vos effectifs au rythme réel de vos activités, sans alourdir votre masse salariale ni vos procédures internes, tout en travaillant avec un interlocuteur unique, basé à Pointe-Noire.',
    ],
    processus: [
      ['Expression du besoin', 'Profils, effectif, site, durée, horaires, rotation, exigences HSE et date de démarrage.'],
      ['Proposition', 'Profils disponibles, conditions de la mission et taux horaires, formalisés dans un devis ou une annexe tarifaire.'],
      ['Mobilisation', 'Contrats, équipements de protection, documents d\'accès au site et présentation des agents à votre responsable.'],
      ['Suivi de mission', 'Pointages visés par vos responsables, gestion des absences et remplacements, point régulier avec vous.'],
      ['Facturation', 'Facture mensuelle détaillée par agent et par centre de coût, accompagnée des justificatifs demandés.'],
    ],
    collaboration: [
      'Contrat-cadre ou bon de commande, selon la durée et le volume de la mission.',
      'Annexe tarifaire par qualification : taux horaires, heures supplémentaires, nuits, dimanches et forfaits de transport offshore.',
      'Pointage mensuel validé par le client, base unique de la facturation.',
      'Interlocuteur dédié chez Groupe 7M Services pour toute la durée de la mission.',
    ],
  },
  {
    slug: 'travaux-et-maintenance', pole: 'industrie', icone: 'tool', court: 'Industrie et construction',
    titre: 'Industrie, construction et maintenance',
    accroche: 'Construction industrielle, bâtiment, tuyauterie, soudure, électricité, chaudronnerie et maintenance : des équipes techniques pour vos chantiers et vos installations.',
    intro: [
      'Nos électriciens, pipefitters, chaudronniers et manœuvres interviennent chaque mois sur des installations pétrolières et industrielles de la région de Pointe-Noire, à terre comme en mer.',
      'Nous constituons des équipes adaptées à chaque intervention, qu\'il s\'agisse de travaux neufs, de modifications, d\'arrêts techniques ou de maintenance courante, en appliquant strictement vos procédures et vos permis de travail.',
    ],
    processus: [
      ['Analyse de l\'intervention', 'Nature des travaux, site, contraintes d\'accès, permis de travail et calendrier.'],
      ['Constitution de l\'équipe', 'Choix des qualifications, du chef d\'équipe et de l\'effectif selon la charge.'],
      ['Préparation', 'Équipements de protection, documents d\'accès et briefing sécurité avant démarrage.'],
      ['Exécution et suivi', 'Travail sous votre supervision technique, pointages quotidiens, remontée immédiate des écarts.'],
      ['Clôture', 'Rapport d\'intervention, pointages visés et facturation par centre de coût.'],
    ],
    collaboration: [
      'Intervention ponctuelle sur devis ou équipe régulière dans le cadre d\'un contrat.',
      'Facturation au taux horaire par qualification ou au forfait selon la nature des travaux.',
      'Respect des procédures HSE, des permis de travail et des règles d\'accès propres à chaque site.',
    ],
  },
  {
    slug: 'services-aux-entreprises', pole: 'industrie', icone: 'shield', court: 'Sécurité et services',
    titre: 'Sécurité et services aux entreprises',
    accroche: 'Gardiennage et sécurité des sites, et services qui font fonctionner vos installations au quotidien.',
    intro: [
      'Au-delà du personnel technique, Groupe 7M Services prend en charge des services indispensables au fonctionnement de vos sites : la surveillance de vos installations, l\'approvisionnement en matériel industriel et, sur demande, des services généraux.',
      'Vous confiez ces tâches à un prestataire local, déjà présent auprès d\'entreprises du secteur de l\'énergie, qui facture clairement et rend compte chaque mois.',
    ],
    processus: [
      ['Demande', 'Description du besoin : site, horaires, quantités ou références de matériel.'],
      ['Visite ou étude', 'Visite du site ou étude des références techniques, si nécessaire.'],
      ['Devis', 'Proposition chiffrée, délais et conditions de réalisation.'],
      ['Mise en place', 'Démarrage du service ou commande et livraison du matériel.'],
      ['Suivi', 'Compte rendu, facturation mensuelle ou à la livraison.'],
    ],
    collaboration: [
      'Prestation mensuelle récurrente (gardiennage) ou commande ponctuelle (fourniture).',
      'Devis préalable systématique et facturation détaillée.',
    ],
  },
  {
    slug: 'recrutement-et-placement', pole: 'industrie', icone: 'search', court: 'Recrutement et placement',
    titre: 'Recrutement et placement',
    accroche: 'Trouver les bons profils pour vos postes : définition du besoin, recherche, présélection, évaluation et intégration.',
    intro: [
      'Recruter prend du temps et coûte cher lorsqu\'on se trompe. Nous vous aidons à définir précisément le poste, à attirer des candidats qualifiés et à sélectionner ceux qui correspondent réellement à vos attentes.',
      'Notre connaissance du marché de l\'emploi technique à Pointe-Noire et notre vivier de candidats, alimenté chaque jour par notre plateforme de recrutement, raccourcissent vos délais.',
    ],
    processus: [
      ['Définition du poste', 'Missions, compétences, expérience, conditions et calendrier.'],
      ['Recherche', 'Diffusion de l\'offre, consultation de notre vivier et approche directe.'],
      ['Présélection', 'Tri des candidatures, entretiens téléphoniques et vérifications.'],
      ['Évaluation', 'Entretiens approfondis et, si besoin, tests techniques.'],
      ['Présentation et intégration', 'Shortlist commentée, organisation des entretiens finaux et suivi de la prise de poste.'],
    ],
    collaboration: [
      'Mission de recrutement sur devis, par poste ou par lot de postes.',
      'Points d\'étape réguliers et rapport de présélection écrit.',
      'Confidentialité des informations sur votre entreprise et sur les candidats.',
    ],
  },
  {
    slug: 'externalisation-et-accompagnement-rh', pole: 'industrie', icone: 'folder', court: 'Externalisation RH',
    titre: 'Externalisation et accompagnement RH',
    accroche: 'Confiez tout ou partie de votre gestion du personnel : dossiers, contrats, présences, éléments de paie, déclarations et formation.',
    intro: [
      'La gestion administrative du personnel mobilise du temps et exige une rigueur constante : contrats, absences, congés, paie, déclarations à la CNSS et aux impôts. Une erreur se paie en pénalités et en tensions avec les salariés.',
      'Groupe 7M Services applique déjà ces règles chaque mois pour son propre personnel. Nous mettons cette organisation à votre service, pour une partie de vos processus ou pour l\'ensemble de votre fonction RH.',
    ],
    processus: [
      ['Diagnostic', 'État des lieux de vos dossiers, de vos procédures et de vos échéances.'],
      ['Proposition', 'Périmètre confié, calendrier mensuel, responsabilités de chacun et tarif.'],
      ['Reprise', 'Collecte et remise à niveau des dossiers, mise en place des outils de suivi.'],
      ['Gestion courante', 'Traitement mensuel selon le calendrier convenu.'],
      ['Compte rendu', 'Tableau de bord mensuel et alertes sur les échéances.'],
    ],
    collaboration: [
      'Contrat de prestation annuel ou mission ponctuelle.',
      'Répartition écrite des responsabilités entre votre entreprise et nos équipes.',
      'Confidentialité stricte des données du personnel.',
    ],
  },
  ...FAMILLES_PLAQUETTE,
];
// Ordre d'affichage : par pôle, puis dans l'ordre de déclaration.
FAMILLES.sort((a, b) => ORDRE_FAMILLES.indexOf(a.slug) - ORDRE_FAMILLES.indexOf(b.slug));

const S = [];
const add = (o) => S.push(o);

// ---------- Famille : mise à disposition de personnel ----------
add({
  slug: 'mise-a-disposition-personnel-technique', famille: 'mise-a-disposition-de-personnel', statut: 'actif', icone: 'hard',
  titre: 'Mise à disposition de personnel technique',
  court: 'Électriciens, pipefitters, chaudronniers, chauffeurs et manœuvres détachés sur vos sites, sous votre direction technique.',
  description: [
    'Vous avez besoin de bras qualifiés, rapidement, sans recruter vous-même ? Nous mettons à votre disposition des agents techniques que nous employons directement. Ils travaillent sur vos installations, sous l\'autorité de vos responsables, pendant toute la durée convenue.',
    'Groupe 7M Services reste l\'employeur : nous signons les contrats de travail, versons les salaires, déclarons et payons les cotisations sociales et l\'impôt sur les salaires, fournissons les équipements de protection et gérons les absences et les remplacements.',
    'Nos agents interviennent aujourd\'hui sur des bases onshore et des plateformes offshore de la région de Pointe-Noire, en travaux comme en maintenance.',
  ],
  problematiques: ['Pics d\'activité ou démarrage d\'un nouveau chantier', 'Arrêts techniques demandant des renforts sur une courte période', 'Postes vacants à pourvoir sans délai', 'Volonté de ne pas alourdir la masse salariale permanente', 'Charge administrative liée à l\'emploi direct de personnel local'],
  objectifs: ['Disposer du bon profil au bon moment', 'Maîtriser le coût horaire de chaque qualification', 'Transférer la gestion sociale et administrative à un employeur fiable', 'Garder la maîtrise technique du travail'],
  secteurs: ['Pétrole et gaz, onshore et offshore', 'Énergie et installations électriques', 'Industrie et ateliers', 'Bases logistiques'],
  inclus: ['Sélection des agents selon la qualification demandée', 'Contrats de travail et dossiers du personnel', 'Salaires, CNSS, TUS et IRPP réglés chaque mois', 'Équipements de protection individuelle', 'Gestion des absences, congés et remplacements', 'Pointages et facturation mensuelle par centre de coût', 'Justificatifs de paiement des salaires et des charges, sur demande'],
  modalites: [['Courte durée', 'Renfort de quelques jours ou semaines, arrêt technique, remplacement.'], ['Longue durée', 'Agents dédiés dans le cadre d\'un contrat-cadre renouvelable.'], ['Onshore', 'Bases, terminaux, ateliers et chantiers à terre.'], ['Offshore', 'Plateformes en mer, avec forfait de transport offshore.']],
  avantages: [['Réactivité', 'Des agents déjà formés aux exigences des sites de la région.'], ['Coût lisible', 'Un taux horaire par qualification, sans charge cachée.'], ['Conformité', 'Salaires et charges réglés, justificatifs fournis à l\'appui des factures.'], ['Souplesse', 'Effectif ajusté à la hausse ou à la baisse selon votre activité.']],
  faq: [['Qui encadre les agents sur le site ?', 'Vos responsables dirigent le travail au quotidien. Groupe 7M Services reste l\'employeur et gère tout ce qui relève du contrat de travail : paie, absences, discipline, remplacements.'], ['Comment sont facturées les heures ?', 'Chaque mois, à partir des pointages visés par vos responsables, avec un taux horaire par qualification et des majorations pour les heures supplémentaires, les nuits et les dimanches, selon l\'annexe tarifaire convenue.'], ['Pouvez-vous remplacer un agent absent ?', 'Oui. Nous organisons le remplacement dans les meilleurs délais afin d\'assurer la continuité de votre activité.']],
  complementaires: ['personnel-temporaire-courte-duree', 'gestion-administrative-du-personnel-delegue', 'maintenance-industrielle'],
  formulaire: 'personnel',
});
add({
  slug: 'personnel-temporaire-courte-duree', famille: 'mise-a-disposition-de-personnel', statut: 'actif', icone: 'clock',
  titre: 'Personnel temporaire et renforts de courte durée',
  court: 'Des renforts pour un arrêt technique, un pic d\'activité ou un remplacement, mobilisés rapidement.',
  description: [
    'Certaines périodes demandent beaucoup plus de personnel que d\'habitude : arrêt technique, campagne de maintenance, démarrage de chantier, remplacement de salariés absents. Recruter pour quelques semaines n\'a pas de sens ; vous avez besoin de renforts immédiatement opérationnels.',
    'Nous mobilisons des agents temporaires, pour la durée exacte de votre besoin, avec la même rigueur administrative que pour nos missions longues : contrats, déclarations, équipements et pointages.',
  ],
  problematiques: ['Arrêt technique ou campagne de maintenance planifiée', 'Absence imprévue d\'un ou plusieurs salariés', 'Démarrage rapide d\'un chantier', 'Surcroît temporaire de travail'],
  objectifs: ['Couvrir un besoin ponctuel sans embauche', 'Démarrer à la date prévue', 'Libérer vos équipes de la gestion administrative des renforts'],
  secteurs: ['Pétrole et gaz', 'Énergie', 'Industrie', 'Logistique'],
  inclus: ['Mobilisation des agents à la date convenue', 'Contrats de travail adaptés à la durée de la mission', 'Équipements de protection individuelle', 'Pointages et facture en fin de mission ou mensuelle'],
  modalites: [['Mission ponctuelle', 'Quelques jours à quelques semaines.'], ['Renfort récurrent', 'Mobilisation à chaque arrêt technique, selon un calendrier connu à l\'avance.']],
  avantages: [['Rapidité', 'Une réponse dès réception de votre demande.'], ['Aucun engagement durable', 'La mission prend fin à la date prévue.'], ['Coût maîtrisé', 'Vous ne payez que les heures pointées.']],
  faq: [['Quel délai pour mobiliser des renforts ?', 'Le délai dépend du nombre d\'agents, des qualifications et des formalités d\'accès au site. Plus la demande est anticipée, plus la mobilisation est simple, notamment pour les arrêts techniques planifiés.'], ['Existe-t-il une durée minimale ?', 'Nous étudions chaque demande. Une mission courte reste possible dès lors que les conditions d\'accès au site le permettent.']],
  complementaires: ['mise-a-disposition-personnel-technique', 'personnel-longue-duree-contrat-cadre', 'chauffeurs-et-logistique'],
  formulaire: 'personnel',
});
add({
  slug: 'personnel-longue-duree-contrat-cadre', famille: 'mise-a-disposition-de-personnel', statut: 'actif', icone: 'calendar',
  titre: 'Personnel de longue durée sous contrat-cadre',
  court: 'Des agents dédiés à vos installations dans la durée, avec un contrat-cadre et une annexe tarifaire stables.',
  description: [
    'Lorsque votre besoin est permanent, la mise à disposition de longue durée vous apporte la stabilité d\'une équipe dédiée sans la charge d\'un employeur. Les mêmes agents connaissent vos installations, vos procédures et vos interlocuteurs.',
    'La relation est organisée par un contrat-cadre, d\'une durée d\'un an renouvelable, et par une annexe tarifaire qui fixe les taux horaires par qualification sur une période donnée. C\'est la formule que nous appliquons avec nos partenaires du secteur pétrolier depuis 2024.',
  ],
  problematiques: ['Besoin permanent de personnel sur une installation', 'Volonté de stabiliser les équipes et les coûts', 'Exigences contractuelles fortes sur la conformité sociale et fiscale du prestataire'],
  objectifs: ['Fidéliser des agents qui connaissent vos sites', 'Fixer des conditions tarifaires stables', 'Disposer d\'un prestataire conforme et transparent'],
  secteurs: ['Pétrole et gaz', 'Énergie', 'Industrie'],
  inclus: ['Contrat-cadre et annexe tarifaire', 'Équipe dédiée et remplacements', 'Facturation mensuelle par centre de coût', 'Preuves de paiement des salaires, cotisations et impôts jointes aux factures sur demande', 'Point de suivi régulier avec votre responsable'],
  modalites: [['Contrat-cadre', 'Un an, renouvelable par tacite reconduction.'], ['Annexe tarifaire', 'Taux horaires par agent ou qualification, révisables à date convenue.'], ['Facturation', 'Mensuelle, sur pointages visés.']],
  avantages: [['Stabilité', 'Des agents qui connaissent vos installations.'], ['Visibilité budgétaire', 'Des taux connus pour toute la période.'], ['Sécurité contractuelle', 'Un prestataire qui justifie chaque mois de sa conformité.']],
  faq: [['Peut-on modifier l\'effectif en cours de contrat ?', 'Oui. Le contrat-cadre fixe les règles ; l\'effectif suit votre activité, à la hausse comme à la baisse, selon les préavis convenus.'], ['Quelles preuves de conformité fournissez-vous ?', 'Nous pouvons joindre à chaque facture les justificatifs de paiement des salaires, des cotisations sociales et des impôts du mois précédent.']],
  complementaires: ['mise-a-disposition-personnel-technique', 'gestion-administrative-du-personnel-delegue', 'gardiennage-et-securite-des-sites'],
  formulaire: 'personnel',
});
add({
  slug: 'chauffeurs-et-logistique', famille: 'mise-a-disposition-de-personnel', statut: 'actif', icone: 'truck',
  titre: 'Mise à disposition de chauffeurs',
  court: 'Des chauffeurs pour le transport de vos équipes et de votre matériel, intégrés à vos règles de sécurité routière.',
  description: [
    'Le transport du personnel et du matériel entre bases, chantiers et points d\'embarquement est une activité à part entière, soumise à des règles de sécurité strictes. Nous mettons à votre disposition des chauffeurs qui conduisent vos véhicules selon vos consignes.',
    'Comme pour tous nos agents, nous restons l\'employeur et prenons en charge la gestion administrative, les absences et les remplacements.',
  ],
  problematiques: ['Rotation d\'équipes entre bases et chantiers', 'Transport régulier de matériel', 'Remplacement de chauffeurs absents'],
  objectifs: ['Assurer des déplacements sûrs et ponctuels', 'Disposer de chauffeurs disponibles sans les employer directement'],
  secteurs: ['Pétrole et gaz', 'Industrie', 'Logistique'],
  inclus: ['Chauffeurs titulaires du permis adapté', 'Respect de vos règles de conduite et de sécurité', 'Pointages et facturation mensuelle', 'Remplacements'],
  modalites: [['Chauffeur dédié', 'Affecté à vos véhicules pour la durée du contrat.'], ['Renfort', 'Pour une période ou une opération précise.']],
  avantages: [['Sécurité', 'Des chauffeurs informés de vos consignes.'], ['Continuité', 'Remplacement organisé en cas d\'absence.']],
  faq: [['Fournissez-vous les véhicules ?', 'La prestation porte sur les chauffeurs, qui conduisent les véhicules mis à disposition par le client.']],
  complementaires: ['mise-a-disposition-personnel-technique', 'personnel-temporaire-courte-duree'],
  formulaire: 'personnel',
});
add({
  slug: 'gestion-administrative-du-personnel-delegue', famille: 'mise-a-disposition-de-personnel', statut: 'actif', icone: 'doc',
  titre: 'Gestion administrative et sociale du personnel délégué',
  court: 'Contrats, paie, CNSS, TUS, IRPP, pointages et justificatifs : toute la gestion des agents mis à disposition, prise en charge par nos soins.',
  description: [
    'C\'est la partie invisible, mais essentielle, de la mise à disposition. Chaque agent que nous détachons chez vous est notre salarié : nous gérons son dossier, son contrat, sa paie et l\'ensemble de ses déclarations sociales et fiscales.',
    'Pour vous, cela signifie une seule facture mensuelle et la garantie que le personnel présent sur vos installations est déclaré et payé dans les règles. Les justificatifs peuvent accompagner chaque facture.',
  ],
  problematiques: ['Obligation de vérifier la conformité sociale des sous-traitants', 'Risque lié à du personnel non déclaré sur un site', 'Temps passé à gérer des intervenants extérieurs'],
  objectifs: ['Garantir que chaque intervenant est déclaré et payé', 'Simplifier la gestion pour le client', 'Disposer de preuves à présenter lors des audits'],
  secteurs: ['Tous les clients de nos missions de mise à disposition'],
  inclus: ['Dossiers et contrats de travail', 'Paie mensuelle et bulletins', 'Déclarations et paiements CNSS, TUS et IRPP', 'Suivi des présences, absences et congés', 'Pointages visés et facturation', 'Copie des justificatifs de paiement, sur demande'],
  modalites: [['Incluse', 'Cette gestion fait partie de toute mission de mise à disposition.']],
  avantages: [['Tranquillité', 'Vous n\'avez aucune démarche administrative à faire pour nos agents.'], ['Preuves', 'Des justificatifs disponibles à chaque audit.']],
  faq: [['Cette gestion est-elle facturée à part ?', 'Non, elle est incluse dans le taux horaire de la mise à disposition.']],
  complementaires: ['mise-a-disposition-personnel-technique', 'personnel-longue-duree-contrat-cadre'],
  formulaire: 'personnel',
});

// ---------- Famille : travaux et maintenance ----------
add({
  slug: 'electricite-industrielle', famille: 'travaux-et-maintenance', statut: 'actif', icone: 'bolt',
  titre: 'Électricité industrielle',
  court: 'Électriciens et électriciens confirmés pour vos travaux d\'installation, de modification et de maintenance électrique.',
  description: [
    'L\'électricité est la qualification la plus demandée sur nos missions. Nos électriciens et électriciens confirmés interviennent sur des installations industrielles et pétrolières, à terre comme en mer, aux côtés de vos équipes et sous votre supervision technique.',
    'Ils réalisent les travaux qui leur sont confiés dans le respect des consignes de consignation, des permis de travail et des procédures de sécurité propres à chaque site.',
  ],
  problematiques: ['Travaux électriques sur installation en exploitation', 'Renfort électrique pendant un arrêt technique', 'Maintenance électrique courante'],
  objectifs: ['Disposer d\'électriciens qualifiés et disponibles', 'Exécuter les travaux en toute sécurité'],
  secteurs: ['Pétrole et gaz', 'Énergie', 'Industrie'],
  inclus: ['Électriciens et électriciens confirmés', 'Chef d\'équipe si nécessaire', 'Équipements de protection individuelle', 'Pointages et rapport d\'intervention'],
  modalites: [['Équipe régulière', 'Dans le cadre d\'un contrat.'], ['Intervention ponctuelle', 'Sur devis.'], ['Onshore et offshore', 'Selon le site.']],
  avantages: [['Expérience terrain', 'Des électriciens habitués aux sites pétroliers de la région.'], ['Souplesse', 'Effectif adapté à chaque phase des travaux.']],
  faq: [['Vos électriciens travaillent-ils offshore ?', 'Oui, nos électriciens interviennent aussi bien sur des sites onshore que sur des plateformes offshore.']],
  complementaires: ['maintenance-industrielle', 'tuyauterie-pipefitting', 'mise-a-disposition-personnel-technique'],
  formulaire: 'devis',
});
add({
  slug: 'tuyauterie-pipefitting', famille: 'travaux-et-maintenance', statut: 'actif', icone: 'pipe',
  titre: 'Tuyauterie et pipefitting',
  court: 'Pipefitters pour le montage, la modification et la remise en état de vos réseaux de tuyauterie.',
  description: [
    'Le pipefitter prépare, ajuste et assemble les éléments de tuyauterie selon les plans et isométriques. Nos pipefitters interviennent sur vos chantiers et vos installations, en équipe avec vos techniciens ou avec nos chaudronniers et manœuvres.',
  ],
  problematiques: ['Modification de réseaux existants', 'Travaux de tuyauterie pendant un arrêt', 'Remplacement de tronçons usés'],
  objectifs: ['Réaliser les montages conformément aux plans', 'Tenir les délais de l\'intervention'],
  secteurs: ['Pétrole et gaz', 'Industrie'],
  inclus: ['Pipefitters', 'Manœuvres en appui', 'Équipements de protection', 'Pointages et rapport'],
  modalites: [['Intervention sur devis', 'Pour un chantier défini.'], ['Équipe régulière', 'Dans le cadre d\'un contrat.']],
  avantages: [['Équipe complète', 'Pipefitters, chaudronniers et manœuvres coordonnés.'], ['Réactivité', 'Mobilisation adaptée au calendrier du chantier.']],
  faq: [['Fournissez-vous les tubes et accessoires ?', 'Nous pouvons fournir du matériel industriel sur devis, dont des tubes, en complément de l\'intervention.']],
  complementaires: ['chaudronnerie', 'fourniture-de-materiel-industriel', 'electricite-industrielle'],
  formulaire: 'devis',
});
add({
  slug: 'chaudronnerie', famille: 'travaux-et-maintenance', statut: 'actif', icone: 'flame',
  titre: 'Chaudronnerie',
  court: 'Chaudronniers pour la fabrication, l\'ajustement et la réparation d\'ouvrages métalliques sur vos sites.',
  description: [
    'Nos chaudronniers interviennent sur la mise en forme, l\'ajustement et la réparation d\'éléments métalliques : supports, capotages, réservoirs et pièces de structure, en atelier ou sur site.',
  ],
  problematiques: ['Réparation d\'équipements métalliques', 'Fabrication de supports et de pièces sur mesure', 'Renfort pendant un arrêt'],
  objectifs: ['Remettre rapidement en état les équipements', 'Disposer de chaudronniers expérimentés sur site'],
  secteurs: ['Pétrole et gaz', 'Industrie'],
  inclus: ['Chaudronniers', 'Manœuvres en appui', 'Équipements de protection', 'Pointages et rapport'],
  modalites: [['Sur site', 'Onshore et offshore.'], ['Sur devis', 'Selon la nature des travaux.']],
  avantages: [['Polyvalence', 'Des équipes associant chaudronnerie et tuyauterie.']],
  faq: [['Travaillez-vous en atelier ?', 'Nos chaudronniers interviennent principalement sur les sites et dans les ateliers de nos clients.']],
  complementaires: ['tuyauterie-pipefitting', 'maintenance-industrielle'],
  formulaire: 'devis',
});
add({
  slug: 'maintenance-industrielle', famille: 'travaux-et-maintenance', statut: 'actif', icone: 'gear',
  titre: 'Maintenance industrielle',
  court: 'Équipes de maintenance préventive et corrective, onshore et offshore, avec suivi mensuel des interventions.',
  description: [
    'Depuis 2026, nos équipes assurent chaque mois des prestations de maintenance sur des installations onshore et des plateformes offshore. Elles réalisent les tâches de maintenance préventive et corrective définies par vos services techniques.',
    'Vous bénéficiez d\'équipes stables, qui connaissent vos installations, et d\'un suivi mensuel précis des heures et des interventions.',
  ],
  problematiques: ['Plan de maintenance à exécuter avec des effectifs limités', 'Pannes à traiter rapidement', 'Besoin de techniciens sur plusieurs sites'],
  objectifs: ['Assurer la disponibilité des installations', 'Respecter le plan de maintenance', 'Maîtriser le coût de la main-d\'œuvre'],
  secteurs: ['Pétrole et gaz', 'Énergie', 'Industrie'],
  inclus: ['Électriciens, pipefitters, chaudronniers et manœuvres', 'Maintenance préventive et corrective', 'Pointages par site et par centre de coût', 'Compte rendu mensuel'],
  modalites: [['Contrat de maintenance', 'Équipe régulière, facturation mensuelle.'], ['Intervention corrective', 'Sur demande.']],
  avantages: [['Continuité', 'Des équipes stables sur vos installations.'], ['Transparence', 'Pointages et rapports chaque mois.']],
  faq: [['Pouvez-vous intervenir sur plusieurs sites à la fois ?', 'Oui. Nos équipes interviennent déjà simultanément sur plusieurs sites onshore et offshore, avec une facturation par centre de coût.']],
  complementaires: ['electricite-industrielle', 'personnel-longue-duree-contrat-cadre', 'fourniture-de-materiel-industriel'],
  formulaire: 'devis',
});

// ---------- Famille : services aux entreprises ----------
add({
  slug: 'gardiennage-et-securite-des-sites', famille: 'services-aux-entreprises', statut: 'actif', icone: 'shield',
  titre: 'Gardiennage et sécurité des sites',
  court: 'Surveillance de vos bases, entrepôts et chantiers, de jour comme de nuit.',
  description: [
    'Vos installations, votre matériel et vos stocks doivent être protégés en permanence. Nous assurons le gardiennage de sites, avec des agents présents selon les horaires convenus, qui contrôlent les accès et signalent immédiatement tout incident.',
    'Cette prestation est assurée chaque mois pour un client du secteur pétrolier depuis 2026.',
  ],
  problematiques: ['Risque de vol ou d\'intrusion', 'Contrôle des entrées et sorties', 'Surveillance de nuit et le week-end'],
  objectifs: ['Protéger les biens et les personnes', 'Garder une trace des passages et des incidents'],
  secteurs: ['Bases logistiques', 'Entrepôts', 'Chantiers', 'Bureaux'],
  inclus: ['Agents de gardiennage', 'Contrôle des accès', 'Rondes et signalement des incidents', 'Facturation mensuelle'],
  modalites: [['Jour', 'Présence aux heures d\'activité.'], ['Nuit et week-end', 'Surveillance hors activité.'], ['24 h sur 24', 'Par rotation d\'agents.']],
  avantages: [['Dissuasion', 'Une présence visible et régulière.'], ['Simplicité', 'Un forfait mensuel clair.']],
  faq: [['Pouvez-vous adapter les horaires ?', 'Oui, le dispositif est défini avec vous selon les horaires d\'activité et les risques du site.']],
  complementaires: ['mise-a-disposition-personnel-technique', 'services-generaux'],
  formulaire: 'devis',
});
add({
  slug: 'fourniture-de-materiel-industriel', famille: 'fourniture-et-location-de-materiels', statut: 'actif', icone: 'box',
  titre: 'Fourniture de matériel industriel',
  court: 'Tubes, pièces et équipements industriels fournis sur devis, avec suivi jusqu\'à la livraison.',
  description: [
    'Vous recherchez du matériel industriel précis : tubes, accessoires, pièces ou équipements ? Transmettez-nous vos références ; nous vous adressons une proposition chiffrée et suivons la commande jusqu\'à la livraison.',
    'Nous avons par exemple fourni des tubes de 4 pouces à un client industriel de Pointe-Noire.',
  ],
  problematiques: ['Recherche de références techniques précises', 'Délais d\'approvisionnement', 'Multiplication des fournisseurs'],
  objectifs: ['Obtenir le bon matériel au bon prix', 'Avoir un interlocuteur unique pour la commande'],
  secteurs: ['Pétrole et gaz', 'Industrie', 'BTP'],
  inclus: ['Étude de la demande et des références', 'Proposition chiffrée (facture pro forma)', 'Suivi de commande', 'Livraison à Pointe-Noire'],
  modalites: [['Commande ponctuelle', 'Sur facture pro forma.']],
  avantages: [['Gain de temps', 'Nous recherchons le matériel pour vous.'], ['Clarté', 'Une proposition chiffrée avant tout engagement.']],
  faq: [['Comment obtenir un prix ?', 'Envoyez la liste du matériel avec les références, les quantités et le délai souhaité. Vous pouvez joindre un fichier à votre demande.']],
  complementaires: ['tuyauterie-pipefitting', 'maintenance-industrielle'],
  formulaire: 'devis',
});
add({
  slug: 'services-generaux', famille: 'services-aux-entreprises', statut: 'a_valider', icone: 'building',
  titre: 'Services généraux',
  court: 'Accueil, entretien des locaux, courrier et logistique de bureau confiés à un prestataire unique.',
  description: [
    'Les services généraux regroupent les tâches qui font fonctionner un site au quotidien : accueil, entretien des locaux, gestion du courrier, petite logistique. Les confier à un prestataire permet à vos équipes de se concentrer sur leur métier.',
    'Nous mettons à votre disposition le personnel nécessaire et organisons la prestation selon un cahier des charges convenu ensemble.',
  ],
  problematiques: ['Multiplicité des petits prestataires', 'Absences du personnel de support', 'Manque de suivi des prestations'],
  objectifs: ['Un interlocuteur unique', 'Un niveau de service constant'],
  secteurs: ['Bureaux', 'Bases', 'Sites industriels'],
  inclus: ['Personnel d\'accueil et d\'entretien', 'Organisation et encadrement', 'Compte rendu mensuel'],
  modalites: [['Forfait mensuel', 'Selon le cahier des charges.']],
  avantages: [['Simplicité', 'Une seule facture, un seul interlocuteur.']],
  faq: [['Pouvez-vous reprendre le personnel existant ?', 'Chaque situation est étudiée au cas par cas lors de la préparation de la prestation.']],
  complementaires: ['gardiennage-et-securite-des-sites'],
  formulaire: 'devis',
});

// ---------- Famille : recrutement et placement (à valider) ----------
add({
  slug: 'recrutement-de-personnel', famille: 'recrutement-et-placement', statut: 'a_valider', icone: 'search',
  titre: 'Recrutement de personnel',
  court: 'Nous recrutons pour vous les profils techniques et administratifs dont votre entreprise a besoin.',
  description: [
    'Un recrutement réussi commence par une définition précise du poste. Nous l\'établissons avec vous, puis nous recherchons et sélectionnons les candidats, jusqu\'à la présentation d\'une liste restreinte de profils vérifiés. Le candidat retenu est embauché directement par votre entreprise.',
  ],
  problematiques: ['Postes difficiles à pourvoir', 'Manque de temps pour trier les candidatures', 'Erreurs de recrutement coûteuses'],
  objectifs: ['Réduire le délai de recrutement', 'Sécuriser le choix du candidat'],
  secteurs: ['Pétrole et gaz', 'Industrie', 'Services', 'PME et grandes entreprises'],
  inclus: ['Définition du poste', 'Diffusion de l\'offre et recherche', 'Présélection et entretiens', 'Vérification des références', 'Présentation d\'une liste restreinte', 'Suivi de l\'intégration'],
  modalites: [['Par poste', 'Mission de recrutement pour un poste.'], ['Par lot', 'Plusieurs postes similaires.']],
  avantages: [['Vivier', 'Des candidats déjà inscrits sur notre plateforme.'], ['Objectivité', 'Une évaluation structurée de chaque profil.']],
  faq: [['Qui embauche le candidat ?', 'Dans le cadre d\'un recrutement, le candidat est embauché directement par votre entreprise. Si vous préférez que nous restions l\'employeur, la mise à disposition de personnel est la formule adaptée.']],
  complementaires: ['preselection-des-candidats', 'evaluation-des-competences', 'mise-a-disposition-personnel-technique'],
  formulaire: 'recrutement',
});
add({
  slug: 'preselection-des-candidats', famille: 'recrutement-et-placement', statut: 'a_valider', icone: 'filter',
  titre: 'Sélection et présélection des candidats',
  court: 'Vous recevez trop de candidatures ? Nous les trions, menons les premiers entretiens et vous présentons les meilleurs profils.',
  description: [
    'Lorsque vous diffusez vous-même une offre, le tri des candidatures peut vite devenir ingérable. Nous prenons le relais : analyse des CV, entretiens téléphoniques, vérification des diplômes et des expériences, puis présentation d\'une sélection argumentée.',
  ],
  problematiques: ['Volume important de candidatures', 'Manque de méthode de tri', 'Temps des managers mobilisé'],
  objectifs: ['Gagner du temps', 'Ne rencontrer que des candidats pertinents'],
  secteurs: ['Toutes entreprises'],
  inclus: ['Analyse des candidatures reçues', 'Entretiens de présélection', 'Vérifications', 'Rapport de présélection'],
  modalites: [['Forfait par poste', 'Selon le volume de candidatures.']],
  avantages: [['Gain de temps', 'Vos managers se concentrent sur les entretiens finaux.']],
  faq: [['Gardez-vous les candidatures ?', 'Les candidatures sont traitées de manière confidentielle et uniquement pour le recrutement concerné, sauf accord du candidat.']],
  complementaires: ['recrutement-de-personnel', 'evaluation-des-competences'],
  formulaire: 'recrutement',
});
add({
  slug: 'placement-de-personnel', famille: 'recrutement-et-placement', statut: 'a_valider', icone: 'handshake',
  titre: 'Placement de personnel',
  court: 'Mise en relation entre des candidats qualifiés de notre vivier et les entreprises qui recrutent.',
  description: [
    'Le placement consiste à proposer à une entreprise des candidats déjà connus de nos équipes, disponibles et évalués, pour un recrutement direct. C\'est la solution la plus rapide lorsque le profil recherché correspond à notre vivier.',
  ],
  problematiques: ['Besoin urgent d\'un profil courant', 'Absence de service RH structuré'],
  objectifs: ['Recruter vite un candidat fiable'],
  secteurs: ['Industrie', 'Services', 'Logistique'],
  inclus: ['Proposition de candidats du vivier', 'Organisation des entretiens', 'Suivi après embauche'],
  modalites: [['Honoraires', 'Facturés à l\'embauche.']],
  avantages: [['Rapidité', 'Des candidats déjà identifiés.']],
  faq: [['Que se passe-t-il si le candidat quitte rapidement le poste ?', 'Les conditions de remplacement sont précisées dans la proposition commerciale.']],
  complementaires: ['recrutement-de-personnel', 'mise-a-disposition-personnel-technique'],
  formulaire: 'recrutement',
});
add({
  slug: 'evaluation-des-competences', famille: 'recrutement-et-placement', statut: 'a_valider', icone: 'check',
  titre: 'Évaluation des compétences',
  court: 'Entretiens structurés et mises en situation pour vérifier les compétences des candidats ou des salariés.',
  description: [
    'Avant une embauche, une promotion ou une réorganisation, il est utile d\'objectiver les compétences de chacun. Nous organisons des entretiens structurés et, lorsque c\'est pertinent, des mises en situation pratiques, puis nous vous remettons une synthèse écrite.',
  ],
  problematiques: ['Doute sur le niveau réel d\'un candidat', 'Besoin de cartographier les compétences d\'une équipe'],
  objectifs: ['Décider sur des éléments objectifs'],
  secteurs: ['Toutes entreprises'],
  inclus: ['Grille d\'évaluation adaptée au poste', 'Entretiens et mises en situation', 'Synthèse écrite'],
  modalites: [['Par personne évaluée', 'Ou forfait pour un groupe.']],
  avantages: [['Objectivité', 'Une évaluation documentée.']],
  faq: [['Les salariés évalués reçoivent-ils un retour ?', 'Les modalités de restitution sont définies avec vous avant l\'évaluation.']],
  complementaires: ['formation-et-developpement-des-competences', 'recrutement-de-personnel'],
  formulaire: 'recrutement',
});

// ---------- Famille : externalisation et accompagnement RH (à valider) ----------
add({
  slug: 'externalisation-de-la-fonction-rh', famille: 'externalisation-et-accompagnement-rh', statut: 'a_valider', icone: 'folder',
  titre: 'Externalisation de la fonction RH',
  court: 'Confiez à nos équipes la gestion courante de votre personnel, avec un calendrier et des responsabilités clairement définis.',
  description: [
    'Pour une PME ou une filiale qui n\'a pas de service RH complet, externaliser la gestion du personnel permet de sécuriser les obligations légales sans recruter. Nous prenons en charge le périmètre que vous choisissez : administration du personnel, préparation de la paie, déclarations, suivi des échéances.',
    'Vous restez l\'employeur et gardez les décisions ; nous exécutons, contrôlons et vous alertons.',
  ],
  problematiques: ['Absence de responsable RH', 'Retards ou erreurs de déclarations', 'Dossiers du personnel incomplets'],
  objectifs: ['Sécuriser les obligations sociales et fiscales', 'Libérer la direction des tâches administratives'],
  secteurs: ['PME', 'Filiales et bureaux de représentation', 'Associations et projets'],
  inclus: ['Tenue des dossiers du personnel', 'Préparation des éléments de paie', 'Déclarations sociales et fiscales', 'Calendrier des échéances et alertes', 'Tableau de bord mensuel'],
  modalites: [['Externalisation partielle', 'Un ou plusieurs processus.'], ['Externalisation complète', 'Toute la gestion administrative du personnel.']],
  avantages: [['Conformité', 'Des échéances tenues chaque mois.'], ['Coût fixe', 'Un forfait mensuel connu.']],
  faq: [['Qui signe les documents officiels ?', 'Vous restez l\'employeur : les contrats, déclarations et paiements sont faits au nom de votre entreprise, que nous préparons pour validation et signature.']],
  complementaires: ['gestion-administrative-du-personnel', 'preparation-paie-et-declarations-sociales', 'conseil-en-organisation-rh'],
  formulaire: 'prestation',
});
add({
  slug: 'gestion-administrative-du-personnel', famille: 'externalisation-et-accompagnement-rh', statut: 'a_valider', icone: 'doc',
  titre: 'Gestion administrative du personnel',
  court: 'Dossiers, contrats de travail, présences, absences, congés et mouvements du personnel tenus à jour.',
  description: [
    'Une gestion administrative rigoureuse protège l\'entreprise : contrats conformes, dossiers complets, absences et congés suivis, entrées et sorties correctement traitées. Nous tenons ces éléments à jour pour vous et préparons les documents nécessaires.',
  ],
  problematiques: ['Contrats non mis à jour', 'Suivi des congés approximatif', 'Formalités d\'entrée et de sortie oubliées'],
  objectifs: ['Des dossiers complets et à jour', 'Une traçabilité des mouvements du personnel'],
  secteurs: ['PME', 'Filiales', 'Organisations'],
  inclus: ['Gestion des dossiers du personnel', 'Préparation des contrats et avenants', 'Suivi des présences et des absences', 'Gestion des congés', 'Mouvements du personnel : embauches, mutations, départs'],
  modalites: [['Forfait mensuel', 'Selon l\'effectif.']],
  avantages: [['Rigueur', 'Des procédures appliquées chaque mois.']],
  faq: [['Où sont conservés les dossiers ?', 'Les modalités de conservation et de confidentialité sont fixées dans le contrat de prestation.']],
  complementaires: ['preparation-paie-et-declarations-sociales', 'externalisation-de-la-fonction-rh'],
  formulaire: 'prestation',
});
add({
  slug: 'preparation-paie-et-declarations-sociales', famille: 'externalisation-et-accompagnement-rh', statut: 'a_valider', icone: 'calc',
  titre: 'Préparation de la paie et déclarations sociales',
  court: 'Éléments variables, bulletins, CNSS, TUS et IRPP préparés et suivis selon le calendrier légal.',
  description: [
    'Nous collectons les éléments variables du mois (heures, absences, primes), préparons les bulletins de paie et les déclarations sociales et fiscales, puis vous les remettons pour validation et paiement, dans le respect des échéances.',
  ],
  problematiques: ['Calculs de paie complexes', 'Échéances CNSS, TUS et IRPP à respecter', 'Pénalités de retard'],
  objectifs: ['Des bulletins justes', 'Des déclarations à l\'heure'],
  secteurs: ['PME', 'Filiales', 'Organisations'],
  inclus: ['Collecte des éléments variables', 'Bulletins de paie', 'États et déclarations CNSS, TUS et IRPP', 'Calendrier des échéances', 'Archivage'],
  modalites: [['Forfait par bulletin', 'Ou forfait mensuel.']],
  avantages: [['Sérénité', 'Des échéances suivies et anticipées.']],
  faq: [['Payez-vous les salaires à notre place ?', 'Non : nous préparons la paie et les déclarations ; les paiements sont effectués par votre entreprise.']],
  complementaires: ['gestion-administrative-du-personnel', 'externalisation-de-la-fonction-rh'],
  formulaire: 'prestation',
});
add({
  slug: 'formation-et-developpement-des-competences', famille: 'formation-professionnelle', statut: 'actif', icone: 'cap',
  titre: 'Formation et développement des compétences',
  court: 'Identification des besoins de formation et organisation de sessions pour vos équipes.',
  description: [
    'Nous identifions avec vous les besoins de formation de vos équipes, en lien avec les exigences de vos activités, puis nous organisons les sessions avec des formateurs adaptés et assurons le suivi des présences et des attestations.',
  ],
  problematiques: ['Compétences à mettre à niveau', 'Exigences de sécurité des clients', 'Absence de plan de formation'],
  objectifs: ['Des équipes plus compétentes et plus sûres'],
  secteurs: ['Toutes entreprises'],
  inclus: ['Analyse des besoins', 'Plan de formation', 'Organisation logistique des sessions', 'Suivi des présences et attestations'],
  modalites: [['Session sur mesure', 'Dans vos locaux ou à l\'extérieur.']],
  avantages: [['Pertinence', 'Des formations alignées sur vos activités.']],
  faq: [['Délivrez-vous des certifications ?', 'Les certifications éventuelles sont délivrées par les organismes de formation habilités qui assurent les sessions.']],
  complementaires: ['mise-a-disposition-personnel-technique', 'evaluation-des-competences', 'conseil-en-organisation-rh'],
  formulaire: 'prestation',
});
add({
  slug: 'conseil-en-organisation-rh', famille: 'externalisation-et-accompagnement-rh', statut: 'a_valider', icone: 'compass',
  titre: 'Accompagnement en organisation RH',
  court: 'Procédures, fiches de poste, règlement intérieur et outils de suivi pour structurer votre gestion du personnel.',
  description: [
    'Une entreprise qui grandit doit structurer sa gestion du personnel. Nous vous aidons à formaliser les procédures, rédiger les fiches de poste, organiser les dossiers et mettre en place des outils simples de suivi des effectifs, des absences et des échéances.',
  ],
  problematiques: ['Croissance des effectifs', 'Procédures non écrites', 'Préparation d\'un audit client'],
  objectifs: ['Une organisation RH claire et documentée'],
  secteurs: ['PME', 'Entreprises en croissance'],
  inclus: ['Diagnostic de l\'existant', 'Procédures et modèles de documents', 'Fiches de poste', 'Outils de suivi', 'Accompagnement à la mise en œuvre'],
  modalites: [['Mission de conseil', 'Sur devis, en plusieurs étapes.']],
  avantages: [['Méthode', 'Des outils concrets, utilisables tout de suite.']],
  faq: [['Combien de temps dure une mission ?', 'La durée dépend du périmètre ; elle est précisée dans la proposition.']],
  complementaires: ['externalisation-de-la-fonction-rh', 'formation-et-developpement-des-competences'],
  formulaire: 'prestation',
});

SERVICES_PLAQUETTE.forEach(add);
export const SERVICES = S;
export const service = (slug) => S.find((s) => s.slug === slug);
export const famille = (slug) => FAMILLES.find((f) => f.slug === slug);

// Métiers réellement exercés par nos agents (missions 2026).
export const METIERS = [
  { t: 'Électricien', icone: 'bolt', d: 'Installation, raccordement, dépannage et maintenance d\'équipements électriques industriels, dans le respect des consignes de consignation.', profil: 'Formation en électricité, expérience sur site industriel ou pétrolier appréciée.' },
  { t: 'Électricien confirmé (electrical senior)', icone: 'bolt', d: 'Prise en charge des interventions électriques complexes, lecture de schémas, appui et encadrement des électriciens.', profil: 'Plusieurs années d\'expérience en électricité industrielle, idéalement onshore et offshore.' },
  { t: 'Pipefitter', icone: 'pipe', d: 'Préparation, ajustement et assemblage d\'éléments de tuyauterie selon plans et isométriques.', profil: 'Expérience en tuyauterie industrielle, lecture de plans.' },
  { t: 'Chaudronnier', icone: 'flame', d: 'Mise en forme, ajustement et réparation d\'ouvrages et d\'éléments métalliques.', profil: 'Formation ou expérience en chaudronnerie.' },
  { t: 'Manœuvre', icone: 'hard', d: 'Appui des équipes techniques : manutention, préparation des zones de travail, rangement et nettoyage du chantier.', profil: 'Bonne condition physique, respect strict des consignes de sécurité.' },
  { t: 'Chauffeur', icone: 'truck', d: 'Transport du personnel et du matériel entre bases, chantiers et points d\'embarquement.', profil: 'Permis adapté au véhicule, conduite prudente, ponctualité.' },
  { t: 'Agent de gardiennage', icone: 'shield', d: 'Surveillance de sites, contrôle des accès, rondes et signalement des incidents.', profil: 'Vigilance, sens des responsabilités, disponibilité en horaires décalés.' },
];
