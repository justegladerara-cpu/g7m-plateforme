import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { calculBulletin, nombreParts, EmployeePay } from "../src/lib/payroll/engine";
import { tauxAnciennete, defaultBaremeAnciennete, anneesService } from "../src/lib/payroll/params";

const emp = (o: Partial<EmployeePay> = {}): EmployeePay => ({
  salaireBase: 300000, sursalaire: 0, primeRentabilite: 0, primeDiplome: 0, primeLogement: 0,
  indemniteConges: 0, autresGains: 0, indemTransport: 0, indemRepresentation: 0,
  marie: false, enfants: 0, tauxAnciennete: 0, ...o,
});

// Ancien moteur Elite Paie (v1) utilisé comme référence croisée.
const ctx: any = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "fixtures/engine-v1.js"), "utf8"), { window: ctx, globalThis: ctx });
const V1 = ctx.Paie;

describe("moteur de paie", () => {
  it("calcule un bulletin simple vérifié à la main (300 000, célibataire)", () => {
    const r = calculBulletin(emp(), {});
    expect(r.brut).toBe(300000);
    expect(r.cnss).toBe(12000);
    expect(r.imposableAnnuel).toBe(2764000);
    expect(r.its).toBe(23275);
    expect(r.camu).toBe(0);
    expect(r.tol).toBe(1000);
    expect(r.net).toBe(263725);
    expect(r.pension).toBe(24000);
    expect(r.pf).toBe(30090);
    expect(r.at).toBe(6750);
    expect(r.tus).toBe(22500);
    expect(r.patronal).toBe(83340);
    expect(r.cout).toBe(383340);
  });

  it.each([
    [150000, false, 0], [450000, true, 2], [900000, false, 1], [1500000, true, 4], [3000000, true, 0], [70400, false, 0],
  ])("concorde avec le moteur v1 (base %i, marié %s, %i enfants)", (base, marie, enfants) => {
    const a = calculBulletin(emp({ salaireBase: base, marie, enfants }), {});
    const b = V1.calcul({ base, primes: 0, anciennete: 0, nonImposable: 0, marie, enfants });
    expect(a.brut).toBe(b.brut);
    expect(a.cnss).toBe(b.cnss);
    expect(a.its).toBe(b.its);
    expect(a.camu).toBe(b.camu);
    expect(a.net).toBe(b.net);
    expect(a.patronal).toBe(b.patronal);
  });

  it("plafonne la CNSS à 1 200 000 et PF/AT à 600 000", () => {
    const r = calculBulletin(emp({ salaireBase: 2000000 }), {});
    expect(r.cnss).toBe(48000);
    expect(r.pension).toBe(96000);
    expect(r.pf).toBe(Math.round(600000 * 0.1003));
    expect(r.at).toBe(13500);
    expect(r.camu).toBe(Math.round((2000000 - 48000 - 500000) * 0.005));
  });

  it("déduit les absences du salaire de base uniquement, pas des primes", () => {
    const r = calculBulletin(emp({ salaireBase: 260000, primeLogement: 50000 }), { joursPresents: 13 });
    expect(r.baseProrata).toBe(130000);
    expect(r.lignes.find((l) => l.code === "LOGT")!.montant).toBe(50000);
    expect(r.brut).toBe(180000);
  });

  it("calcule les heures supplémentaires sur le taux horaire", () => {
    const r = calculBulletin(emp({ salaireBase: 173330 }), { hs25: 10 });
    expect(r.lignes.find((l) => l.code === "HS25")!.montant).toBe(12500);
  });

  it("met les avances et acomptes en retenues sans toucher au brut ni à l'ITS", () => {
    const a = calculBulletin(emp(), {});
    const b = calculBulletin(emp(), { acompte: 20000, avance: 10000, pharmacie: 5000 });
    expect(b.brut).toBe(a.brut);
    expect(b.its).toBe(a.its);
    expect(b.avancesAcomptes).toBe(35000);
    expect(b.net).toBe(a.net - 35000);
  });

  it("ajoute les indemnités non imposables au net et au coût", () => {
    const a = calculBulletin(emp(), {});
    const b = calculBulletin(emp({ indemTransport: 25000, indemRepresentation: 15000 }), {});
    expect(b.brut).toBe(a.brut);
    expect(b.net).toBe(a.net + 40000);
    expect(b.cout).toBe(a.cout + 40000);
  });

  it("applique les rubriques personnalisées", () => {
    const r = calculBulletin(emp(), {}, null, [
      { id: "a", nom: "Caisse convention", sens: "retenue", mode: "pct", valeur: 2.27, base: "brut", actif: true },
      { id: "b", nom: "Fonds de construction", sens: "patronale", mode: "pct", valeur: 2, base: "brut", actif: true },
      { id: "c", nom: "Mutuelle", sens: "retenue", mode: "fixe", valeur: 3000, base: "brut", actif: true },
    ]);
    expect(r.autresRetenuesSociales).toBe(6810 + 3000);
    expect(r.autresPatronales).toBe(6000);
  });

  it("respecte les paramètres modifiés", () => {
    const r = calculBulletin(emp(), {}, { tol: 2000, cnssSal: 0.05 });
    expect(r.tol).toBe(2000);
    expect(r.cnss).toBe(15000);
    expect(r.lignes.find((l) => l.code === "CNSS")!.taux).toBe("5 %");
  });

  it("gère le bon de caisse dans le net à virer", () => {
    const r = calculBulletin(emp(), { bonCaisse: 50000 });
    expect(r.netAVirer).toBe(r.net - 50000);
  });

  it("signale un salaire sous le SMIG", () => {
    expect(calculBulletin(emp({ salaireBase: 60000 }), {}).warnings.length).toBe(1);
  });

  it("calcule le quotient familial", () => {
    expect(nombreParts(false, 0)).toBe(1);
    expect(nombreParts(true, 0)).toBe(2);
    expect(nombreParts(false, 2)).toBe(2.5);
    expect(nombreParts(true, 3)).toBe(3.5);
    expect(nombreParts(true, 15)).toBe(6.5);
  });

  it("calcule l'ancienneté (barème Commerce)", () => {
    const b = defaultBaremeAnciennete();
    expect(tauxAnciennete(1, b)).toBe(0);
    expect(tauxAnciennete(2, b)).toBe(2);
    expect(tauxAnciennete(5, b)).toBe(5);
    expect(tauxAnciennete(28, b)).toBe(25);
    expect(tauxAnciennete(30, b)).toBe(30);
    expect(anneesService("2020-06-15", new Date("2026-06-14"))).toBe(5);
    expect(anneesService("2020-06-15", new Date("2026-06-15"))).toBe(6);
  });
});
