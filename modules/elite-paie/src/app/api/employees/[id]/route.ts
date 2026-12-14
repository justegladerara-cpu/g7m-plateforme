import { api, body, json } from "@/server/api";
import { q, q1 } from "@/server/db";
import { HttpError, audit, requireCtx } from "@/server/auth";
import { EMPLOYEE_FIELDS, employeeSchema } from "@/server/validators";
import { checkEmployeeLimit } from "@/server/employees";
import { removeDocumentFiles } from "@/server/vault";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ id: string }> };

async function load(companyId: string, id: string) {
  const e = await q1<any>("SELECT * FROM employees WHERE company_id=$1 AND id=$2", [companyId, id]);
  if (!e) throw new HttpError(404, "Employé introuvable.");
  return e;
}

export const GET = api(async (_req: Request, { params }: P) => {
  const c = await requireCtx(["employees.view", "payroll.view"]);
  return json({ employee: await load(c.company.id, (await params).id) });
});

export const PUT = api(async (req: Request, { params }: P) => {
  const c = await requireCtx("employees.edit");
  const { id } = await params;
  const before = await load(c.company.id, id);
  const d = employeeSchema.parse(await body(req));
  if (d.statut === "actif" && before.statut !== "actif") await checkEmployeeLimit(c.company, c.plan, 1);
  const cols = EMPLOYEE_FIELDS;
  await q(
    `UPDATE employees SET ${cols.map((k, i) => `${k}=$${i + 3}`).join(",")}, updated_at=now() WHERE company_id=$1 AND id=$2`,
    [c.company.id, id, ...cols.map((k) => (d as any)[k] ?? null)]);
  await audit(c.company.id, c.user.id, "Modification d'un employé", `${d.prenom} ${d.nom}`);
  return json({ ok: true });
});

export const DELETE = api(async (_req: Request, { params }: P) => {
  const c = await requireCtx("employees.edit");
  const { id } = await params;
  const e = await load(c.company.id, id);
  const docs = await q<any>("SELECT storage_key FROM documents WHERE company_id=$1 AND employee_id=$2", [c.company.id, id]);
  await q("DELETE FROM employees WHERE company_id=$1 AND id=$2", [c.company.id, id]);
  await removeDocumentFiles(docs.map((d) => d.storage_key));
  await audit(c.company.id, c.user.id, "Suppression d'un employé et de ses bulletins", `${e.prenom} ${e.nom}`);
  return json({ ok: true });
});
