import { api, json } from "@/server/api";
import { q } from "@/server/db";
import { requireCtx } from "@/server/auth";

export const dynamic = "force-dynamic";

/** Liste des bulletins (historique). Filtres : annee, mois, employeeId, full=1 pour inclure le détail. */
export const GET = api(async (req: Request) => {
  const c = await requireCtx(["history.view", "payroll.view"]);
  const u = new URL(req.url).searchParams;
  const where = ["p.company_id=$1"];
  const params: unknown[] = [c.company.id];
  const add = (sql: string, v: unknown) => { params.push(v); where.push(sql.replace("?", `$${params.length}`)); };
  if (u.get("annee")) add("p.annee=?", Number(u.get("annee")));
  if (u.get("mois")) add("p.mois=?", Number(u.get("mois")));
  if (u.get("employeeId")) add("p.employee_id=?", u.get("employeeId"));
  const limit = Math.min(Number(u.get("limit") || 5000), 5000);
  const full = u.get("full") === "1";
  const rows = await q(
    `SELECT p.id, p.employee_id, p.annee, p.mois, p.numero, p.brut, p.net, p.cout, p.cnss, p.its, p.camu, p.patronal, p.updated_at,
            e.nom, e.prenom, e.matricule, e.personnel ${full ? ", p.data" : ""}
     FROM payslips p JOIN employees e ON e.id=p.employee_id
     WHERE ${where.join(" AND ")} ORDER BY p.annee DESC, p.mois DESC, e.nom LIMIT ${limit}`, params);
  return json({ payslips: rows });
});
