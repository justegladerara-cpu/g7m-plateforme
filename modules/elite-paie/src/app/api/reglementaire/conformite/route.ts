import { api, json } from "@/server/api";
import { q } from "@/server/db";
import { requireCtx } from "@/server/auth";
import { ensureReg, minimumsApplicables } from "@/server/reglementaire";
import { companySettings } from "@/lib/company";

export const dynamic = "force-dynamic";

/**
 * Contrôle des salaires de base des salariés actifs de l'entreprise :
 * SMIG et minimum conventionnel de la classification rattachée.
 * Lecture seule : aucun salaire ni bulletin n'est modifié.
 */
export const GET = api(async () => {
  const c = await requireCtx("employees.view");
  await ensureReg();
  const smig = companySettings(c.company).params.smig;
  const emps = await q<any>(
    `SELECT id, matricule, nom, prenom, poste, salaire_base, sursalaire, reg_classification_id
     FROM employees WHERE company_id=$1 AND statut='actif' ORDER BY nom, prenom`, [c.company.id]);
  const ids = [...new Set(emps.map((e) => e.reg_classification_id).filter(Boolean))] as string[];
  const mins = await minimumsApplicables(ids);
  const cls = ids.length
    ? await q<any>(`SELECT c.id, c.categorie, c.classe, c.echelon, v.nom AS convention FROM reg_classifications c JOIN reg_conventions v ON v.id=c.convention_id WHERE c.id = ANY($1)`, [ids])
    : [];
  const byId = new Map(cls.map((k) => [k.id, k]));
  const lignes = emps.map((e) => {
    const k = e.reg_classification_id ? byId.get(e.reg_classification_id) : null;
    const m = e.reg_classification_id ? mins.get(e.reg_classification_id) : undefined;
    const base = Number(e.salaire_base) || 0;
    const anomalies: string[] = [];
    if (base > 0 && base < smig) anomalies.push("Salaire de base inférieur au SMIG");
    if (m?.montant != null && base < m.montant) anomalies.push("Salaire de base inférieur au minimum conventionnel");
    if (e.reg_classification_id && !k) anomalies.push("Classification rattachée introuvable dans la base");
    return {
      id: e.id, matricule: e.matricule, nom: `${e.prenom} ${e.nom}`.trim(), poste: e.poste, salaire_base: base,
      convention: k?.convention ?? null, classification: k ? [k.categorie, k.classe, k.echelon].filter(Boolean).join(" — ") : null,
      minimum: m?.montant ?? null, grille: m?.grille ?? null, date_grille: m?.date_effet ?? null, fiabilite_minimum: m?.fiabilite ?? null,
      ecart: m?.montant != null ? base - m.montant : null, anomalies,
      statut: anomalies.length ? "anomalie" : !e.reg_classification_id ? "non_rattache" : m?.montant == null ? "minimum_non_retrouve" : "conforme",
    };
  });
  return json({ smig, lignes });
});
