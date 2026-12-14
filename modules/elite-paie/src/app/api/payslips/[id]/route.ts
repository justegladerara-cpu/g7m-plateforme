import { api, json } from "@/server/api";
import { q, q1 } from "@/server/db";
import { HttpError, audit, requireCtx } from "@/server/auth";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ id: string }> };

export const GET = api(async (_req: Request, { params }: P) => {
  const c = await requireCtx(["history.view", "payroll.view", "dashboard.view"]);
  const p = await q1<any>(
    `SELECT p.*, e.personnel FROM payslips p JOIN employees e ON e.id=p.employee_id WHERE p.company_id=$1 AND p.id=$2`,
    [c.company.id, (await params).id]);
  if (!p) throw new HttpError(404, "Bulletin introuvable.");
  return json({ payslip: p, logo: c.company.logo, modele: c.company.modele });
});

export const DELETE = api(async (_req: Request, { params }: P) => {
  const c = await requireCtx("payroll.edit");
  const p = await q1<any>("SELECT numero FROM payslips WHERE company_id=$1 AND id=$2", [c.company.id, (await params).id]);
  if (!p) throw new HttpError(404, "Bulletin introuvable.");
  await q("DELETE FROM payslips WHERE company_id=$1 AND id=$2", [c.company.id, (await params).id]);
  await audit(c.company.id, c.user.id, "Bulletin supprimé", p.numero);
  return json({ ok: true });
});
