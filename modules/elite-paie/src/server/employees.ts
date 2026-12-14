import "server-only";
import { q, q1, uid } from "./db";
import { HttpError } from "./auth";
import { PLANS, Plan } from "@/lib/permissions";
import { EMPLOYEE_FIELDS } from "./validators";

export async function checkEmployeeLimit(company: any, plan: Plan, adding: number) {
  const n = (await q1<any>("SELECT count(*)::int AS n FROM employees WHERE company_id=$1 AND statut='actif'", [company.id]))!.n;
  const max = PLANS[plan].employes;
  if (n + adding > max) throw new HttpError(403, `Limite du plan ${PLANS[plan].label} atteinte (${max} employés actifs).`);
}

export async function insertEmployee(companyId: string, d: Record<string, unknown>) {
  const id = uid();
  if (!d.matricule) {
    // Numéro suivant le plus grand matricule EMPxxxx existant (pas le nombre de lignes : évite les doublons après suppression).
    // Calcul en JS : même résultat sur PostgreSQL et sur SQLite (D1), sans expression régulière SQL.
    const rows = await q<{ matricule: string }>("SELECT matricule FROM employees WHERE company_id=$1 AND matricule LIKE 'EMP%'", [companyId]);
    const n = rows.reduce((m, r) => { const x = /^EMP([0-9]+)$/.exec(r.matricule); return x ? Math.max(m, Number(x[1])) : m; }, 0) + 1;
    d.matricule = `EMP${String(n).padStart(4, "0")}`;
  }
  const cols = EMPLOYEE_FIELDS;
  await q(
    `INSERT INTO employees (id, company_id, ${cols.join(",")}) VALUES ($1,$2,${cols.map((_, i) => `$${i + 3}`).join(",")})`,
    [id, companyId, ...cols.map((k) => d[k] ?? null)]);
  return id;
}

export async function loadEmployee(companyId: string, id: string) {
  const e = await q1<any>("SELECT * FROM employees WHERE company_id=$1 AND id=$2", [companyId, id]);
  if (!e) throw new HttpError(404, "Employé introuvable.");
  return e;
}
