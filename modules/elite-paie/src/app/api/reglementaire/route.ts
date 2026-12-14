import { api, json } from "@/server/api";
import { q } from "@/server/db";
import { requireCtx } from "@/server/auth";
import { dernieresVerifications, ensureReg } from "@/server/reglementaire";
import { DOCUMENTS } from "@/lib/reglementaire/data/documents";

export const dynamic = "force-dynamic";

/** Toute la base réglementaire (lecture seule), avec la dernière vérification humaine de chaque élément. */
export const GET = api(async () => {
  await requireCtx();
  await ensureReg();
  const [secteurs, textes, conventions, classifications, grilles, salaires, avantages, meta, verifs] = await Promise.all([
    q<any>("SELECT id, nom, description, constat, conventions FROM reg_secteurs ORDER BY ordre"),
    q<any>("SELECT data FROM reg_textes ORDER BY COALESCE(date_signature, date_effet, '') DESC"),
    q<any>("SELECT data FROM reg_conventions ORDER BY nom"),
    q<any>("SELECT data FROM reg_classifications ORDER BY convention_id, rang"),
    q<any>("SELECT data FROM reg_grilles ORDER BY convention_id, date_effet DESC NULLS LAST"),
    q<any>("SELECT grille_id, classification_id, montant, indice, fiabilite, note FROM reg_salaires"),
    q<any>("SELECT data FROM reg_avantages"),
    q<any>("SELECT key, value FROM reg_meta"),
    dernieresVerifications(),
  ]);
  const lignes = new Map<string, any[]>();
  for (const s of salaires) {
    const l = lignes.get(s.grille_id) || [];
    l.push({ classification_id: s.classification_id, montant: s.montant, indice: s.indice ?? undefined, fiabilite: s.fiabilite, note: s.note ?? undefined });
    lignes.set(s.grille_id, l);
  }
  return json({
    secteurs,
    textes: textes.map((r) => r.data),
    conventions: conventions.map((r) => r.data),
    classifications: classifications.map((r) => r.data),
    grilles: grilles.map((r) => ({ ...r.data, lignes: lignes.get(r.data.id) || [] })),
    avantages: avantages.map((r) => r.data),
    documents: DOCUMENTS,
    verifications: verifs,
    meta: Object.fromEntries(meta.map((m) => [m.key, m.value])),
  });
});
