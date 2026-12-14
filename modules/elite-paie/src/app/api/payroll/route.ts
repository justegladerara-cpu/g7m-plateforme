import { z } from "zod";
import { api, body, json } from "@/server/api";
import { q, q1 } from "@/server/db";
import { HttpError, audit, requireCtx } from "@/server/auth";
import { inputsSchema, parsePeriod, periodSchema } from "@/server/validators";
import { computeFor, generatePayslip, inputsFor } from "@/server/payroll";
import { loadEmployee } from "@/server/employees";

export const dynamic = "force-dynamic";

/** GET ?employeeId&annee&mois : saisie du mois + aperçu calculé + bulletin existant. */
export const GET = api(async (req: Request) => {
  const c = await requireCtx("payroll.view");
  const { annee, mois } = parsePeriod(req.url);
  const employeeId = new URL(req.url).searchParams.get("employeeId");
  if (!employeeId) {
    // État de la période : employés actifs, saisie faite, bulletin généré
    const rows = await q<any>(
      `SELECT e.id, e.nom, e.prenom, e.matricule, e.poste,
              (pi.employee_id IS NOT NULL) AS saisie, p.id AS payslip_id, p.net, p.brut
       FROM employees e
       LEFT JOIN payroll_inputs pi ON pi.employee_id=e.id AND pi.annee=$2 AND pi.mois=$3
       LEFT JOIN payslips p ON p.employee_id=e.id AND p.annee=$2 AND p.mois=$3
       WHERE e.company_id=$1 AND e.statut='actif' ORDER BY e.nom, e.prenom`, [c.company.id, annee, mois]);
    return json({ employees: rows });
  }
  const emp = await loadEmployee(c.company.id, employeeId);
  const { inputs, saved, joursConges } = await inputsFor(c.company, emp.id, annee, mois);
  const { pay, result } = computeFor(c.company, emp, inputs, annee, mois);
  const payslip = await q1("SELECT id, numero, updated_at FROM payslips WHERE company_id=$1 AND employee_id=$2 AND annee=$3 AND mois=$4", [c.company.id, emp.id, annee, mois]);
  return json({ inputs, saved, joursConges, anciennete: pay.anciennete, tauxAnciennete: pay.tauxAnciennete, result, payslip });
});

/** POST : { action: "preview" | "save" | "generate", employeeId, annee, mois, inputs } ou { action: "generateAll", annee, mois } */
export const POST = api(async (req: Request) => {
  const d = await body<any>(req);
  const { annee, mois } = periodSchema.parse(d);
  if (d.action === "preview") {
    const c = await requireCtx("payroll.view");
    const emp = await loadEmployee(c.company.id, String(d.employeeId));
    const inputs = inputsSchema.parse(d.inputs);
    const { pay, result } = computeFor(c.company, emp, inputs, annee, mois);
    return json({ result, anciennete: pay.anciennete, tauxAnciennete: pay.tauxAnciennete });
  }
  const c = await requireCtx("payroll.edit");
  if (d.action === "save" || d.action === "generate") {
    const emp = await loadEmployee(c.company.id, String(d.employeeId));
    if (emp.statut !== "actif") throw new HttpError(400, "Cet employé est inactif.");
    const inputs = inputsSchema.parse(d.inputs);
    await q(
      `INSERT INTO payroll_inputs (company_id,employee_id,annee,mois,data) VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (company_id,employee_id,annee,mois) DO UPDATE SET data=EXCLUDED.data, updated_at=now()`,
      [c.company.id, emp.id, annee, mois, JSON.stringify(inputs)]);
    if (d.action === "save") return json({ ok: true });
    const r = await generatePayslip(c.company, emp, annee, mois, c.user.id, inputs);
    await audit(c.company.id, c.user.id, "Bulletin généré", `${emp.prenom} ${emp.nom} — ${String(mois).padStart(2, "0")}/${annee}`);
    return json({ ok: true, id: r.id, numero: r.numero, warnings: r.result.warnings });
  }
  if (d.action === "generateAll") {
    const ids = z.array(z.string()).optional().parse(d.employeeIds);
    const emps = await q<any>("SELECT * FROM employees WHERE company_id=$1 AND statut='actif' ORDER BY nom", [c.company.id]);
    const list = ids ? emps.filter((e) => ids.includes(e.id)) : emps;
    if (!list.length) throw new HttpError(400, "Aucun employé actif.");
    const warnings: string[] = [];
    for (const e of list) {
      const r = await generatePayslip(c.company, e, annee, mois, c.user.id);
      for (const w of r.result.warnings) warnings.push(`${e.prenom} ${e.nom} : ${w}`);
    }
    await audit(c.company.id, c.user.id, "Génération collective des bulletins", `${list.length} bulletin(s) — ${String(mois).padStart(2, "0")}/${annee}`);
    return json({ ok: true, count: list.length, warnings });
  }
  throw new HttpError(400, "Action inconnue.");
});
