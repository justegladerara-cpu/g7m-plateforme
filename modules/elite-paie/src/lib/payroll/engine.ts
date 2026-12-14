import { PayrollParams, RubriquePerso, mergeParams, pct } from "./params";

export interface EmployeePay {
  salaireBase: number;
  sursalaire: number;
  primeRentabilite: number;
  primeDiplome: number;
  primeLogement: number;
  indemniteConges: number;
  autresGains: number;
  indemTransport: number;
  indemRepresentation: number;
  marie: boolean;
  enfants: number;
  tauxAnciennete: number; // en %
  /** Base de la prime d'ancienneté si la convention prévoit un indice différent du salaire de base (0 = salaire de base). */
  baseAnciennete?: number;
}

export interface MonthInputs {
  joursPresents: number;
  hs10: number;
  hs25: number;
  hs50: number;
  hs100: number;
  heuresDeduites: number;
  acompte: number;
  avance: number;
  pharmacie: number;
  primeExceptionnelle: number;
  bonCaisse: number;
}

export const EMPTY_INPUTS = (joursMois = 26): MonthInputs => ({
  joursPresents: joursMois,
  hs10: 0,
  hs25: 0,
  hs50: 0,
  hs100: 0,
  heuresDeduites: 0,
  acompte: 0,
  avance: 0,
  pharmacie: 0,
  primeExceptionnelle: 0,
  bonCaisse: 0,
});

export type Section = "gain" | "retenue" | "indemnite" | "patronale";

export interface Ligne {
  code: string;
  libelle: string;
  section: Section;
  base?: number;
  taux?: string;
  montant: number;
}

export interface PayResult {
  lignes: Ligne[];
  brut: number;
  cnss: number;
  nbParts: number;
  imposableAnnuel: number;
  itsAnnuel: number;
  its: number;
  camu: number;
  tol: number;
  autresRetenuesSociales: number;
  avancesAcomptes: number;
  totalRetenues: number;
  indemnites: number;
  net: number;
  bonCaisse: number;
  netAVirer: number;
  pension: number;
  pf: number;
  at: number;
  tus: number;
  autresPatronales: number;
  patronal: number;
  cout: number;
  tauxHoraire: number;
  baseProrata: number;
  anciennete: number;
  warnings: string[];
}

const r = Math.round;
const n = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};

export function nombreParts(marie: boolean, enfants: number, max = 6.5): number {
  const e = Math.max(0, Math.floor(n(enfants)));
  let p = marie ? 2 : 1;
  if (e > 0) p += marie ? 0.5 * e : 1 + 0.5 * (e - 1);
  return Math.min(max, p);
}

export function impotParPart(q: number, P: PayrollParams): number {
  if (q <= 0) return 0;
  let tax = P.forfaitIts;
  let prev = P.tranches[0][0];
  for (let i = 1; i < P.tranches.length; i++) {
    const [lim, taux] = P.tranches[i];
    if (q > prev) tax += (Math.min(q, lim) - prev) * taux;
    prev = lim;
  }
  return tax;
}

/** ITS mensuel : (brut – CNSS) × 12, abattement, arrondi au millier, quotient familial, ÷ 12. */
export function calculIts(brut: number, cnss: number, parts: number, P: PayrollParams) {
  const annuelNet = (brut - cnss) * 12;
  const imposable = Math.max(0, Math.floor((annuelNet * (1 - P.abattement)) / 1000) * 1000);
  const itsAnnuel = brut > 0 ? r(impotParPart(imposable / parts, P) * parts) : 0;
  return { imposable, itsAnnuel, its: r(itsAnnuel / 12) };
}

export function calculBulletin(
  e: EmployeePay,
  inp: Partial<MonthInputs>,
  paramsOver?: Partial<PayrollParams> | null,
  rubriques: RubriquePerso[] = [],
): PayResult {
  const P = mergeParams(paramsOver);
  const I = { ...EMPTY_INPUTS(P.joursMois), ...inp };
  const warnings: string[] = [];
  const lignes: Ligne[] = [];

  const salaireBase = n(e.salaireBase);
  const sursalaire = n(e.sursalaire);
  if (salaireBase + sursalaire < P.smig)
    warnings.push(`Salaire de base + sursalaire inférieur au SMIG (${P.smig.toLocaleString("fr-FR")} FCFA).`);

  const jours = Math.min(Math.max(0, n(I.joursPresents)), P.joursMois);
  // Les absences réduisent uniquement le salaire de base (pas les primes).
  const baseProrata = r((salaireBase * jours) / P.joursMois);
  const tauxHoraire = (salaireBase + sursalaire) / P.heuresMois;
  const deduction = r(n(I.heuresDeduites) * (salaireBase / P.heuresMois));
  const baseAnc = n(e.baseAnciennete) > 0 ? r((n(e.baseAnciennete) * jours) / P.joursMois) : baseProrata;
  const anciennete = r((baseAnc * n(e.tauxAnciennete)) / 100);

  const gain = (code: string, libelle: string, montant: number, base?: number, taux?: string) => {
    if (montant) lignes.push({ code, libelle, section: "gain", montant: r(montant), base, taux });
  };
  gain("BASE", `Salaire de base (${jours}/${P.joursMois} j)`, baseProrata, salaireBase);
  if (deduction) gain("HDED", `Heures d'absence déduites (${n(I.heuresDeduites)} h)`, -deduction);
  gain("SURS", "Sursalaire", sursalaire);
  gain("ANC", "Prime d'ancienneté", anciennete, baseAnc, `${n(e.tauxAnciennete)} %`);
  gain("RENT", "Prime de rentabilité", n(e.primeRentabilite));
  gain("DIPL", "Prime de diplôme", n(e.primeDiplome));
  gain("LOGT", "Prime de logement", n(e.primeLogement));
  gain("ICP", "Indemnité de congés payés", n(e.indemniteConges));
  gain("AUTG", "Autres gains fixes", n(e.autresGains));
  const hs: [keyof MonthInputs, number, string][] = [
    ["hs10", P.majHs10, "HS10"],
    ["hs25", P.majHs25, "HS25"],
    ["hs50", P.majHs50, "HS50"],
    ["hs100", P.majHs100, "HS100"],
  ];
  for (const [k, maj, code] of hs) {
    const h = n(I[k]);
    if (h) gain(code, `Heures sup. majorées à ${pct(maj)} (${h} h)`, h * tauxHoraire * (1 + maj), r(tauxHoraire), pct(1 + maj));
  }
  gain("PEXC", "Prime exceptionnelle", n(I.primeExceptionnelle));

  const brut = Math.max(0, lignes.filter((l) => l.section === "gain").reduce((s, l) => s + l.montant, 0));

  // Retenues légales
  const plafCnss = Math.min(brut, P.plafondCnss);
  const plafPF = Math.min(brut, P.plafondPF);
  const cnss = r(plafCnss * P.cnssSal);
  const parts = nombreParts(!!e.marie, e.enfants, P.partsMax);
  const { imposable, itsAnnuel, its } = calculIts(brut, cnss, parts, P);
  const camu = r(Math.max(0, brut - cnss - P.seuilCamu) * P.camuSolidarite);
  const tol = brut > 0 ? P.tol : 0;
  const ret = (code: string, libelle: string, montant: number, base?: number, taux?: string) => {
    if (montant) lignes.push({ code, libelle, section: "retenue", montant: r(montant), base, taux });
  };
  ret("CNSS", "CNSS salariale (vieillesse)", cnss, plafCnss, pct(P.cnssSal));
  ret("ITS", `ITS (${parts} part${parts > 1 ? "s" : ""})`, its, imposable, "barème");
  ret("CAMU", "Contribution de solidarité CAMU", camu, Math.max(0, brut - cnss - P.seuilCamu), pct(P.camuSolidarite));
  ret("TOL", "Taxe d'occupation des locaux (TOL)", tol, undefined, "forfait");

  const baseOf = (b: RubriquePerso["base"]) =>
    b === "plafond_cnss" ? plafCnss : b === "plafond_pf" ? plafPF : b === "salaire_base" ? baseProrata : b === "net_imposable" ? brut - cnss : brut;

  let autresRetenuesSociales = 0;
  let autresPatronales = 0;
  const patronales: Ligne[] = [];

  // Cotisations à la caisse CAMU (optionnelles, sur le brut), distinctes de la contribution de solidarité.
  if (n(P.camuCaisse) && brut > 0) {
    const s = r(brut * n(P.camuCaisseSal));
    const p = r(brut * n(P.camuCaissePat));
    if (s) { autresRetenuesSociales += s; lignes.push({ code: "CAMC", libelle: "Cotisation caisse CAMU (salarié)", section: "retenue", montant: s, base: brut, taux: pct(n(P.camuCaisseSal)) }); }
    if (p) { autresPatronales += p; patronales.push({ code: "PCAMC", libelle: "Cotisation caisse CAMU (employeur)", section: "patronale", montant: p, base: brut, taux: pct(n(P.camuCaissePat)) }); }
  }
  for (const rb of rubriques.filter((x) => x.actif !== false)) {
    const base = baseOf(rb.base);
    const montant = rb.mode === "pct" ? r((base * n(rb.valeur)) / 100) : r(n(rb.valeur));
    if (!montant) continue;
    const l: Ligne = {
      code: `R_${rb.id}`,
      libelle: rb.nom,
      section: rb.sens === "retenue" ? "retenue" : "patronale",
      base: rb.mode === "pct" ? base : undefined,
      taux: rb.mode === "pct" ? `${n(rb.valeur).toLocaleString("fr-FR")} %` : "fixe",
      montant,
    };
    if (rb.sens === "retenue") {
      autresRetenuesSociales += montant;
      lignes.push(l);
    } else {
      autresPatronales += montant;
      patronales.push(l);
    }
  }

  const acompte = r(n(I.acompte));
  const avance = r(n(I.avance));
  const pharmacie = r(n(I.pharmacie));
  ret("ACPT", "Acompte", acompte);
  ret("AVNC", "Avance sur salaire", avance);
  ret("PHAR", "Pharmacie", pharmacie);
  const avancesAcomptes = acompte + avance + pharmacie;

  const totalRetenues = cnss + its + camu + tol + autresRetenuesSociales + avancesAcomptes;

  const indTransport = r(n(e.indemTransport));
  const indRep = r(n(e.indemRepresentation));
  if (indTransport) lignes.push({ code: "ITRA", libelle: "Indemnité de transport", section: "indemnite", montant: indTransport });
  if (indRep) lignes.push({ code: "IREP", libelle: "Indemnité de représentation", section: "indemnite", montant: indRep });
  const indemnites = indTransport + indRep;

  const net = brut - totalRetenues + indemnites;
  if (net < 0) warnings.push("Le net à payer est négatif : vérifiez les acomptes et avances.");
  const bonCaisse = Math.min(Math.max(0, r(n(I.bonCaisse))), Math.max(0, net));

  const pension = r(plafCnss * P.cnssPension);
  const pf = r(plafPF * P.pf);
  const at = r(plafPF * P.at);
  const tus = r(brut * P.tus);
  const pat = (code: string, libelle: string, montant: number, base: number, taux: string) =>
    montant && lignes.push({ code, libelle, section: "patronale", montant, base, taux });
  pat("PPEN", "CNSS patronale (vieillesse)", pension, plafCnss, pct(P.cnssPension));
  pat("PPF", "Prestations familiales", pf, plafPF, pct(P.pf));
  pat("PAT", "Accidents du travail / maladies professionnelles", at, plafPF, pct(P.at));
  pat("PTUS", "Taxe unique sur les salaires (TUS)", tus, brut, pct(P.tus));
  lignes.push(...patronales);
  const patronal = pension + pf + at + tus + autresPatronales;

  return {
    lignes,
    brut,
    cnss,
    nbParts: parts,
    imposableAnnuel: imposable,
    itsAnnuel,
    its,
    camu,
    tol,
    autresRetenuesSociales,
    avancesAcomptes,
    totalRetenues,
    indemnites,
    net,
    bonCaisse,
    netAVirer: net - bonCaisse,
    pension,
    pf,
    at,
    tus,
    autresPatronales,
    patronal,
    cout: brut + indemnites + patronal,
    tauxHoraire: r(tauxHoraire),
    baseProrata,
    anciennete,
    warnings,
  };
}
