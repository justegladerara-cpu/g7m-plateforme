import type { Source } from "../types";

/** Date de la collecte documentaire. */
export const COLLECTE = "2026-12-13";

/** Secrétariat général du Gouvernement : index officiel des textes et Journal officiel. */
export const sgg = (url: string): Source => ({ nom: "Secrétariat général du Gouvernement (sgg.cg)", type: "officiel", url, consulte_le: COLLECTE });

const base = (p: string) => p.split("/").pop()!;

/**
 * OARH (oarh.cg) : met en ligne le scan des conventions signées et déposées.
 * Le site n'est pas un diffuseur officiel : source secondaire, même si le scan montre le texte signé.
 * `chemin` = partie après /wp-content/uploads/ (ex. "2021/06/Fichier.pdf").
 */
export const oarh = (chemin: string): Source => ({
  nom: "OARH — oarh.cg (scan du texte signé)", type: "secondaire", fichier: `oarh/${base(decodeURIComponent(chemin))}`,
  url: `https://www.oarh.cg/wp-content/uploads/${chemin}`, consulte_le: COLLECTE,
});

/** UNICONGO : organisation patronale signataire de la plupart des conventions (diffusion institutionnelle, non officielle). */
export const unicongo = (chemin: string): Source => ({
  nom: "UNICONGO — unicongo.cg (organisation patronale signataire)", type: "secondaire", fichier: `unicongo/${base(chemin)}`,
  url: `https://www.unicongo.cg/wp-content/uploads/${chemin}`, consulte_le: COLLECTE,
});

export const cleiss = (url: string): Source => ({ nom: "CLEISS (France) — fiche Congo", type: "secondaire", url, consulte_le: COLLECTE });
export const presse = (nom: string, url: string): Source => ({ nom, type: "secondaire", url, consulte_le: COLLECTE });
