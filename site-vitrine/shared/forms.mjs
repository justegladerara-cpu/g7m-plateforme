// Définition des formulaires : une seule source pour l'affichage (pages) et pour la validation (Worker).
import { METIERS } from '../content/services.mjs';

const metiers = [...METIERS.map((m) => m.t), 'Autre métier'];
const C = {
  societe: { n: 'societe', l: 'Entreprise', req: 1, max: 120, ac: 'organization' },
  nom: { n: 'nom', l: 'Nom et prénom', req: 1, max: 120, ac: 'name' },
  fonction: { n: 'fonction', l: 'Fonction', max: 120, ac: 'organization-title' },
  tel: { n: 'tel', l: 'Téléphone', type: 'tel', req: 1, max: 40, ac: 'tel' },
  email: { n: 'email', l: 'E-mail', type: 'email', req: 1, max: 160, ac: 'email' },
  emailf: { n: 'email', l: 'E-mail', type: 'email', max: 160, ac: 'email' },
  lieu: { n: 'lieu', l: 'Lieu d\'intervention', type: 'radio', o: ['Onshore', 'Offshore', 'Onshore et offshore', 'Bureaux ou autre'] },
  site: { n: 'site', l: 'Site ou ville', max: 160, ph: 'Exemple : base de Pointe-Noire' },
  date: { n: 'date_debut', l: 'Date de démarrage souhaitée', type: 'date' },
  fichiers: { n: 'fichiers', l: 'Documents à joindre (facultatif)', type: 'file', multi: 1, aide: 'PDF, Word, Excel, JPG ou PNG, 5 Mo maximum par fichier, 3 fichiers au plus.' },
};
const besoin = (l = 'Décrivez votre besoin', ph = '') => ({ n: 'message', l, type: 'textarea', req: 1, min: 10, max: 4000, ph });

export const FORMS = {
  devis: { titre: 'Demande de devis', bouton: 'Envoyer ma demande de devis', champs: [
    [C.societe, C.nom], [C.fonction, C.tel], [C.email, { n: 'service', l: 'Service concerné', type: 'service' }],
    [C.lieu], [C.site, C.date],
    [besoin('Décrivez votre besoin', 'Nature des travaux ou du service, quantités, durée, contraintes particulières…')], [C.fichiers]] },
  personnel: { titre: 'Demande de mise à disposition de personnel', bouton: 'Envoyer ma demande de personnel', champs: [
    [C.societe, C.nom], [C.fonction, C.tel], [C.email],
    [{ n: 'qualifications', l: 'Qualifications recherchées', type: 'checks', o: metiers, req: 1 }],
    [{ n: 'effectif', l: 'Nombre d\'agents', type: 'number', min: 1, max: 500 }, { n: 'duree', l: 'Durée de la mission', type: 'select', o: ['Quelques jours', 'Quelques semaines', 'Plusieurs mois', 'Besoin permanent (contrat-cadre)'] }],
    [C.lieu], [C.site, C.date],
    [{ n: 'horaires', l: 'Horaires ou rotation', max: 160, ph: 'Exemple : 12 h par jour, rotation 28/28' }],
    [besoin('Précisions sur la mission')], [C.fichiers]] },
  recrutement: { titre: 'Soumettre un besoin en recrutement', bouton: 'Envoyer mon besoin en recrutement', champs: [
    [C.societe, C.nom], [C.fonction, C.tel], [C.email],
    [{ n: 'poste', l: 'Intitulé du poste', req: 1, max: 160 }, { n: 'effectif', l: 'Nombre de postes', type: 'number', min: 1, max: 200 }],
    [{ n: 'contrat', l: 'Type de contrat envisagé', type: 'select', o: ['CDI', 'CDD', 'Mission ou mise à disposition', 'À définir'] }, C.date],
    [C.site], [besoin('Profil recherché et missions du poste')],
    [{ ...C.fichiers, l: 'Fiche de poste ou documents (facultatif)' }]] },
  prestation: { titre: 'Demande de prestation', bouton: 'Envoyer ma demande', champs: [
    [C.societe, C.nom], [C.tel, C.email], [{ n: 'service', l: 'Prestation souhaitée', type: 'service', req: 1 }],
    [C.site, C.date], [besoin()], [C.fichiers]] },
  accompagnement: { titre: 'Être accompagné par nos équipes', bouton: 'Demander un accompagnement', champs: [
    [C.societe, C.nom], [C.tel, C.email],
    [{ n: 'taille', l: 'Effectif de votre entreprise', type: 'select', o: ['Moins de 10 salariés', '10 à 49 salariés', '50 à 249 salariés', '250 salariés et plus'] }],
    [{ n: 'sujets', l: 'Sujets', type: 'checks', o: ['Renforcer mes équipes', 'Recruter', 'Organiser la gestion du personnel', 'Externaliser une activité', 'Sécuriser un site', 'Autre'], req: 1 }],
    [besoin('Votre situation et vos objectifs')], [C.fichiers]] },
  rappel: { titre: 'Être rappelé', bouton: 'Demander à être rappelé', champs: [
    [C.nom, { ...C.societe, req: 0 }], [C.tel, { n: 'creneau', l: 'Créneau préféré', type: 'select', o: ['Dès que possible', 'Matin (8 h - 12 h)', 'Après-midi (14 h - 17 h)'] }],
    [{ n: 'message', l: 'Objet de l\'appel', type: 'textarea', req: 1, min: 3, max: 1000 }]] },
  contact: { titre: 'Formulaire de contact', bouton: 'Envoyer mon message', champs: [
    [C.nom, { ...C.societe, req: 0 }], [C.tel, C.email],
    [{ n: 'objet', l: 'Objet', type: 'select', req: 1, o: ['Demande de renseignements', 'Contact commercial', 'Partenariat', 'Candidature ou emploi', 'Autre'] }],
    [{ n: 'message', l: 'Votre message', type: 'textarea', req: 1, min: 10, max: 4000 }]] },
  simulation: { titre: 'Transmettre ma simulation', bouton: 'Transmettre à Groupe 7M Services', champs: [
    [C.societe, C.nom], [C.tel, C.email],
    [{ n: 'outil', l: 'Outil utilisé', max: 80 }],
    [{ n: 'message', l: 'Synthèse transmise (modifiable)', type: 'textarea', req: 1, min: 10, max: 6000 }]] },
  // ---------- Formulaires spécialisés par famille (phase 2) ----------
  intervention: { titre: 'Demande d\'intervention', bouton: 'Envoyer ma demande d\'intervention', champs: [
    [C.societe, C.nom], [C.tel, C.email],
    [{ n: 'nature', l: 'Nature de la demande', type: 'select', req: 1, o: ['Intervention ponctuelle', 'Arrêt technique', 'Renfort d\'équipe', 'Maintenance', 'Réparation', 'Autre'] }, { n: 'urgence', l: 'Urgence', type: 'select', o: ['Normale', 'Prioritaire', 'Urgente (sous 72 h)'] }],
    [C.lieu], [C.site, C.date],
    [besoin('Description de l\'intervention', 'Travaux à réaliser, équipements concernés, effectif estimé, exigences HSE…')], [{ ...C.fichiers, l: 'Plans, photos ou documents (facultatif)' }]] },
  projet: { titre: 'Description de votre projet', bouton: 'Envoyer mon projet', champs: [
    [C.societe, C.nom], [C.fonction, C.tel], [C.email],
    [{ n: 'type_projet', l: 'Type de projet', type: 'select', req: 1, o: ['Construction industrielle', 'Travaux de bâtiment', 'Projet offshore', 'Projet onshore', 'Accompagnement de projet', 'Autre'] }, { n: 'etape', l: 'Avancement du projet', type: 'select', o: ['Idée ou étude', 'Plans disponibles', 'Appel d\'offres en cours', 'Travaux à démarrer'] }],
    [C.site, C.date],
    [besoin('Présentez votre projet', 'Objet, surface ou volume, contraintes, calendrier, intervenants déjà prévus…')], [{ ...C.fichiers, l: 'Plans, cahier des charges ou études (facultatif)' }]] },
  materiel: { titre: 'Demande de fourniture ou de location de matériel', bouton: 'Envoyer ma demande de matériel', champs: [
    [C.societe, C.nom], [C.tel, C.email],
    [{ n: 'operation', l: 'Vous souhaitez', type: 'radio', o: ['Acheter (fourniture)', 'Louer', 'Fourniture et installation'] }],
    [{ n: 'categorie', l: 'Catégorie', type: 'checks', req: 1, o: ['Matériel industriel', 'Tubes et accessoires', 'Véhicules de transport', 'Matériel lourd', 'Matériel spécialisé', 'Poste d\'air comprimé'] }],
    [{ n: 'duree_location', l: 'Durée de location', type: 'select', o: ['Sans objet', 'Quelques jours', 'Quelques semaines', 'Plusieurs mois'] }, { n: 'chauffeur', l: 'Chauffeur ou opérateur', type: 'select', o: ['Non', 'Oui', 'À discuter'] }],
    [C.site, C.date],
    [besoin('Références, quantités et caractéristiques', 'Désignations, références, quantités, dimensions, débit, lieu de livraison…')], [{ ...C.fichiers, l: 'Liste de matériel ou fiche technique (facultatif)' }]] },
  informatique: { titre: 'Évaluation de vos besoins informatiques', bouton: 'Envoyer mon besoin informatique', champs: [
    [C.societe, C.nom], [C.tel, C.email],
    [{ n: 'objet', l: 'Votre demande porte sur', type: 'checks', req: 1, o: ['Audit informatique', 'Maintenance et support', 'Développement d\'application', 'Base de données', 'Réseau et serveurs', 'Cybersécurité', 'Intégration cloud', 'Autre'] }],
    [{ n: 'postes', l: 'Nombre de postes informatiques', type: 'select', o: ['1 à 5', '6 à 20', '21 à 50', '51 à 200', 'Plus de 200'] }, { n: 'interne', l: 'Service informatique interne', type: 'select', o: ['Aucun', 'Une personne', 'Une équipe'] }],
    [{ n: 'outils', l: 'Outils déjà en place', type: 'checks', o: ['Serveur dans les locaux', 'Messagerie professionnelle', 'Microsoft 365', 'Logiciel de gestion', 'Sauvegardes régulières', 'Antivirus'] }],
    [{ n: 'urgence', l: 'Urgence', type: 'select', o: ['Normale', 'Prioritaire', 'Urgente (incident en cours)'] }],
    [besoin('Décrivez votre situation et vos attentes', 'Problèmes rencontrés, projet envisagé, contraintes, délais…')], [C.fichiers]] },
  numerique: { titre: 'Configurer votre projet de gestion ou Microsoft 365', bouton: 'Envoyer mon projet', champs: [
    [C.societe, C.nom], [C.fonction, C.tel], [C.email],
    [{ n: 'solution', l: 'Solutions qui vous intéressent', type: 'checks', req: 1, o: ['ERP : ressources humaines et paie', 'ERP : comptabilité', 'ERP : achats, stocks, ventes', 'Microsoft 365', 'Outils collaboratifs', 'Tableaux de bord et données', 'Transformation digitale'] }],
    [{ n: 'utilisateurs', l: 'Nombre d\'utilisateurs', type: 'select', o: ['1 à 5', '6 à 20', '21 à 50', '51 à 200', 'Plus de 200'] }, { n: 'migration', l: 'Données à reprendre', type: 'select', o: ['Aucune', 'Fichiers Excel', 'Ancien logiciel', 'Messagerie existante', 'Je ne sais pas'] }],
    [{ n: 'attente', l: 'Vous souhaitez', type: 'radio', o: ['Une démonstration', 'Une consultation', 'Un devis'] }],
    [besoin('Votre organisation et vos objectifs', 'Outils actuels, difficultés, priorités, calendrier…')], [C.fichiers]] },
  formation: { titre: 'Demande de formation', bouton: 'Envoyer ma demande de formation', champs: [
    [C.societe, C.nom], [C.tel, C.email],
    [{ n: 'theme', l: 'Thème', type: 'select', req: 1, o: ['Métiers techniques', 'Sécurité au travail', 'Microsoft 365', 'Logiciel de gestion (ERP)', 'Bureautique', 'Sécurité informatique', 'Autre'] }, { n: 'participants', l: 'Nombre de participants', type: 'number', min: 1, max: 500 }],
    [{ n: 'format', l: 'Format', type: 'radio', o: ['Dans nos locaux', 'Sur site industriel', 'À distance', 'À définir'] }],
    [C.date], [besoin('Objectifs et niveau des participants')], [C.fichiers]] },
  brief: { titre: 'Brief créatif', bouton: 'Envoyer mon brief', champs: [
    [C.societe, C.nom], [C.tel, C.email],
    [{ n: 'projet', l: 'Votre projet', type: 'checks', req: 1, o: ['Site vitrine', 'Site e-commerce', 'Référencement ou Google Ads', 'Réseaux sociaux', 'Campagne digitale', 'Logo ou identité', 'Supports imprimés', 'Kakémono, roll-up, badges', 'Vidéo ou motion design', 'Spot TV ou radio'] }],
    [{ n: 'objectif', l: 'Objectif principal', type: 'select', o: ['Se faire connaître', 'Vendre ou recevoir des demandes', 'Recruter', 'Lancer un produit ou un événement', 'Moderniser notre image', 'Autre'] }, { n: 'budget', l: 'Budget envisagé', type: 'select', o: ['À définir avec vous', 'Moins de 250 000 FCFA', '250 000 à 1 000 000 FCFA', '1 000 000 à 3 000 000 FCFA', 'Plus de 3 000 000 FCFA'] }],
    [{ n: 'public', l: 'Public visé', max: 200, ph: 'Exemple : entreprises pétrolières de Pointe-Noire' }, { n: 'delai', l: 'Date souhaitée', type: 'date' }],
    [besoin('Décrivez votre projet', 'Messages clés, contenus disponibles, exemples appréciés, contraintes…')], [{ ...C.fichiers, l: 'Logo, exemples, contenus (facultatif)' }]] },
  qhse: { titre: 'Questionnaire préliminaire QHSE', bouton: 'Envoyer mon questionnaire', champs: [
    [C.societe, C.nom], [C.tel, C.email],
    [{ n: 'axes', l: 'Axes concernés', type: 'checks', req: 1, o: ['Qualité', 'Hygiène', 'Sécurité', 'Environnement'] }],
    [{ n: 'situation', l: 'Situation actuelle', type: 'select', o: ['Aucune démarche formalisée', 'Quelques procédures', 'Démarche en place à améliorer', 'Préparation d\'une certification'] }, { n: 'effectif', l: 'Effectif', type: 'number', min: 1, max: 100000 }],
    [besoin('Votre besoin', 'Exigences de vos clients, incidents récents, objectifs…')], [C.fichiers]] },
  candidature: { titre: 'Candidature', bouton: 'Envoyer ma candidature', candidat: 1, champs: [
    [{ n: 'nom', l: 'Nom', req: 1, max: 80, ac: 'family-name' }, { n: 'prenom', l: 'Prénom', req: 1, max: 80, ac: 'given-name' }],
    [C.tel, C.email], [{ n: 'ville', l: 'Ville de résidence', max: 80, ac: 'address-level2' }, { n: 'metier', l: 'Métier', type: 'select', o: metiers, req: 1 }],
    [{ n: 'experience', l: 'Années d\'expérience', type: 'select', o: ['Moins d\'1 an', '1 à 3 ans', '3 à 5 ans', '5 à 10 ans', 'Plus de 10 ans'] }, { n: 'disponibilite', l: 'Disponibilité', type: 'select', o: ['Immédiate', 'Sous 1 mois', 'Sous 3 mois', 'À convenir'] }],
    [{ n: 'offshore', l: 'Missions offshore', type: 'radio', o: ['Oui', 'Non', 'Déjà effectuées'] }],
    [{ n: 'cv', l: 'Votre CV', type: 'file', req: 1, aide: 'PDF, Word, JPG ou PNG, 5 Mo maximum.' }],
    [{ n: 'fichiers', l: 'Autres documents (facultatif)', type: 'file', multi: 1, aide: 'Lettre, diplômes, attestations : 3 fichiers au plus, 5 Mo maximum chacun.' }],
    [{ n: 'message', l: 'Message (facultatif)', type: 'textarea', max: 3000 }]] },
};

export const TYPES_DEMANDE = { devis: 'Devis', personnel: 'Personnel', recrutement: 'Recrutement', prestation: 'Prestation', accompagnement: 'Accompagnement', rappel: 'Rappel', contact: 'Contact', simulation: 'Simulation', intervention: 'Intervention', projet: 'Projet', materiel: 'Matériel', informatique: 'Informatique', numerique: 'ERP et Microsoft 365', formation: 'Formation', brief: 'Brief créatif', qhse: 'QHSE' };
export const champsPlats = (f) => FORMS[f].champs.flat();
