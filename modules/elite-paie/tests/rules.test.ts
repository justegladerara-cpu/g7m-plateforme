import { describe, it, expect } from "vitest";
import { calculBulletin, EmployeePay } from "../src/lib/payroll/engine";
import { tauxAnciennete, defaultBaremeAnciennete } from "../src/lib/payroll/params";
import { baremeCongesConvention, normalizeConvention, CONVENTIONS } from "../src/lib/conventions";
import { resolveSettings } from "../src/lib/company";
import { droitsConges, finPeriodeEssai, echeanceDeclaration } from "../src/lib/hr";
import { ecrituresBulletin, mergeComptes } from "../src/lib/ohada";

const emp = (o: Partial<EmployeePay> = {}): EmployeePay => ({
  salaireBase: 300000, sursalaire: 0, primeRentabilite: 0, primeDiplome: 0, primeLogement: 0,
  indemniteConges: 0, autresGains: 0, indemTransport: 0, indemRepresentation: 0,
  marie: false, enfants: 0, tauxAnciennete: 0, ...o,
});

describe("conventions collectives", () => {
  it("liste 13 conventions et convertit les anciens libellés", () => {
    expect(CONVENTIONS).toHaveLength(13);
    expect(normalizeConvention("BTP")).toBe("Bâtiment et travaux publics");
    expect(normalizeConvention("inconnue")).toBe("Commerce");
  });
  it("barème Commerce : 2 % à 2 ans, 25 % à 29 ans, 30 % à 30 ans", () => {
    const b = defaultBaremeAnciennete("Commerce");
    expect([tauxAnciennete(1, b), tauxAnciennete(2, b), tauxAnciennete(29, b), tauxAnciennete(30, b)]).toEqual([0, 2, 25, 30]);
  });
  it("barème Banques : 7 % à 2 ans, 20 % à 15 ans, puis +2 %/an jusqu'à 40 %", () => {
    const b = defaultBaremeAnciennete("Banques et assurances");
    expect([tauxAnciennete(2, b), tauxAnciennete(15, b), tauxAnciennete(16, b), tauxAnciennete(17, b), tauxAnciennete(40, b)]).toEqual([7, 20, 22, 24, 40]);
  });
  it("barème Hydrocarbures plafonné à 32 %, forestier sans plafond, Générale = Commerce", () => {
    expect(tauxAnciennete(45, defaultBaremeAnciennete("Recherche et production d'hydrocarbures"))).toBe(32);
    expect(tauxAnciennete(40, defaultBaremeAnciennete("Entreprises forestières"))).toBe(40);
    expect(defaultBaremeAnciennete("Générale")).toEqual(defaultBaremeAnciennete("Commerce"));
  });
  it("les barèmes suivent la convention tant qu'aucun barème propre n'est enregistré", () => {
    const s = resolveSettings({}, "Bâtiment et travaux publics");
    expect(tauxAnciennete(40, s.baremeAnciennete)).toBe(28);
    expect(s.majorationConges[0]).toEqual([2, 3]);
    const own = resolveSettings({ baremeAnciennete: [[1, 50]] }, "Bâtiment et travaux publics");
    expect(own.baremeAnciennete).toEqual([[1, 50]]);
    expect(baremeCongesConvention("Générale")).toBeNull();
  });
});

describe("règles de paie complémentaires", () => {
  it("base d'ancienneté distincte du salaire de base, proratisée aux jours présents", () => {
    const r = calculBulletin(emp({ tauxAnciennete: 10, baseAnciennete: 200000 }), { joursPresents: 13 });
    expect(r.lignes.find((l) => l.code === "ANC")!.montant).toBe(10000); // 200 000 × 13/26 × 10 %
  });
  it("cotisations caisse CAMU : 2,27 % / 4,55 % du brut quand elles sont activées", () => {
    const off = calculBulletin(emp({ salaireBase: 1000000 }), {});
    const on = calculBulletin(emp({ salaireBase: 1000000 }), {}, { camuCaisse: 1 });
    expect(on.lignes.find((l) => l.code === "CAMC")!.montant).toBe(22700);
    expect(on.lignes.find((l) => l.code === "PCAMC")!.montant).toBe(45500);
    expect(off.net - on.net).toBe(22700);
    expect(on.patronal - off.patronal).toBe(45500);
    expect(on.camu).toBe(off.camu); // la contribution de solidarité reste calculée
    const e = ecrituresBulletin(on, false, mergeComptes());
    const d = e.reduce((s, l) => s + l.debit, 0), c = e.reduce((s, l) => s + l.credit, 0);
    expect(Math.round(d)).toBe(Math.round(c));
  });
  it("TUS : le taux appliqué est celui des paramètres (régime déclaré)", () => {
    const r = calculBulletin(emp({ salaireBase: 1000000 }), {}, { tus: 0.025, tusRegime: "petrolier" });
    expect(r.tus).toBe(25000);
  });
});

describe("contrats et congés", () => {
  it("période d'essai selon la catégorie, renouvellement et CDD", () => {
    expect(finPeriodeEssai("2026-02-01", "ouvrier")).toBe("2026-02-28");
    expect(finPeriodeEssai("2026-02-01", "maitrise")).toBe("2026-03-31");
    expect(finPeriodeEssai("2026-02-01", "cadre")).toBe("2026-04-30");
    expect(finPeriodeEssai("2026-01-01", "cadre", { renouvele: true })).toBe("2026-06-30");
    expect(finPeriodeEssai("2026-01-01", "cadre", { type: "CDD", dateFin: "2026-05-31" })).toBe("2026-01-15");
    expect(finPeriodeEssai("2026-01-01", "cadre", { type: "CDD", dateFin: "2026-12-31" })).toBe("2026-01-31");
  });
  it("congés : acquisition mensuelle depuis le dernier congé, avec jours d'ancienneté", () => {
    const d = droitsConges({ dateEmbauche: "2016-01-10", dernierConge: "2026-06-10", ref: new Date(2026, 11, 13), majoration: [[3, 3], [5, 5], [10, 6]] });
    expect(d.droitAnnuel).toBe(32);
    expect(d.mois).toBe(6);
    expect(d.acquis).toBe(16);
  });
  it("congés : 3 ans au plus sans date de dernier congé (prescription)", () => {
    const d = droitsConges({ dateEmbauche: "2010-03-01", ref: new Date(2026, 11, 13) });
    expect(d.prescrit).toBe(true);
    expect(d.mois).toBe(36);
    expect(d.acquis).toBe(78);
  });
  it("échéance de déclaration : le 15 du mois suivant, sans décalage de fuseau", () => {
    expect(echeanceDeclaration(2026, 11)).toBe("2026-12-15");
    expect(echeanceDeclaration(2026, 12)).toBe("2027-01-15");
  });
});
