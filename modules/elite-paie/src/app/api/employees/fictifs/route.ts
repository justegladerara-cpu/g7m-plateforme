import { z } from "zod";
import { api, body, json } from "@/server/api";
import { q, uid } from "@/server/db";
import { audit, requireCtx } from "@/server/auth";
import { employeeSchema } from "@/server/validators";
import { checkEmployeeLimit, insertEmployee } from "@/server/employees";
import { companySettings } from "@/lib/company";
import { genererSalaries } from "@/lib/fictifs";
import { finPeriodeEssai } from "@/lib/hr";
import { PLANS } from "@/lib/permissions";

export const dynamic = "force-dynamic";

/** Crée des salariés fictifs aux noms congolais (démonstrations, tests), avec leur contrat si demandé. */
export const POST = api(async (req: Request) => {
  const c = await requireCtx("employees.edit");
  const d = z.object({
    nombre: z.coerce.number().int().min(1, "1 salarié au moins").max(50, "50 salariés au plus par génération"),
    contrats: z.boolean().default(true),
  }).parse(await body(req));
  await checkEmployeeLimit(c.company, c.plan, d.nombre);
  const existants = await q<any>("SELECT nom, prenom FROM employees WHERE company_id=$1", [c.company.id]);
  const P = companySettings(c.company).params;
  const list = genererSalaries(d.nombre, { smig: P.smig, exclus: new Set(existants.map((e) => `${e.nom} ${e.prenom}`)) });
  const avecContrats = d.contrats && PLANS[c.plan].rh;
  const ids: string[] = [];
  for (const s of list) {
    const { categorie, date_fin_contrat, ...fiche } = s;
    const v = employeeSchema.parse(fiche);
    const id = await insertEmployee(c.company.id, v);
    ids.push(id);
    if (avecContrats) {
      const essai = finPeriodeEssai(s.date_embauche, categorie, { type: s.type_contrat, dateFin: date_fin_contrat });
      await q(
        `INSERT INTO contracts (id,company_id,employee_id,type,nature,categorie,date_debut,date_fin,fin_essai,notes,statut)
         VALUES ($1,$2,$3,$4,'initial',$5,$6,$7,$8,$9,'actif')`,
        [uid(), c.company.id, id, s.type_contrat, categorie, s.date_embauche, date_fin_contrat, essai, "Contrat fictif (démonstration)"]);
    }
  }
  await audit(c.company.id, c.user.id, "Salariés fictifs générés", `${list.length} salarié(s)${avecContrats ? " avec contrat" : ""}`);
  return json({ count: list.length, ids, contrats: avecContrats, noms: list.map((s) => `${s.prenom} ${s.nom}`) }, 201);
});
