/** Documents collectés (bibliotheque/pdf) et état de leur exploitation. */
export interface DocumentCollecte {
  fichier: string;
  titre: string;
  secteur: string;
  origine: "OARH" | "UNICONGO";
  url: string;
  etat: "extrait" | "partiel" | "a_traiter" | "illisible";
  note?: string;
}

const O = (chemin: string, titre: string, secteur: string, etat: DocumentCollecte["etat"], note?: string): DocumentCollecte => ({
  fichier: `oarh/${decodeURIComponent(chemin.split("/").pop()!)}`, titre, secteur, origine: "OARH", url: `https://www.oarh.cg/wp-content/uploads/${chemin}`, etat, note,
});
const U = (chemin: string, titre: string, secteur: string, etat: DocumentCollecte["etat"], note?: string): DocumentCollecte => ({
  fichier: `unicongo/${chemin.split("/").pop()}`, titre, secteur, origine: "UNICONGO", url: `https://www.unicongo.cg/wp-content/uploads/${chemin}`, etat, note,
});

export const DOCUMENTS: DocumentCollecte[] = [
  O("2021/06/CONVENTION-COLLECTIVE-DU-COMMERCE-1.pdf", "Convention collective du Commerce (3 août 2011)", "commerce", "extrait"),
  U("2024/02/Convention-Collective-Commerce.pdf", "Convention collective du Commerce (04 août 2011)", "commerce", "extrait", "Doublon de la version OARH."),
  U("2025/11/Protocole-daccord-Grille-salariale-du-05-Avril-2024.pdf", "Protocole d'accord — grille du Commerce (16 octobre 2024, effet janvier 2025)", "commerce", "extrait"),
  O("2021/06/Convention-Collective-des-Banques-Congo-cLEAN.pdf", "Convention des banques, assurances et assureurs-conseils (juin 2011)", "banque", "extrait"),
  O("2022/11/Convention-Collective-de-lHotellerie-et-Assimiles.pdf", "Convention de l'Hôtellerie et assimilés (1er mars 2010)", "hotellerie", "extrait", "Montants des diplômes et de la traduction illisibles."),
  U("2024/02/Convention-Collective-Hotellerie-et-Catering.pdf", "Convention Hôtellerie et catering (30 mars 2010)", "hotellerie", "extrait", "Même texte que la version OARH."),
  U("2025/11/Annexe-III-Specifique-au-Catering-Petrolier-et-Gazier.pdf", "Annexe III spécifique au catering pétrolier et gazier", "hotellerie", "a_traiter"),
  U("2024/02/Convention-Collective-Petrole-derniere-version.pdf", "Convention des entreprises de recherche et production d'hydrocarbures (PV 1er janvier 2019)", "petrole", "partiel", "Définitions des catégories et primes à saisir."),
  U("2024/02/Grille-salariale-Petrole-signee-le-23-fevrier-2023-3.pdf", "Grille hydrocarbures au 1er janvier 2023", "petrole", "partiel", "Saisie, montants à contrôler (scan pivoté)."),
  O("2022/11/Convention-collective-des-dhydrocarbures.pdf", "Convention collective des hydrocarbures (copie OARH)", "petrole", "a_traiter"),
  U("2024/02/Cc-Para-Petrole-2022-1.pdf", "Convention des entreprises de services pétroliers (5 février 2010) et barèmes jusqu'au 1er juillet 2023", "petrole", "extrait"),
  O("2022/10/Convention-collective-des-entreprises-de-services-petroliers.pdf", "Convention des services pétroliers (copie OARH)", "petrole", "a_traiter"),
  O("2022/11/Convention-Collective-Specifique-fixant-les-conditions-demploi-des-marins-du-secteur-mines-et-petrole.pdf", "Convention spécifique des marins du secteur mines et pétrole", "petrole", "illisible", "Pages numérisées en miroir : OCR impossible, lecture humaine nécessaire."),
  O("2022/07/Convention-Collecticve-de-Batiment-Travaux-Publics-et-des-Activites-Connexes.pdf", "Convention du BTP et des activités connexes", "btp", "a_traiter"),
  U("2024/02/Convention-BTP-News.pdf", "Convention du BTP (31 décembre 2008)", "btp", "a_traiter"),
  O("2022/07/Convention-Collective-de-lIndustrie-et-Metallurgie-3.pdf", "Convention de l'Industrie et de la Métallurgie", "industrie", "a_traiter", "OCR réalisé."),
  U("2024/02/Convention-Industrie1.pdf", "Convention de l'Industrie", "industrie", "a_traiter"),
  O("2022/10/Convention-collective-des-transports-aeriens.pdf", "Convention des transports aériens", "transport", "a_traiter", "OCR réalisé."),
  U("2024/02/convention-collective-aerien.pdf", "Convention des transports aériens (1er juillet 1991)", "transport", "a_traiter"),
  O("2022/11/Convention-collective-des-auxiliaires-des-transports-et-assimiles.pdf", "Convention des auxiliaires de transport et assimilés", "transport", "a_traiter"),
  U("2024/03/Auxiliaires-de-Transport.pdf", "Convention des auxiliaires de transport (janvier 2024)", "transport", "a_traiter"),
  O("2021/06/Convention-Collective-des-T%C3%A9l%C3%A9communications-et-des-Technologies-associ%C3%A9es.pdf", "Convention des télécommunications et technologies associées", "telecom", "a_traiter"),
  U("2024/02/Convention-NTIC.pdf", "Convention NTIC", "telecom", "a_traiter", "La copie s'arrête à la page 79 : l'annexe 2 (grille salariale, annoncée page 81) n'y figure pas. Grille non retrouvée."),
  U("2024/02/CC-applicable-aux-personnel-de-lInformation-et-de-la-Comm.pdf", "Convention du personnel de l'information et de la communication (7 janvier 2009)", "telecom", "a_traiter"),
  O("2022/11/Convention-ARPCE.pdf", "Convention d'entreprise ARPCE", "telecom", "a_traiter", "Convention d'entreprise."),
  O("2022/11/Convention-Collective-des-Entreprises-Agricoles-et-Forestieres.pdf", "Convention des entreprises agricoles et forestières", "agriculture", "a_traiter"),
  U("2024/02/Convention-Agri-foret.pdf", "Convention agriculture-forêt", "agriculture", "a_traiter"),
  U("2025/12/Convention-collective-des-entreprises-forestieres.pdf", "Convention des entreprises forestières (2020)", "agriculture", "a_traiter"),
  O("2022/10/Convention-colletive-des-entreprises-forestieres-en-republique-du-Congo.pdf", "Convention des entreprises forestières (copie OARH)", "agriculture", "a_traiter"),
  U("2024/02/Convention-dexploitation-Miniere.pdf", "Convention des mines (22 février 2013)", "mines", "partiel", "Grille et primes saisies ; annexe 1 (classification) numérisée de travers, à saisir."),
  U("2024/02/Convention-du-secteur-de-la-peche-Maritime-Industrielle.pdf", "Convention de la pêche maritime industrielle", "agriculture", "a_traiter"),
  U("2025/12/convention-collective-des-officines-de-pharmacies.pdf", "Convention des officines de pharmacie", "sante", "a_traiter"),
  O("2022/10/Convention-collective-des-boulangeries-de-la-republique-du-Congo.pdf", "Convention des boulangeries", "industrie", "a_traiter"),
  U("2025/12/Convention-Collective-des-Boulangeries.pdf", "Convention des boulangeries (UNICONGO)", "industrie", "a_traiter"),
  U("2024/02/convention-domestique-de-maison.pdf", "Personnel domestique (arrêté n°1868)", "services", "a_traiter"),
  U("2024/02/Convention-Bam.pdf", "Convention BAM (7 juin 2011)", "services", "a_traiter"),
  O("2023/04/CONVENTION-COLLECTIVE-APPLICABLE-AU-PERSONNEL-DE-LA-SOCIETE-NATIONALE-DELECTRICITE.pdf", "Convention d'entreprise de la Société nationale d'électricité", "energie", "a_traiter", "Convention d'entreprise."),
  O("2022/08/Convention-Collective-SOPRIM.pdf", "Convention d'entreprise SOPRIM", "industrie", "a_traiter", "Convention d'entreprise."),
  O("2021/06/Convention-Collective-de-la-SOPECO-du-O4-juillet-2016.pdf", "Convention d'entreprise SOPECO (4 juillet 2016)", "industrie", "a_traiter", "Convention d'entreprise."),
];
