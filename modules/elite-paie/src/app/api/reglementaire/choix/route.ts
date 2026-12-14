import { api, json } from "@/server/api";
import { q } from "@/server/db";
import { requireCtx } from "@/server/auth";
import { ensureReg, minimumsApplicables } from "@/server/reglementaire";

export const dynamic = "force-dynamic";

/** Conventions et classifications documentées, avec le minimum conventionnel applicable aujourd'hui (lecture seule). */
export const GET = api(async () => {
  await requireCtx();
  await ensureReg();
  const convs = await q<any>("SELECT id, nom, convention_paie FROM reg_conventions ORDER BY nom");
  const cls = await q<any>("SELECT id, convention_id, categorie, echelon, classe, niveau FROM reg_classifications ORDER BY convention_id, rang");
  const mins = await minimumsApplicables(cls.map((c) => c.id));
  return json({
    conventions: convs.map((c) => ({
      ...c,
      classifications: cls.filter((k) => k.convention_id === c.id).map((k) => {
        const m = mins.get(k.id);
        return {
          id: k.id, libelle: [k.categorie, k.classe, k.niveau, k.echelon].filter(Boolean).join(" — "),
          minimum: m?.montant ?? null, grille: m?.grille ?? null, date_effet: m?.date_effet ?? null, fiabilite: m?.fiabilite ?? "non_retrouve",
        };
      }),
    })),
  });
});
