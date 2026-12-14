import { describe, expect, it } from "vitest";
import { genererSalaries, seeded } from "../src/lib/fictifs";

describe("salariés fictifs", () => {
  const ref = new Date(2026, 11, 13);
  const list = genererSalaries(40, { ref, smig: 70400, rng: seeded(42) });

  it("génère des fiches complètes, sans doublon de nom", () => {
    expect(list).toHaveLength(40);
    expect(new Set(list.map((s) => `${s.nom} ${s.prenom}`)).size).toBe(40);
    for (const s of list) {
      expect(s.nom).toMatch(/^[A-Z]+$/);
      expect(s.prenom.length).toBeGreaterThan(1);
      expect(s.salaire_base % 1000).toBe(0);
    }
    expect(new Set(list.map((s) => s.type_contrat)).size).toBeGreaterThan(1);
  });

  it("respecte le SMIG, les dates et les contrats", () => {
    for (const s of list) {
      if (s.type_contrat !== "STAGE") expect(s.salaire_base).toBeGreaterThanOrEqual(70400);
      expect(s.date_embauche <= "2026-12-13").toBe(true);
      expect(s.date_naissance < s.date_embauche).toBe(true);
      if (s.dernier_conge) expect(s.dernier_conge > s.date_embauche && s.dernier_conge <= "2026-12-13").toBe(true);
      expect(s.email.endsWith("@exemple.test")).toBe(true);
      if (s.type_contrat === "CDI") expect(s.date_fin_contrat).toBeNull();
      else expect(s.date_fin_contrat! > s.date_embauche).toBe(true);
    }
  });

  it("évite les noms déjà présents et reste reproductible", () => {
    const deja = new Set(list.slice(0, 10).map((s) => `${s.nom} ${s.prenom}`));
    const autres = genererSalaries(10, { ref, rng: seeded(42), exclus: deja });
    for (const s of autres) expect(deja.has(`${s.nom} ${s.prenom}`)).toBe(false);
    expect(genererSalaries(5, { ref, rng: seeded(7) })).toEqual(genererSalaries(5, { ref, rng: seeded(7) }));
  });
});
