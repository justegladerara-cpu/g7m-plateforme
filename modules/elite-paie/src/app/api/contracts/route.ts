import { z } from "zod";
import { api, body, json } from "@/server/api";
import { q, q1, uid } from "@/server/db";
import { HttpError, audit, requireCtx } from "@/server/auth";
import { loadEmployee } from "@/server/employees";
import { finPeriodeEssai } from "@/lib/hr";

export const dynamic = "force-dynamic";
const d8 = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date AAAA-MM-JJ");

const schema = z.object({
  employee_id: z.string().min(1, "employé obligatoire"),
  type: z.enum(["CDI", "CDD", "STAGE"]),
  nature: z.enum(["initial", "avenant", "renouvellement", "rupture"]),
  categorie: z.enum(["ouvrier", "maitrise", "cadre", "stagiaire"]),
  date_debut: d8,
  date_fin: d8.nullable().optional().or(z.literal("").transform(() => null)),
  essai_renouvele: z.boolean().default(false),
  notes: z.string().max(2000).default(""),
}).superRefine((v, ctx) => {
  if (v.type !== "CDI" && !v.date_fin) ctx.addIssue({ code: "custom", path: ["date_fin"], message: "obligatoire pour un CDD ou un stage" });
  if (v.date_fin && v.date_fin < v.date_debut) ctx.addIssue({ code: "custom", path: ["date_fin"], message: "doit être après la date de début" });
});

function essai(v: z.infer<typeof schema>) {
  if (v.nature !== "initial") return null;
  return finPeriodeEssai(v.date_debut, v.categorie, { type: v.type, dateFin: v.date_fin, renouvele: v.essai_renouvele });
}

export const GET = api(async () => {
  const c = await requireCtx("contracts.view");
  const rows = await q(
    `SELECT k.*, e.nom, e.prenom, e.matricule, e.poste FROM contracts k JOIN employees e ON e.id=k.employee_id
     WHERE k.company_id=$1 ORDER BY k.date_debut DESC`, [c.company.id]);
  return json({ contracts: rows });
});

export const POST = api(async (req: Request) => {
  const c = await requireCtx("contracts.edit");
  const v = schema.parse(await body(req));
  const e = await loadEmployee(c.company.id, v.employee_id);
  const id = uid();
  await q(
    `INSERT INTO contracts (id,company_id,employee_id,type,nature,categorie,date_debut,date_fin,fin_essai,essai_renouvele,notes,statut)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
    [id, c.company.id, e.id, v.type, v.nature, v.categorie, v.date_debut, v.date_fin ?? null, essai(v), v.essai_renouvele, v.notes,
      v.nature === "rupture" ? "resilie" : "actif"]);
  // Le type de contrat de la fiche employé suit le dernier contrat (hors rupture)
  if (v.nature !== "rupture") await q("UPDATE employees SET type_contrat=$3, updated_at=now() WHERE company_id=$1 AND id=$2", [c.company.id, e.id, v.type]);
  await audit(c.company.id, c.user.id, "Contrat créé", `${v.type} ${v.nature} — ${e.prenom} ${e.nom}`);
  return json({ id }, 201);
});

export const PUT = api(async (req: Request) => {
  const c = await requireCtx("contracts.edit");
  const d = await body<any>(req);
  const k = await q1<any>("SELECT * FROM contracts WHERE company_id=$1 AND id=$2", [c.company.id, String(d.id)]);
  if (!k) throw new HttpError(404, "Contrat introuvable.");
  if (d.action === "resilier") {
    const date = d8.parse(d.date);
    await q("UPDATE contracts SET statut='resilie', date_fin=$3, notes=notes || $4 WHERE company_id=$1 AND id=$2",
      [c.company.id, k.id, date, d.motif ? `\nRésiliation : ${String(d.motif).slice(0, 500)}` : ""]);
    await audit(c.company.id, c.user.id, "Contrat résilié", date);
    return json({ ok: true });
  }
  const v = schema.parse(d);
  await q(
    `UPDATE contracts SET type=$3,nature=$4,categorie=$5,date_debut=$6,date_fin=$7,fin_essai=$8,essai_renouvele=$9,notes=$10 WHERE company_id=$1 AND id=$2`,
    [c.company.id, k.id, v.type, v.nature, v.categorie, v.date_debut, v.date_fin ?? null, essai(v), v.essai_renouvele, v.notes]);
  await audit(c.company.id, c.user.id, "Contrat modifié");
  return json({ ok: true });
});

export const DELETE = api(async (req: Request) => {
  const c = await requireCtx("contracts.edit");
  const id = new URL(req.url).searchParams.get("id");
  await q("DELETE FROM contracts WHERE company_id=$1 AND id=$2", [c.company.id, id]);
  await audit(c.company.id, c.user.id, "Contrat supprimé");
  return json({ ok: true });
});
