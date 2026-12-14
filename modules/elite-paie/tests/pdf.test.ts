import { describe, it, expect } from "vitest";
import fs from "node:fs";
import { payslipsPdf, tablePdf } from "../src/lib/pdf";
import { calculBulletin } from "../src/lib/payroll/engine";
import { ecrituresBulletin, mergeComptes, centraliser } from "../src/lib/ohada";

const result = calculBulletin(
  { salaireBase: 450000, sursalaire: 25000, primeRentabilite: 30000, primeDiplome: 0, primeLogement: 60000, indemniteConges: 0, autresGains: 0, indemTransport: 25000, indemRepresentation: 10000, marie: true, enfants: 2, tauxAnciennete: 5 },
  { joursPresents: 24, hs25: 4, acompte: 25000, avance: 10000, pharmacie: 5000, primeExceptionnelle: 40000, bonCaisse: 20000 },
);
const doc = {
  numero: "202611-00042", annee: 2026, mois: 11,
  data: {
    employee: { nom: "MOUKALA", prenom: "Jean", matricule: "EMP0042", poste: "Comptable", departement: "Finance", type_contrat: "CDI", date_embauche: "2021-03-01", situation: "marie", enfants: 2, numero_cnss: "CN123", banque: "BGFI", anciennete: 5, tauxAnciennete: 5 },
    company: { raison_sociale: "Société Démo Congo SA", adresse: "12, avenue Charles de Gaulle", ville: "Pointe-Noire", rccm: "CG-PNR-01", niu: "M123", telephone: "+242 06 000 00 00", email: "rh@demo.test", convention: "Commerce", mention_legale: "Bulletin établi conformément au Code du travail de la République du Congo." },
    inputs: { joursPresents: 24, hs10: 0, hs25: 4, hs50: 0, hs100: 0, heuresDeduites: 0, acompte: 25000, avance: 10000, pharmacie: 5000, primeExceptionnelle: 40000, bonCaisse: 20000 },
    result,
  },
};

describe("exports PDF et OHADA", () => {
  it("génère un bulletin PDF pour chaque modèle", () => {
    for (const m of ["essentiel", "corporate", "moderne"] as const) {
      const pdf = payslipsPdf([doc, doc], null, m);
      expect(pdf.getNumberOfPages()).toBe(2);
      const buf = Buffer.from(pdf.output("arraybuffer"));
      expect(buf.subarray(0, 5).toString()).toBe("%PDF-");
      if (process.env.PDF_OUT) fs.writeFileSync(`${process.env.PDF_OUT}/bulletin-${m}.pdf`, buf);
    }
  });
  it("génère un tableau PDF", () => {
    const pdf = tablePdf({ title: "Bordereau CNSS", company: "Démo", head: ["A", "B", "C"], body: [["x", "y", 1000]], foot: ["", "T", 1000] });
    expect(Buffer.from(pdf.output("arraybuffer")).subarray(0, 5).toString()).toBe("%PDF-");
  });
  it("produit des écritures OHADA équilibrées (national et non national)", () => {
    for (const nn of [false, true]) {
      const e = ecrituresBulletin(result, nn, mergeComptes());
      const d = e.reduce((s, x) => s + x.debit, 0), c = e.reduce((s, x) => s + x.credit, 0);
      expect(Math.round(d)).toBe(Math.round(c));
      expect(e.find((x) => x.compte === "4211")!.credit).toBe(40000);
      expect(e.some((x) => x.compte === (nn ? "6621" : "6611"))).toBe(true);
    }
    const j = centraliser([...ecrituresBulletin(result, false, mergeComptes()), ...ecrituresBulletin(result, true, mergeComptes())]);
    expect(Math.round(j.reduce((s, x) => s + x.debit - x.credit, 0))).toBe(0);
  });
});
