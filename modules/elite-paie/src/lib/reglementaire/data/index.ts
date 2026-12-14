import type { Avantage, Classification, Convention, Grille, Secteur, TexteReglementaire } from "../types";
import { AVANTAGES_LEGAUX, TEXTES_GENERAUX, TEXTES_SECONDAIRES } from "./textes";
import * as commerce from "./conv-commerce";
import * as hotellerie from "./conv-hotellerie";
import * as banques from "./conv-banques";
import * as hydrocarbures from "./conv-hydrocarbures";
import * as servicesPetroliers from "./conv-services-petroliers";
import * as mines from "./conv-mines";

/** Conventions extraites à ce jour (les autres sont listées comme sources à traiter). */
const CONVS = [commerce, banques, hotellerie, hydrocarbures, servicesPetroliers, mines];

export const secteurs: Secteur[] = [
  { id: "commerce", nom: "Commerce", description: "Entreprises commerciales.", conventions: ["commerce"] },
  { id: "petrole", nom: "Pétrole et gaz", description: "Recherche et production d'hydrocarbures, services pétroliers, raffinage.", conventions: [], constat: "Hydrocarbures : grille 2023 saisie (non vérifiée). Services pétroliers : barèmes 2023 saisis. Raffinage et catering pétrolier : documents collectés, extraction en cours." },
  { id: "btp", nom: "Bâtiment et travaux publics", description: "BTP et activités connexes.", conventions: [], constat: "Convention téléchargée : extraction en cours." },
  { id: "banque", nom: "Banque et assurance", description: "Banques, assurances, assureurs-conseils.", conventions: [] },
  { id: "hotellerie", nom: "Hôtellerie, restauration, catering", description: "Hôtels, restaurants, catering pétrolier.", conventions: [], constat: "L'annexe III spécifique au catering pétrolier et gazier reste à exploiter." },
  { id: "transport", nom: "Transport", description: "Transports aériens, auxiliaires de transport.", conventions: [], constat: "Conventions téléchargées : extraction en cours." },
  { id: "telecom", nom: "Télécommunications et TIC", description: "Télécoms, NTIC, information et communication.", conventions: [], constat: "Conventions téléchargées : extraction en cours." },
  { id: "industrie", nom: "Industrie et métallurgie", description: "Industrie, métallurgie.", conventions: [], constat: "Convention téléchargée et lue par OCR : extraction en cours." },
  { id: "mines", nom: "Mines", description: "Exploitation minière.", conventions: [], constat: "Convention du 22 février 2013 : grille et primes saisies ; définitions des catégories (annexe 1) à saisir." },
  { id: "agriculture", nom: "Agriculture et forêt", description: "Entreprises agricoles et forestières.", conventions: [], constat: "Conventions téléchargées : extraction à faire." },
  { id: "energie", nom: "Énergie", description: "Électricité.", conventions: [], constat: "Seule une convention d'entreprise (SNE) a été retrouvée." },
  { id: "sante", nom: "Santé privée", description: "Secteur médical privé, officines.", conventions: [], constat: "Aucune convention sectorielle en vigueur retrouvée : négociation ouverte par l'arrêté n°22706 du 17 octobre 2024. Convention des officines de pharmacie téléchargée." },
  { id: "enseignement", nom: "Enseignement privé", description: "Établissements d'enseignement privés.", conventions: [], constat: "Non retrouvé : aucune convention collective identifiée (l'administration du travail en appelait une en juin 2025)." },
  { id: "securite", nom: "Sécurité privée", description: "Gardiennage, sécurité.", conventions: [], constat: "Non retrouvé : aucune convention propre identifiée." },
  { id: "services", nom: "Prestations de services", description: "Services aux entreprises.", conventions: [], constat: "Non retrouvé : pas de convention propre identifiée." },
];

export const DATA = {
  secteurs: secteurs.map((s) => ({
    ...s, conventions: [...new Set([...s.conventions, ...CONVS.filter((c) => c.convention.secteurs.includes(s.id)).map((c) => c.convention.id)])],
  })) as Secteur[],
  textes: [...TEXTES_GENERAUX, ...TEXTES_SECONDAIRES, ...CONVS.flatMap((c) => c.textes)] as TexteReglementaire[],
  conventions: CONVS.map((c) => c.convention) as Convention[],
  classifications: CONVS.flatMap((c) => c.classifications) as Classification[],
  grilles: CONVS.flatMap((c) => c.grilles) as Grille[],
  avantages: [...AVANTAGES_LEGAUX, ...CONVS.flatMap((c) => c.avantages)] as Avantage[],
};
