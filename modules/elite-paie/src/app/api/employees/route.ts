import { api, body, json } from "@/server/api";
import { q } from "@/server/db";
import { audit, requireCtx } from "@/server/auth";
import { employeeSchema } from "@/server/validators";
import { checkEmployeeLimit, insertEmployee } from "@/server/employees";
import { companySettings } from "@/lib/company";

export const dynamic = "force-dynamic";

export const GET = api(async () => {
  const c = await requireCtx(["employees.view", "payroll.view", "contracts.view", "leaves.view", "documents.view", "history.view"]);
  const rows = await q("SELECT * FROM employees WHERE company_id=$1 ORDER BY statut, nom, prenom", [c.company.id]);
  return json({ employees: rows });
});

export const POST = api(async (req: Request) => {
  const c = await requireCtx("employees.edit");
  const d = employeeSchema.parse(await body(req));
  if (d.statut === "actif") await checkEmployeeLimit(c.company, c.plan, 1);
  const P = companySettings(c.company).params;
  const warning = d.salaire_base + d.sursalaire < P.smig
    ? `Attention : salaire de base + sursalaire inférieur au SMIG (${P.smig.toLocaleString("fr-FR")} FCFA).` : null;
  const id = await insertEmployee(c.company.id, d);
  await audit(c.company.id, c.user.id, "Ajout d'un employé", `${d.prenom} ${d.nom}`);
  return json({ id, warning }, 201);
});
