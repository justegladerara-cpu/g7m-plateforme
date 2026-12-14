import { z } from "zod";
import { api, body, json } from "@/server/api";

import { audit, requireCtx } from "@/server/auth";
import { employeeSchema } from "@/server/validators";
import { checkEmployeeLimit, insertEmployee } from "@/server/employees";
import { companySettings } from "@/lib/company";

export const dynamic = "force-dynamic";

/** Import en masse : les lignes invalides ou sous le SMIG sont rejetées avec leur motif. */
export const POST = api(async (req: Request) => {
  const c = await requireCtx("employees.edit");
  const { rows } = z.object({ rows: z.array(z.record(z.string(), z.any())).min(1).max(2000) }).parse(await body(req));
  const P = companySettings(c.company).params;
  const ok: any[] = [];
  const rejected: { ligne: number; motif: string }[] = [];
  rows.forEach((r, i) => {
    const res = employeeSchema.safeParse({ prenom: r.prenom || "-", ...r });
    if (!res.success) {
      const is = res.error.issues[0];
      return rejected.push({ ligne: i + 2, motif: `${is.path.join(".")} : ${is.message}` });
    }
    if (res.data.salaire_base + res.data.sursalaire < P.smig)
      return rejected.push({ ligne: i + 2, motif: `Salaire inférieur au SMIG (${P.smig} FCFA)` });
    ok.push(res.data);
  });
  if (!ok.length) return json({ imported: 0, rejected });
  await checkEmployeeLimit(c.company, c.plan, ok.filter((e) => e.statut === "actif").length);
  for (const e of ok) await insertEmployee(c.company.id, e);
  await audit(c.company.id, c.user.id, "Import Excel d'employés", `${ok.length} importé(s), ${rejected.length} rejeté(s)`);
  return json({ imported: ok.length, rejected });
});
